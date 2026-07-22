import "dotenv/config";
import mysql from "mysql2/promise";
import pg from "pg";

const { Client } = pg;
const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const acknowledged = args.has("--confirm-source-to-target");
const sourceUrl = String(process.env.MYSQL_SOURCE_URL || "").trim();
const targetUrl = String(process.env.DIRECT_DATABASE_URL || "").trim();
const skippedTables = new Set(["_prisma_migrations", "sessions", "mokka_sessions"]);

function fail(message) {
  console.error(`Importación detenida: ${message}`);
  process.exitCode = 1;
}

function quoteIdentifier(value) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(value)) throw new Error(`Identificador inesperado: ${value}`);
  return `"${value.replaceAll('"', '""')}"`;
}

function normalizeValue(value, sourceType, targetType) {
  if (value === null) return null;
  if (value instanceof Date) return value;
  if (typeof value === "string" && value.startsWith("0000-00-00")) return null;
  if (targetType === "boolean") return Boolean(Number(value));
  if (targetType === "json" || targetType === "jsonb") {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return JSON.stringify(parsed);
  }
  return value;
}

async function tableNames(connection) {
  const [rows] = await connection.query(`
    SELECT table_name AS tableName
    FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'
    ORDER BY table_name
  `);
  return rows.map((row) => row.tableName).filter((name) => !skippedTables.has(name));
}

async function dependencyOrder(connection, tables) {
  if (!tables.length) return [];
  const [rows] = await connection.query(`
    SELECT table_name AS tableName, referenced_table_name AS referencedTableName
    FROM information_schema.key_column_usage
    WHERE table_schema = DATABASE() AND referenced_table_name IS NOT NULL
  `);
  const tableSet = new Set(tables);
  const dependencies = new Map(tables.map((name) => [name, new Set()]));
  for (const row of rows) {
    if (row.tableName !== row.referencedTableName && tableSet.has(row.tableName) && tableSet.has(row.referencedTableName)) {
      dependencies.get(row.tableName).add(row.referencedTableName);
    }
  }
  const ordered = [];
  const unresolved = new Map([...dependencies].map(([table, deps]) => [table, new Set(deps)]));
  while (unresolved.size) {
    const ready = [...unresolved].filter(([, deps]) => deps.size === 0).map(([table]) => table).sort();
    if (!ready.length) {
      throw new Error(`dependencias cíclicas sin resolver: ${[...unresolved.keys()].sort().join(", ")}`);
    }
    for (const table of ready) {
      ordered.push(table);
      unresolved.delete(table);
      for (const deps of unresolved.values()) deps.delete(table);
    }
  }
  return ordered;
}

async function postgresColumns(client, table) {
  const result = await client.query(`
    SELECT column_name AS "columnName", data_type AS "dataType"
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = $1
    ORDER BY ordinal_position
  `, [table]);
  return new Map(result.rows.map((row) => [row.columnName, row.dataType]));
}

async function assertTargetIsEmpty(client, tables) {
  for (const table of tables) {
    const exists = await client.query(`SELECT to_regclass($1) AS relation`, [`public.${table}`]);
    if (!exists.rows[0]?.relation) throw new Error(`la tabla destino public.${table} no existe; primero aplica db:deploy`);
    const count = await client.query(`SELECT COUNT(*)::int AS total FROM ${quoteIdentifier(table)}`);
    if (Number(count.rows[0].total) > 0) throw new Error(`la tabla destino ${table} ya contiene datos; el importador nunca sobrescribe datos existentes`);
  }
}

async function importTable(source, target, table, targetColumnTypes) {
  const [sourceColumns] = await source.query(`
    SELECT column_name AS columnName, data_type AS dataType
    FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = ?
    ORDER BY ordinal_position
  `, [table]);
  const compatible = sourceColumns.filter((column) => targetColumnTypes.has(column.columnName));
  if (!compatible.length) throw new Error(`${table} no tiene columnas compatibles en PostgreSQL`);
  if (compatible.length !== sourceColumns.length) {
    const omitted = sourceColumns.filter((column) => !targetColumnTypes.has(column.columnName)).map((column) => column.columnName);
    throw new Error(`${table} tiene columnas sin destino: ${omitted.join(", ")}`);
  }
  const hasId = compatible.some((column) => column.columnName === "id");
  const [rows] = await source.query(`SELECT ${compatible.map((column) => `\`${column.columnName}\``).join(", ")} FROM \`${table}\`${hasId ? " ORDER BY `id` ASC" : ""}`);
  if (!rows.length) return 0;
  const columnsSql = compatible.map((column) => quoteIdentifier(column.columnName)).join(", ");
  const valuesSql = compatible.map((_, index) => `$${index + 1}`).join(", ");
  const insertSql = `INSERT INTO ${quoteIdentifier(table)} (${columnsSql}) VALUES (${valuesSql})`;
  for (const row of rows) {
    const values = compatible.map((column) => normalizeValue(row[column.columnName], column.dataType, targetColumnTypes.get(column.columnName)));
    await target.query(insertSql, values);
  }
  return rows.length;
}

async function resetSequences(client, tables) {
  for (const table of tables) {
    const idColumn = await client.query(`
      SELECT data_type AS "dataType" FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1 AND column_name = 'id'
    `, [table]);
    if (!idColumn.rowCount || !["smallint", "integer", "bigint"].includes(idColumn.rows[0].dataType)) continue;
    const quotedTable = quoteIdentifier(table);
    await client.query(`
      SELECT setval(
        pg_get_serial_sequence('public.${table}', 'id'),
        COALESCE((SELECT MAX("id") FROM ${quotedTable}), 1),
        EXISTS(SELECT 1 FROM ${quotedTable})
      )
    `);
  }
}

if (!sourceUrl || !targetUrl) {
  fail("define MYSQL_SOURCE_URL y DIRECT_DATABASE_URL en .env; no pegues credenciales en la terminal ni en Git.");
} else if (!apply) {
  console.log("Simulación segura: se validarán conexiones, esquema y orden; usa --apply --confirm-source-to-target para copiar datos.");
} else if (!acknowledged) {
  fail("--apply exige además --confirm-source-to-target para evitar un corte accidental.");
}

if (!process.exitCode) {
  const source = await mysql.createConnection({ uri: sourceUrl, supportBigNumbers: true, bigNumberStrings: true, dateStrings: false });
  const target = new Client({ connectionString: targetUrl });
  try {
    await target.connect();
    const tables = await tableNames(source);
    const orderedTables = await dependencyOrder(source, tables);
    await assertTargetIsEmpty(target, orderedTables);
    console.log(`Origen validado: ${orderedTables.length} tablas de dominio; sesiones y migraciones se excluyen por seguridad.`);
    console.log(`Orden de importación: ${orderedTables.join(", ")}`);
    if (apply) {
      await target.query("BEGIN");
      let importedRows = 0;
      for (const table of orderedTables) {
        const types = await postgresColumns(target, table);
        const count = await importTable(source, target, table, types);
        importedRows += count;
        console.log(`${table}: ${count} filas`);
      }
      await resetSequences(target, orderedTables);
      await target.query("COMMIT");
      console.log(`Importación MySQL -> PostgreSQL completada: ${importedRows} filas. Ejecuta la batería de pruebas antes del corte.`);
    }
  } catch (error) {
    try { await target.query("ROLLBACK"); } catch { /* no transaction started */ }
    fail(error instanceof Error ? error.message : String(error));
  } finally {
    await source.end();
    await target.end();
  }
}
