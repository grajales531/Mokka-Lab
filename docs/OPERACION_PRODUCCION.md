# Operación, respaldo y recuperación

## Señales operativas

El panel **Configuración → Estado operativo** consulta `/api/admin/operacion/salud`. Muestra latencia de MySQL, migraciones aplicadas, solicitudes, errores 5xx, memoria, cola de notificaciones, tickets con SLA vencido, turnos abiertos, pausas y excepciones de inventario. No incluye nombres, correos, direcciones ni contenido de pedidos.

Cada respuesta conserva `X-Correlation-Id`. En producción, `REQUEST_LOG_MODE=all` genera una línea JSON por solicitud con método, ruta normalizada, estado y duración. `REQUEST_LOG_MODE=errors` limita la salida a fallos 5xx y `off` desactiva el registro HTTP.

## Correo transaccional SMTP

En desarrollo se usa `NOTIFICATION_EMAIL_MODE=log`: confirma el recorrido sin imprimir destinatarios, asuntos ni contenido. Para producción configura `NOTIFICATION_EMAIL_MODE=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM` y, cuando el servidor lo exija, `SMTP_USER`/`SMTP_PASSWORD`. Las credenciales permanecen únicamente en el entorno y nunca deben confirmarse en Git.

La entrega usa texto plano, bloquea acceso a archivos y URLs desde Nodemailer, elimina saltos de línea del asunto y almacena solamente el identificador devuelto por SMTP. Una entrega en `PROCESSING` durante más de 15 minutos vuelve a ser elegible; el bloqueo optimista evita que dos operadores procesen el mismo intento.

## Mercado Pago Checkout Pro

En desarrollo puede conservarse `MERCADO_PAGO_MODE=disabled`; la tarjeta de prueba continúa disponible y nunca solicita datos bancarios. Para probar Checkout Pro crea una aplicación propia de Mercado Pago y configura localmente `MERCADO_PAGO_MODE=sandbox`, `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_WEBHOOK_SECRET` y `APP_BASE_URL` con una URL HTTPS pública. No pegues secretos en el código, documentación, chat ni Git.

La URL de notificación predeterminada es `APP_BASE_URL/api/webhooks/mercado-pago`; puede sobrescribirse con `MERCADO_PAGO_NOTIFICATION_URL`. El retorno usa `APP_BASE_URL/pago/mercado-pago`. En producción el arranque exige modo `production`, token, secreto de webhook y URL HTTPS pública. La interfaz sólo muestra Mercado Pago cuando esa configuración está completa.

El estado del navegador no captura pagos: el servidor consulta el pago por identificador, valida referencia externa, importe y moneda, y conserva cada actualización en el libro financiero MySQL. Los reembolsos administrativos y las cancelaciones de pagos capturados esperan primero la confirmación del proveedor.

## Crear un respaldo

Con Docker Desktop y el servicio MySQL saludables:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-mysql.ps1
```

El archivo queda en `backups/`, carpeta ignorada por Git. Se crea un manifiesto vecino con tamaño y SHA-256. No publiques ni adjuntes respaldos: contienen información operativa.

## Probar la restauración

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\test-backup-restore.ps1 -BackupFile .\backups\mokka-lab-AAAAMMDD-HHMMSS.sql
```

La prueba crea una base aislada con prefijo controlado `mokka_verify_`, importa el respaldo, comprueba tablas críticas y elimina únicamente esa base temporal. Nunca sobrescribe `mokka_lab`. Si existe el manifiesto, también valida el hash y registra la fecha del ensayo.

## Frecuencia sugerida

- Desarrollo activo: respaldo antes de cada migración y al terminar una jornada con datos importantes.
- Producción pequeña: respaldo diario cifrado, copia fuera del servidor y ensayo de restauración mensual.
- Antes de un despliegue: `npm run check`, `npm test`, `npm run db:deploy`, respaldo y luego despliegue.

La retención, cifrado externo, región y frecuencia definitiva deben ajustarse al negocio y la normativa aplicable; el proyecto no inventa un proveedor de almacenamiento.
