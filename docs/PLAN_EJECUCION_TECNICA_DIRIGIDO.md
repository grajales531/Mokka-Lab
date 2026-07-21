# Plan técnico dirigido posterior a la auditoría

Fecha: 20 de julio de 2026.

## Decisión de dirección

El núcleo funcional de MokaLab ya está validado: los 45 casos históricos, el catálogo aplicable de 2,000 casos, MySQL/Prisma, tienda, administración y las pruebas de regresión están cubiertos. No corresponde crear pantallas o módulos por inercia, ni convertir las dependencias físicas y comerciales en código ficticio.

Se rechaza el cambio temporal propuesto por Antigravity (`find_todos.js` fuera del repositorio): buscar palabras como `TODO` no prueba una necesidad funcional, duplica la auditoría y no debe crear un commit ni documentación de cierre.

## Única tarea de código autorizada ahora: puerta de regresión continua

Antigravity implementará exclusivamente una integración de CI reproducible en GitHub Actions. Esta tarea sí agrega valor: convierte la evidencia local ya validada en una barrera automática para futuros cambios sin desplegar, publicar ni usar credenciales reales.

### Alcance de la implementación

1. Crear `.github/workflows/ci.yml` para `push` y `pull_request`.
2. Usar Node.js 24 y un servicio MySQL 8.4 aislado para CI. Node 24 es necesario porque Prisma genera el cliente TypeScript que la aplicación importa en ejecución.
3. Definir sólo valores de prueba efímeros: base de datos, sesión larga de prueba, administrador de prueba, correo en modo `log` y Mercado Pago deshabilitado. No leer ni reutilizar `.env` ni secretos locales.
4. Ejecutar migraciones Prisma y seed antes de las pruebas.
5. Ejecutar, como puerta mínima, `npm ci`, `npm run check`, `npm test`, `npm run test:a11y`, `npm run test:ui`, `npm run test:frontend`, `npm run test:api-docs`, `npm run test:mfa`, `npm run test:smoke`, `npm run test:load` y `npm run audit:data`.
6. Usar el resultado final de auditoría de datos para asegurar que la automatización no deja residuos.
7. No añadir despliegues, túneles, publicación, proveedores externos, llaves, artefactos con datos ni accesos a producción.
8. Documentar en el propio workflow cualquier límite real de CI (por ejemplo, Mercado Pago, Google, SMTP, accesibilidad con lector de pantalla y validación visual humana).

### Criterios de aceptación

- El YAML es válido y no contiene secretos reales.
- La base MySQL de CI queda disponible antes de migrar.
- La suite se ejecuta con Mercado Pago deshabilitado y correo en modo `log`.
- Ningún paso crea un despliegue ni requiere una interacción humana.
- La configuración no modifica los comandos locales existentes.
- La implementación pasa al menos `npm run check` de forma local; la ejecución completa en GitHub queda pendiente de que el propietario haga `push`.

## Trabajo que no se autoriza como código automático

- Cargos o reembolsos reales de Mercado Pago.
- Configuración de Google Identity, SMTP, DNS, HTTPS, S3/CDN, monitoreo externo o tareas programadas.
- Valores nutricionales, evidencias sanitarias, controles regulatorios o simulacros físicos inventados.
- Refactorizaciones amplias de `server.js`, eliminación de proyecciones compatibles o retirada de `unsafe-inline` sin una tarea separada, migración y validación visual.

## Secuencia de control

1. Antigravity implementa sólo la puerta CI y prueba lo que pueda localmente.
2. Codex revisa el diff, secretos, alcance y comandos antes de aceptar el cambio.
3. Codex ejecuta regresión local proporcional y decide si se conserva.
4. El propietario publica la rama cuando desee activar CI; un resultado remoto no se declara hasta existir.
