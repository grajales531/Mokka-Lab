# Operación, respaldo y recuperación

## Señales operativas

El panel **Configuración → Estado operativo** consulta `/api/admin/operacion/salud`. Muestra latencia de PostgreSQL, migraciones aplicadas, solicitudes, errores 5xx, memoria, cola de notificaciones, tickets con SLA vencido, turnos abiertos, pausas y excepciones de inventario. No incluye nombres, correos, direcciones ni contenido de pedidos.

Cada respuesta conserva `X-Correlation-Id`. En producción, `REQUEST_LOG_MODE=all` genera una línea JSON por solicitud con método, ruta normalizada, estado y duración. `REQUEST_LOG_MODE=errors` limita la salida a fallos 5xx y `off` desactiva el registro HTTP.

Un balanceador puede comprobar vida del proceso en `/api/salud/vivo` y disponibilidad de PostgreSQL en `/api/salud`. Para Prometheus o un recolector compatible, configura un `MONITORING_TOKEN` aleatorio de al menos 32 caracteres y consulta `/api/metricas` con `Authorization: Bearer <token>`. Sin token la ruta responde como inexistente; con uno incorrecto responde 401. Las métricas usan etiquetas fijas y no incluyen usuarios, pedidos, correos ni direcciones.

En varias instancias, el recolector debe consultar cada réplica y agregar las series. Los registros JSON se escriben a la salida estándar para que la plataforma de alojamiento los centralice; el repositorio no inventa un proveedor externo ni envía telemetría por sí solo.

## Correo transaccional SMTP

En desarrollo se usa `NOTIFICATION_EMAIL_MODE=log`: confirma el recorrido sin imprimir destinatarios, asuntos ni contenido. Para producción configura `NOTIFICATION_EMAIL_MODE=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM` y, cuando el servidor lo exija, `SMTP_USER`/`SMTP_PASSWORD`. Las credenciales permanecen únicamente en el entorno y nunca deben confirmarse en Git.

La entrega usa texto plano, bloquea acceso a archivos y URLs desde Nodemailer, elimina saltos de línea del asunto y almacena solamente el identificador devuelto por SMTP. Una entrega en `PROCESSING` durante más de 15 minutos vuelve a ser elegible; el bloqueo optimista evita que dos operadores procesen el mismo intento.

## Mercado Pago Checkout Pro

En desarrollo puede conservarse `MERCADO_PAGO_MODE=disabled`; la tarjeta de prueba continúa disponible y nunca solicita datos bancarios. Para probar Checkout Pro crea una aplicación propia de Mercado Pago y configura localmente `MERCADO_PAGO_MODE=sandbox`, `MERCADO_PAGO_ACCESS_TOKEN`, `MERCADO_PAGO_WEBHOOK_SECRET` y `APP_BASE_URL` con una URL HTTPS pública. No pegues secretos en el código, documentación, chat ni Git.

La URL de notificación predeterminada es `APP_BASE_URL/api/webhooks/mercado-pago`; puede sobrescribirse con `MERCADO_PAGO_NOTIFICATION_URL`. El retorno usa `APP_BASE_URL/pago/mercado-pago`. En producción el arranque exige modo `production`, token, secreto de webhook y URL HTTPS pública. La interfaz sólo muestra Mercado Pago cuando esa configuración está completa.

El estado del navegador no captura pagos: el servidor consulta el pago por identificador, valida referencia externa, importe y moneda, y conserva cada actualización en el libro financiero PostgreSQL. Los reembolsos administrativos y las cancelaciones de pagos capturados esperan primero la confirmación del proveedor.

## Imágenes del catálogo

`PRODUCT_IMAGE_STORAGE=local` conserva las imágenes en `public/img/productos`. Es apropiado para desarrollo o para una sola instancia con un volumen persistente respaldado. La carga se mantiene en memoria hasta validar la firma real JPEG, PNG, WebP o AVIF; los nombres son UUID y un fallo de la transacción elimina el archivo nuevo.

Para varias instancias configura `PRODUCT_IMAGE_STORAGE=s3`, `PRODUCT_IMAGE_S3_BUCKET`, `PRODUCT_IMAGE_S3_REGION` y una `PRODUCT_IMAGE_PUBLIC_BASE_URL` HTTPS servida por el bucket o CDN. `PRODUCT_IMAGE_S3_ENDPOINT` y `PRODUCT_IMAGE_S3_FORCE_PATH_STYLE` permiten un proveedor S3 compatible. Se recomienda asignar permisos mínimos `PutObject` y `DeleteObject` sólo al prefijo `products/` mediante el rol de ejecución. Las variables de clave existen para entornos que no ofrecen roles, pero nunca deben confirmarse en Git.

La aplicación guarda únicamente la URL pública de la imagen en PostgreSQL. Al reemplazarla elimina el objeto anterior si pertenece al prefijo configurado; jamás elimina una URL ajena.

## Crear un respaldo

Con Docker Desktop y el servicio PostgreSQL saludables:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-postgres.ps1
```

El archivo queda en `backups/`, carpeta ignorada por Git. Se crea un manifiesto vecino con tamaño y SHA-256. No publiques ni adjuntes respaldos: contienen información operativa.

## Probar la restauración

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\test-backup-restore-postgres.ps1 -BackupFile .\backups\mokka-lab-AAAAMMDD-HHMMSS.dump
```

La prueba crea una base aislada con prefijo controlado `mokka_verify_`, importa el respaldo, comprueba tablas críticas y elimina únicamente esa base temporal. Nunca sobrescribe `mokka_lab`. Si existe el manifiesto, también valida el hash y registra la fecha del ensayo.

## Frecuencia sugerida

- Desarrollo activo: respaldo antes de cada migración y al terminar una jornada con datos importantes.
- Producción pequeña: respaldo diario cifrado, copia fuera del servidor y ensayo de restauración mensual.
- Antes de un despliegue: `npm run check`, `npm test`, `npm run db:deploy`, respaldo y luego despliegue.

La retención, cifrado externo, región y frecuencia definitiva deben ajustarse al negocio y la normativa aplicable; el proyecto no inventa un proveedor de almacenamiento.

## Ciclo automatizado y copia externa cifrada

`scripts/backup-cycle.ps1` encadena la creación, la restauración aislada, el cifrado CMS, la copia a una carpeta externa y la retención. La carpeta externa puede ser un volumen de red o un almacenamiento remoto montado por la plataforma; el script nunca recibe credenciales del proveedor.

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-cycle.ps1 `
  -EncryptionCertificate C:\ruta-segura\mokka-backup-public.cer `
  -MirrorDirectory X:\respaldos-mokkalab `
  -RetentionDays 30
```

Sin `EncryptionCertificate` el ciclo puede crear y probar un respaldo local, pero se niega a copiar SQL sin cifrar fuera del directorio. Después de verificar el archivo CMS elimina el SQL plano salvo que se indique `-KeepPlaintext`. Conserva el certificado privado fuera del servidor y prueba periódicamente el archivo externo:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\test-encrypted-backup-restore.ps1 `
  -EncryptedBackup X:\respaldos-mokkalab\mokka-lab-AAAAMMDD-HHMMSS.dump.p7m
```

La prueba de descifrado requiere que el certificado con su clave privada esté instalado para el usuario que la ejecuta. La tarea programada, el destino externo y la custodia de esa clave son decisiones del ambiente real y no se simulan en el repositorio.
