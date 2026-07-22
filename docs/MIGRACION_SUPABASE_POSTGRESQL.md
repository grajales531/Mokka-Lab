# Migración reversible a Supabase PostgreSQL

## Decisión y alcance

Mokka Lab usa PostgreSQL como única base operativa. Se conserva `compose.mysql-archive.yaml` sólo para exportar la base histórica durante el corte; no participa en desarrollo, CI ni despliegues nuevos. Las migraciones MySQL anteriores permanecen en `prisma/migrations-mysql-archive/` como evidencia y no deben aplicarse contra PostgreSQL.

La migración activa se basa en `prisma/migrations/0_init_postgresql/`. Se crea una base PostgreSQL limpia, se aplica `npm run db:deploy` y se importa la información existente una sola vez. No se reescribe ni se elimina la base MySQL original durante este procedimiento.

## Variables de entorno

No compartas estas cadenas en chat, capturas, commits ni documentación pública. Escríbelas localmente en `.env`:

```dotenv
# Conexión de aplicación. En Supabase usa Session Pooler si el host no tiene IPv6.
DATABASE_URL="postgresql://..."

# Conexión directa de Supabase. Exclusiva para Prisma migrate, pg_dump y la importación.
DIRECT_DATABASE_URL="postgresql://..."

# Sólo mientras exista la fuente histórica local.
MYSQL_SOURCE_URL="mysql://..."
```

Para Supabase, utiliza la conexión directa para `db:deploy`, el respaldo y la importación. Para el servidor Express persistente, usa conexión directa si el alojamiento tiene IPv6; si no, usa el Session Pooler. No uses Transaction Pooler para este proceso.

## Corte controlado

1. Crea un proyecto Supabase nuevo y guarda ambas cadenas en `.env`.
2. Conserva una copia verificable de MySQL. No detengas ni borres el contenedor histórico.
3. Aplica el esquema vacío:

   ```powershell
   npm.cmd run db:deploy
   ```

4. Simula el importador; valida las tablas, dependencias y que el destino esté vacío:

   ```powershell
   node .\scripts\import-mysql-to-postgres.js
   ```

5. Sólo si la simulación es correcta, ejecuta la copia explícita:

   ```powershell
   node .\scripts\import-mysql-to-postgres.js --apply --confirm-source-to-target
   ```

El importador omite intencionalmente sesiones y `_prisma_migrations`, rechaza un destino con datos, ordena las claves foráneas y hace toda la carga en una transacción. Si algo falla, revierte el destino y deja intacto MySQL.

6. Ejecuta el seed únicamente cuando se requiera completar datos de demostración o restablecer la contraseña administrativa del entorno nuevo. En un corte real no se usa como sustituto del importador.
7. Ejecuta `npm run check`, `npm test`, `npm run test:mfa`, `npm run test:smoke`, `npm run test:load` y `npm run audit:data` antes de cambiar el tráfico.
8. Configura en Supabase los respaldos administrados y realiza un `pg_dump` mediante la conexión directa. Conserva la copia MySQL hasta que la aceptación funcional y el respaldo PostgreSQL estén aprobados.

## Respaldo y recuperación

Para la base local PostgreSQL:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-postgres.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\test-backup-restore-postgres.ps1 -BackupFile .\backups\mokka-lab-AAAAMMDD-HHMMSS.dump
```

Los scripts producen un archivo `pg_dump` de formato custom, un manifiesto SHA-256 y una restauración aislada en `mokka_verify_*`; no sobrescriben `mokka_lab`.

## CI y dependencia conocida

CI usa PostgreSQL 16 y aplica la migración PostgreSQL antes de la batería de regresión. La combinación actual `@prisma/adapter-pg` y `pg` puede emitir durante transacciones una advertencia deprecada de `pg` sobre consultas superpuestas. Las pruebas de inserción, lectura, rollback, importación, carga y respaldo finalizan correctamente; no se suprime la advertencia. Debe revisarse al actualizar Prisma o `pg`, porque es una deuda de la dependencia y no una señal de datos perdidos.

## Rollback

Mientras no se haya cambiado el tráfico, el rollback consiste en restaurar las cadenas MySQL anteriores y arrancar el archivo histórico. Tras el corte, se restaura el último respaldo PostgreSQL verificado o se conserva la aplicación apuntando temporalmente a MySQL. No elimines MySQL, sus volúmenes ni sus respaldos hasta documentar aceptación, prueba de restauración y aprobación del responsable.
