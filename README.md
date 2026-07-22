# Mokka Lab

Aplicación web de cafetería con catálogo, personalización de productos, carrito, pedidos, pagos con Mercado Pago, cocina, inventario, ventas, reseñas, favoritos, likes y sugerencias. La persistencia y las sesiones se almacenan en PostgreSQL; los archivos JSON del repositorio se usan solamente como fuente de importación inicial.

La tienda incluye retroalimentación sonora discreta para carrito, favoritos, errores y compras. Los tonos se generan localmente con Web Audio, no cargan archivos ni servicios externos, y pueden silenciarse desde el botón de altavoz; la preferencia se conserva en el navegador sin datos personales.

## Requisitos

- Node.js 20 o superior.
- PostgreSQL 16 o Supabase PostgreSQL.
- Opcional: Docker Desktop para levantar PostgreSQL con `compose.yaml`.

## Configuración

1. Copia `.env.example` como `.env` y cambia todas las contraseñas y secretos.
2. Levanta PostgreSQL local:

   ```powershell
   docker compose up -d postgres
   ```

   También puedes usar una instalación local y crear la base y el usuario indicados en `.env`.

3. Instala, migra e importa los datos existentes:

   ```powershell
   npm install
   npm run db:generate
   npm run db:setup
   ```

4. Inicia la aplicación:

   ```powershell
   npm start
   ```

La tienda queda en `http://localhost:3000`, el acceso administrativo en `http://localhost:3000/admin/login` y las credenciales iniciales se toman de `ADMIN_USERNAME` y `ADMIN_PASSWORD` durante el seed.

## Comandos

| Comando | Uso |
| --- | --- |
| `npm start` | Ejecuta el servidor. |
| `npm run dev` | Ejecuta el servidor con recarga por cambios. |
| `npm run check` | Valida sintaxis, OpenAPI y la cobertura de CU-01–CU-45 y CU-001–CU-2000. |
| `npm test` | Ejecuta las pruebas unitarias de dominio, validación, permisos y auditoría. |
| `npm run test:traceability` | Verifica que los 45 casos estén ordenados y asignados a fases. |
| `npm run test:master-use-cases` | Comprueba que catálogo y matriz cubran CU-001–CU-2000 sin huecos, duplicados ni decisiones sin justificación. |
| `npm run test:smoke` | Ejecuta una compra completa contra PostgreSQL y limpia los datos de prueba. |
| `npm run test:mfa` | Verifica el enrolamiento y acceso administrativo con MFA obligatorio. |
| `npm run api:docs` | Regenera `docs/openapi.json` desde las rutas Express. |
| `npm run test:api-docs` | Rechaza documentación OpenAPI desactualizada. |
| `npm run test:a11y` | Revisa landmarks, nombres accesibles, textos alternativos, IDs y foco visible. |
| `npm run test:frontend` | Comprueba seis páginas, redirecciones administrativas y todos sus recursos locales. |
| `npm run test:ui` | Verifica contratos DOM, pestañas administrativas, CSP sin eventos inline, codificación y tokens Apple Glass. |
| `npm run test:load` | Ejecuta 240 lecturas con concurrencia 20 y exige cero fallos y p95 menor a 1 segundo. |
| `npm run audit:data` | Genera un snapshot de integridad sin nombres, correos, direcciones ni secretos. |
| `npm run security:audit` | Rechaza dependencias con vulnerabilidades conocidas de severidad alta o crítica. |
| `npm run db:generate` | Regenera Prisma Client. |
| `npm run db:migrate -- --name nombre` | Crea y aplica una migración de desarrollo. |
| `npm run db:deploy` | Aplica migraciones existentes. |
| `npm run db:seed` | Importa/actualiza datos iniciales de forma idempotente. |
| `npm run db:setup` | Aplica migraciones y ejecuta el seed. |

Los respaldos y ensayos de restauración están documentados en [`docs/OPERACION_PRODUCCION.md`](docs/OPERACION_PRODUCCION.md). Los archivos generados quedan en `backups/` y nunca se versionan.

La cobertura final y la evidencia de cada caso están en [`docs/AUDITORIA_CIERRE_45_CASOS.md`](docs/AUDITORIA_CIERRE_45_CASOS.md). Los 45 casos cuentan con implementación; la activación comercial de Mercado Pago sólo requiere credenciales propias, dominio HTTPS y webhook configurado.

## Funcionalidad implementada

- Sesiones persistentes en PostgreSQL con cookies `HttpOnly`.
- API estable bajo `/api/v1`, compatibilidad temporal con `/api` e inventario OpenAPI generado automáticamente.
- Acceso de clientes mediante Google, correo/contraseña o modo invitado.
- Verificación de correo, recuperación de contraseña, perfil, consentimientos y direcciones guardadas.
- Fusión del carrito invitado al iniciar sesión o crear una cuenta.
- Catálogo, búsqueda, categorías, descuentos, existencias y archivado de productos.
- Sucursales con horarios, pausas operativas, canales, modalidades y capacidad por intervalo.
- Catálogo contextual por sucursal/canal con categorías normalizadas, ofertas locales, variantes y grupos de modificadores.
- Configurador de bebidas y alimentos con tamaños/presentaciones, leches, espresso, shots, dulzor, bombas de jarabe, hielo, espuma fría, crema, drizzle, toppings, intensidad de chai/matcha, cocción, pan, queso, salsas, acompañamientos, retiros, extras y notas especiales.
- Alérgenos y etiquetas dietéticas visibles; la personalización completa se conserva en carrito y pedido como instantánea histórica.
- Declaración alimentaria en checkout para alergia, intolerancia o preferencia; una alergia exige confirmar el riesgo de contacto cruzado y entra a una cola operativa con aceptación, preparación y sellado auditables.
- Información nutrimental por porción y personalización, publicada sólo cuando existe fuente HTTPS, responsable y fecha de verificación; los datos faltantes se muestran como incompletos y nunca se sustituyen por ceros inventados.
- Configuración comercial en PostgreSQL para moneda, impuesto incluido, tasa, propinas, compra como invitado y programación de pedidos.
- Panel administrativo Apple Glass para asignar grupos a cada producto, crear/editar/archivar variantes y modificar la configuración comercial sin tocar código.
- Edición administrativa de la sucursal, horario semanal, promesas por modalidad y parámetros radiales de delivery, con auditoría en PostgreSQL.
- CRUD administrativo de categorías y catálogo global de grupos/opciones, con archivado lógico para conservar carritos y pedidos históricos.
- Selector Apple Glass para recoger, comer en sucursal o solicitar envío, con protección contra mezclar contextos en un carrito activo.
- Complementos permitidos y sugerencias configurables por producto.
- Carrito persistente con validación de stock tanto al agregar como al pagar.
- Pedidos con estados estrictos: pendiente, preparación, listo, entregado o cancelado.
- Checkout idempotente con folio único, desglose de productos/impuesto/envío/propina, promesa calculada y reintentos que no duplican pedidos.
- Checkout contextual: delivery exige una dirección propia y conserva su instantánea; comer aquí admite referencia de mesa; recoger conserva destinatario. Los tres modos aceptan notas generales.
- Pedidos programados por intervalos con anticipación mínima, horario semanal/especial, horizonte máximo y capacidad por sucursal/modalidad.
- Línea de tiempo inmutable, seguimiento privado y enlace público compartible con token opaco de siete días; el cliente puede rotarlo para revocar inmediatamente el anterior.
- Pago separado del estado operativo: efectivo, tarjeta de prueba sólo en desarrollo y Mercado Pago Checkout Pro con preferencia, retorno verificado, webhook firmado y reembolso real.
- Libro financiero en PostgreSQL con proveedor, intentos, eventos, versiones, reembolsos parciales/completos y partidas de ajuste; las claves idempotentes impiden duplicar devoluciones.
- Concurrencia optimista en cobro y estados de pedido: una pantalla desactualizada recibe conflicto y debe recargar antes de volver a operar.
- Modal Apple Glass de reembolso administrativo con saldo disponible, motivo obligatorio, auditoría y permiso independiente.
- Operación de cocina por estaciones: aceptación o rechazo explícito, promesa, tareas por línea, responsable, tiempos de inicio/fin y bloqueo optimista.
- Estaciones iniciales de bar, cocina caliente, cocina fría, panadería/postres y control de entrega, con asignación de productos persistida en PostgreSQL.
- Faltantes, sustituciones, incidencias de calidad y rehechos auditables; una incidencia bloquea la línea y al resolverla permite continuar.
- El pedido sólo puede marcarse listo cuando todas sus líneas de producción terminaron; los pedidos rechazados revierten stock y pago en la misma transacción.
- Turnos de caja por sucursal y terminal con fondo inicial, un único turno abierto, movimientos idempotentes, efectivo esperado, conteo final y diferencia de arqueo.
- Todo cobro en efectivo exige un turno abierto y genera un movimiento `CASH_SALE`; los reembolsos en efectivo generan `CASH_REFUND`, por lo que el libro financiero y la caja permanecen conciliados.
- Pestaña Apple Glass de caja con apertura, entradas, salidas, ajustes firmados, libro cronológico, indicadores y cierre con control optimista de versión.
- POS de mostrador con catálogo contextual, búsqueda, carrito, cliente opcional, recoger/comer aquí, variantes, modificadores, extras, instrucciones y pago en efectivo o tarjeta de prueba.
- La venta POS reutiliza precios, descuentos, impuestos y existencias de la tienda; su clave idempotente garantiza un solo pedido, pago y movimiento de caja, y el resultado entra al mismo flujo de cocina.
- Pausas operativas con alcance de sucursal, modalidad o estación, vencimiento automático/reanudación manual y bloqueo inmediato del catálogo o tarea afectados.
- Capacidad simultánea configurable por estación; el inicio toma un bloqueo PostgreSQL sobre la estación antes de contar tareas para impedir sobreasignación concurrente.
- Inventario real por ingredientes con unidades de masa, volumen y conteo, conversiones, recetas versionadas, lotes, caducidad, existencias disponibles/reservadas y kardex inmutable.
- La disponibilidad del menú se deriva de la receta activa y los lotes FEFO; checkout y POS reservan ingredientes, una cancelación los libera y una entrega los consume dentro de la misma transacción del pedido.
- Entradas, mermas, conteos y ajustes manuales idempotentes con actor, motivo y lote; el panel Apple Glass muestra alertas de reorden, próximas caducidades, reservas y movimientos.
- Proveedores reales configurables, órdenes de compra y recepciones parciales idempotentes. Cada recepción actualiza el saldo de la orden, crea o incrementa lotes y asienta su movimiento de compra.
- Las órdenes de compra nacen en borrador y una capacidad separada debe aprobarlas antes de recibir. Cada recepción admite costo real, diferencia contra costo esperado y referencia documental HTTPS; las transferencias entre sucursales separan salida, tránsito y entrada sin crear ubicaciones ficticias.
- Pestañas Apple Glass de `Insumos y recetas` y `Compras` para crear ingredientes, lotes, movimientos, versiones de receta, proveedores, órdenes y recepciones por línea.
- Motor de promociones para porcentaje, monto fijo o envío gratis con vigencia, cupón, subtotal, alcance por producto/categoría, canal/modalidad, límites, prioridad y reglas de combinación.
- Checkout web y POS aplican promociones en la misma transacción del pedido; cada uso queda registrado y una cancelación revierte la redención.
- Fidelización configurable con puntos por peso, valor monetario, canje mínimo y porcentaje máximo: checkout reserva puntos, cancelar los libera y entregar confirma el canje y acumula nuevos puntos.
- Vencimiento FIFO configurable de puntos con movimientos `EXPIRE` enlazados al lote acumulado; las cuentas con reservas activas se posponen y administración puede ejecutar el proceso desde el panel Apple Glass.
- Repetición de pedidos desde el historial reconstruyendo el carrito con sucursal, modalidad, configuración, precios y disponibilidad actuales, sin sobrescribir un carrito existente y avisando cambios.
- Entregas con cobertura por radio/coordenadas reales, perfiles de repartidor, asignación, estados recogido/en ruta/entregado y acceso temporal mínimo al domicilio; si faltan coordenadas se solicita revisión sin inventar zonas.
- Tickets de soporte con tipo, prioridad, SLA, pedido relacionado, conversación pública y notas internas. Cliente y administración tienen vistas Apple Glass separadas y las notas internas nunca se exponen al cliente.
- Notificaciones transaccionales desacopladas para pedidos, reparto y respuestas de soporte, con preferencias por canal/tema, plantillas versionadas, claves idempotentes, cola reintentable y centro de avisos Apple Glass. En desarrollo el correo usa modo registro; producción acepta cualquier servicio SMTP, conserva la referencia del proveedor y recupera automáticamente entregas interrumpidas.
- Restauración automática de existencias al cancelar un pedido.
- Historial privado por usuario.
- Likes únicos por cuenta y destacados automáticos para los cinco productos con más votos.
- Favoritos, reseñas de compra entregada y buzón de sugerencias almacenados en PostgreSQL. Cada cliente mantiene una opinión por producto y moderación puede ocultarla/restaurarla con motivo y auditoría.
- Panel protegido para inventario, ventas, cocina, productos, reseñas y sugerencias.
- Capacidades separadas para pedidos, cobro, catálogo, sucursales, reseñas, sugerencias, configuración y auditoría; el menú del backoffice se filtra con la misma matriz que protege las APIs.
- Gestión de personal exclusiva de administración: altas, edición, roles de caja/cocina/inventario/compras/gerencia, archivado, protección del último administrador y restablecimiento MFA auditado.
- Correlation ID por solicitud y auditoría inmutable de acciones administrativas críticas.
- Reportes administrativos filtrables por periodo, sucursal, canal y modalidad con venta bruta/neta, reembolsos, ticket promedio, puntualidad, conciliación automática de efectivo y exportación CSV auditada.
- Centro de privacidad para exportar datos en JSON o anonimizar la cuenta, eliminando contacto y contenido personal sin destruir pedidos, pagos ni comprobantes históricos.
- Estado operativo Apple Glass con latencia PostgreSQL, migraciones, solicitudes, errores, memoria, cola, SLA, caja e invariantes de inventario; las métricas no contienen datos personales.
- Endpoints separados de vida y disponibilidad, métricas Prometheus protegidas por token y registros JSON correlacionados listos para un recolector externo.
- Protección de origen para operaciones mutables, rate limit independiente en acceso cliente/admin y recuperación, cookies seguras en producción y bloqueo de `CARD_TEST` fuera de desarrollo.
- Carga de imágenes por firma real y nombres UUID, con limpieza automática en fallos; almacenamiento local persistente para una instancia o S3 compatible/CDN para despliegues distribuidos.
- Imágenes públicas con política cerrada: catálogo remoto sólo desde Unsplash/CDN configurado, avatar sólo desde Google verificado y fallbacks SVG locales sin filtrar referencias del usuario.
- MFA TOTP obligatorio en producción para administradores, con enrolamiento Apple Glass, secreto cifrado en PostgreSQL, desafío adicional en cada nueva sesión y ocho códigos de recuperación de un solo uso almacenados únicamente como hashes.
- Puertas automatizadas de accesibilidad estática y carga local; la carga base validada procesa 240 solicitudes con concurrencia 20 sin fallos y con p95 inferior a un segundo.
- Respaldo PostgreSQL con manifiesto SHA-256 y ensayo real de restauración en una base temporal aislada; el procedimiento verificado no sobrescribe la base activa.
- Ciclo automatizable de respaldo, restauración, cifrado CMS, copia externa y retención; se niega a transferir un volcado SQL sin cifrar.
- Registro administrativo de cumplimiento, inocuidad y continuidad con responsable, vencimiento, evidencia, bitácora y acciones correctivas; el seed abre 21 controles sin fingir que fueron ejecutados físicamente.
- Retiro trazable de productos y lotes: activarlo bloquea la venta y pone lotes en cuarentena; la conciliación registra liberación, devolución o destrucción y actualiza el inventario antes del cierre.

## Decisiones de seguridad

- El navegador nunca envía ni almacena número de tarjeta, CVV o fecha de expiración. `CARD_TEST` sólo simula un pago aprobado.
- Las contraseñas se guardan con bcrypt y nunca en texto plano.
- El panel y todas sus APIs se validan en el servidor; `localStorage` no concede permisos.
- El seguimiento público conserva únicamente el hash SHA-256 del token en PostgreSQL. El token viaja en el fragmento `#` de la URL para no aparecer en solicitudes, historial del servidor ni encabezados `Referer`, y la respuesta excluye identidad, domicilio, teléfono y pago.
- La baja de productos es lógica para no romper pedidos históricos.
- `.env` y el cliente generado de Prisma están ignorados por Git.

## Migración desde JSON

`scripts/seed.js` importa `usuarios.json`, `productos.json`, sus reseñas, sugerencias, extras permitidos y, si existen, `pedidos.json`, `carrito.json` y `sugerencias.json`. Puede ejecutarse más de una vez sin duplicar las entidades principales. Después de la migración, la aplicación no lee ni modifica esos archivos durante su operación normal.

## Datos operativos iniciales

El seed configura la sucursal `plaza` con nombre `Moka-Lab`, dirección de referencia `Plaza Américas`, Mérida, Yucatán, C.P. `12345`, teléfono `999111222` y zona horaria `America/Mexico_City`. Los horarios son `00:00–22:00` de lunes a viernes y `00:00–20:00` sábado y domingo. Recoger y comer en sucursal usan una promesa inicial de 35 minutos.

Delivery está habilitado con parámetros comerciales genéricos —radio de 8 km, mínimo de $150 MXN, tarifa de $35 MXN, envío gratuito desde $350 MXN y promesa de 45 minutos— sin registrar colonias ni lugares ficticios. Todos estos valores son editables y deberán validarse cuando exista una ubicación comercial real.
