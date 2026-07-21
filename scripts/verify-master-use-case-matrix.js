import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalogPath = path.join(root, 'CATALOGO_MAESTRO_CASOS_USO_CAFETERIAS.md');
const matrixPath = path.join(root, 'docs', 'MATRIZ_DECISIONES_CU_001_2000.md');
const expectedIds = Array.from({ length: 2000 }, (_, index) => index + 1);
const allowedDecisions = new Set([
  'EXISTE_VALIDADO',
  'EXISTE_PARCIAL',
  'FALTA_PRIORITARIO',
  'FALTA_POSTERGABLE',
  'NO_APLICA',
  'BLOQUEADO_EXTERNO',
  'DEUDA_TECNICA',
  'DEPENDENCIA_OPERATIVA',
]);

function fail(message) {
  throw new Error(`Matriz CU-001–CU-2000 inválida: ${message}`);
}

const catalog = fs.readFileSync(catalogPath, 'utf8');
const catalogIds = new Set(
  [...catalog.matchAll(/CU-(\d{3,4})\b/g)].map((match) => Number(match[1])),
);
const missingCatalogIds = expectedIds.filter((id) => !catalogIds.has(id));
const unexpectedCatalogIds = [...catalogIds].filter((id) => id < 1 || id > 2000);
if (missingCatalogIds.length || unexpectedCatalogIds.length) {
  fail(
    `el catálogo maestro no contiene exactamente CU-001–CU-2000 `
      + `(faltan: ${missingCatalogIds.join(', ') || 'ninguno'}; `
      + `inesperados: ${unexpectedCatalogIds.join(', ') || 'ninguno'})`,
  );
}

const matrix = fs.readFileSync(matrixPath, 'utf8');
const rows = matrix
  .split(/\r?\n/)
  .map((line) => line.match(
    /^\|\s*(\d+)\.[^|]*\|\s*CU-(\d{3,4})\s*[–-]\s*CU-(\d{3,4})\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$/,
  ))
  .filter(Boolean)
  .map((match) => ({
    family: Number(match[1]),
    start: Number(match[2]),
    end: Number(match[3]),
    decisionText: match[4],
    reason: match[5].trim(),
  }));

if (rows.length !== 200) {
  fail(`se esperaban 200 familias y se encontraron ${rows.length}`);
}

const coveredIds = new Set();
for (const row of rows) {
  const expectedStart = (row.family - 1) * 10 + 1;
  const expectedEnd = row.family * 10;
  if (row.start !== expectedStart || row.end !== expectedEnd) {
    fail(
      `familia ${row.family} declara CU-${row.start}–CU-${row.end}; `
        + `debe declarar CU-${expectedStart}–CU-${expectedEnd}`,
    );
  }
  if (row.reason.length < 30) {
    fail(`familia ${row.family} no explica suficientemente el porqué de su decisión`);
  }

  const decisions = [...row.decisionText.matchAll(/`([A-Z_]+)`/g)].map((match) => match[1]);
  if (!decisions.length) fail(`familia ${row.family} no tiene una decisión explícita`);
  const unknownDecisions = decisions.filter((decision) => !allowedDecisions.has(decision));
  if (unknownDecisions.length) {
    fail(`familia ${row.family} usa decisiones desconocidas: ${unknownDecisions.join(', ')}`);
  }

  for (let id = row.start; id <= row.end; id += 1) {
    if (coveredIds.has(id)) fail(`CU-${id} está cubierto más de una vez`);
    coveredIds.add(id);
  }
}

const missingMatrixIds = expectedIds.filter((id) => !coveredIds.has(id));
if (missingMatrixIds.length) {
  fail(`la matriz no cubre: ${missingMatrixIds.map((id) => `CU-${id}`).join(', ')}`);
}

console.log(
  `Catálogo y matriz verificados: ${catalogIds.size} casos, ${rows.length} familias, `
    + `${coveredIds.size} IDs cubiertos sin huecos ni duplicados.`,
);
