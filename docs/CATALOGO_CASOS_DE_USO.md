# Catálogo Operativo de Casos de Uso - Mokka-Lab ☕

**Proyecto:** Mokka-Lab (Cafetería Universitaria)  
**Arquitectura:** Node.js ES Modules + Prisma 7 + PostgreSQL + Express  
**Fecha de Emisión:** Julio 2026  

---

## 📊 Resumen de Trazabilidad

| Rango de ID | Dominio Operativo | Total Casos | Estado General |
| :--- | :--- | :--- | :--- |
| `CU-0001–0199` | Identidad y Acceso | 5 | IMPLEMENTADO / VERIFICADO |
| `CU-0500–0999` | Catálogo y Productos | 6 | IMPLEMENTADO / VERIFICADO |
| `CU-1000–1499` | Personalización y Modificadores | 4 | IMPLEMENTADO / VERIFICADO |
| `CU-1500–1999` | Carrito de Compras | 4 | IMPLEMENTADO / VERIFICADO |
| `CU-2000–2499` | Checkout | 3 | IMPLEMENTADO / VERIFICADO |
| `CU-2500–2999` | Pedidos y Seguimiento | 4 | IMPLEMENTADO / VERIFICADO |
| `CU-3000–3499` | Pagos y Conciliación | 3 | IMPLEMENTADO / VERIFICADO |
| `CU-3500–3999` | Cocina y Preparación | 3 | IMPLEMENTADO / VERIFICADO |
| `CU-4500–4999` | Inventario y Stock | 3 | IMPLEMENTADO / VERIFICADO |
| `CU-5500–5999` | Administración y Configuración | 4 | IMPLEMENTADO / VERIFICADO |
| `CU-6000–6499` | Reportes y Analítica | 2 | IMPLEMENTADO / VERIFICADO |
| `CU-7000–7499` | Seguridad, MFA y Gobernanza | 4 | IMPLEMENTADO / VERIFICADO |

---

## 📑 Tabla Detallada de Casos de Uso Críticos

| ID Industrial | ID Relacionado | Nombre del Caso de Uso | Actor | Dominio | Estado | Ruta / Interfaz | Archivo Principal | Prueba Asociada | Evidencia / Observaciones |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CU-0001` | CU-CORE-02 | Autenticación Google Identity | Cliente | Identidad | IMPLEMENTADO | `POST /api/auth/google` | `src/identity/profile.js` | `test/domain.test.js` | Sincronización JWT Google Identity Services. |
| `CU-0002` | CU-CORE-02 | Inicio de Sesión Invitado Aislado | Invitado | Identidad | IMPLEMENTADO | `POST /api/usuarios/sesion` | `src/http/frontend-routes.js` | `scripts/smoke/api-session.js` | Asignación de ID temporal en sesión. |
| `CU-0003` | CU-CORE-10 | Login Administrativo con Credenciales | Admin | Identidad | IMPLEMENTADO | `POST /api/admin/login` | `src/routes/compliance.js` | `test/domain.test.js` | Validación Hash Bcrypt + regeneración de sesión. |
| `CU-0004` | CU-CORE-10 | Autenticación Multifactor TOTP (MFA) | Admin | Identidad | IMPLEMENTADO | `POST /api/admin/mfa/verify` | `src/security/totp.js` | `scripts/mfa-enrollment-test.js` | Aprobado en `mfa-enrollment-test.js`. |
| `CU-0005` | CU-CORE-02 | Cierre de Sesión Seguro | Todos | Identidad | IMPLEMENTADO | `POST /api/auth/logout` | `server.js` | `test/domain.test.js` | Destrucción de `mokka_sessions` en PostgreSQL. |
| `CU-0501` | CU-CORE-01 | Consulta de Catálogo por Sucursal | Cliente | Catálogo | IMPLEMENTADO | `GET /api/productos` | `src/catalog/context.js` | `test/domain.test.js` | Contexto de sucursal autoritativo. |
| `CU-0502` | CU-CORE-01 | Búsqueda y Filtrado por Categoría | Cliente | Catálogo | IMPLEMENTADO | `GET /api/productos?categoria=...` | `src/catalog/context.js` | `scripts/frontend-assets-test.js` | Filtrado directo por categoría relacional. |
| `CU-0503` | CU-CORE-01 | Consulta de Detalle de Producto | Cliente | Catálogo | IMPLEMENTADO | `GET /api/productos/:id` | `src/catalog/context.js` | `test/domain.test.js` | Retorna producto, extras y nutrición. |
| `CU-0504` | CU-CORE-01 | Clasificación de Destacados y Likes | Cliente | Catálogo | IMPLEMENTADO | `POST /api/productos/:id/like` | `src/catalog/popularity.js` | `test/domain.test.js` | Separación de likes reales y base histórica. |
| `CU-0505` | CU-CORE-09 | Registro de Nuevo Producto | Admin | Catálogo | IMPLEMENTADO | `POST /api/productos` | `src/security/product-image-upload.js` | `scripts/ui-contract-test.js` | Carga de imagen segura vía Multer/S3. |
| `CU-0506` | CU-CORE-09 | Actualización y Archivado de Producto | Admin | Catálogo | IMPLEMENTADO | `PUT /api/productos/:id` | `src/security/product-image-upload.js` | `test/domain.test.js` | Archivado lógico sin romper pedidos históricos. |
| `CU-1001` | CU-CORE-03 | Configuración de Extras y Variantes | Cliente | Personalización | IMPLEMENTADO | `GET /api/productos/:id/complementos` | `src/catalog/addons.js` | `test/domain.test.js` | Validación de grupos de complementos vendibles. |
| `CU-1002` | CU-CORE-03 | Validación Servidor de Extras Rechazados | Sistema | Personalización | IMPLEMENTADO | `POST /api/carrito/agregar-pedido` | `src/catalog/addons.js` | `test/domain.test.js` | Rechazo atómico de extras ajenos al producto. |
| `CU-1501` | CU-CORE-04 | Agregar Ítem al Carrito con Recálculo | Cliente | Carrito | IMPLEMENTADO | `POST /api/carrito/agregar-pedido` | `src/domain/money.js` | `test/domain.test.js` | Recálculo estricto de precios en backend. |
| `CU-1502` | CU-CORE-04 | Consulta de Carrito Aislado por Usuario | Cliente | Carrito | IMPLEMENTADO | `GET /api/carrito/:usuarioId` | `src/http/frontend-routes.js` | `test/domain.test.js` | Aislamiento por `usuarioId` o token de sesión. |
| `CU-1503` | CU-CORE-04 | Actualizar Cantidad de Ítem | Cliente | Carrito | IMPLEMENTADO | `POST /api/carrito/actualizar-cantidad` | `server.js` | `test/domain.test.js` | Ajuste de cantidad o eliminación automática en 0. |
| `CU-1504` | CU-CORE-04 | Vaciado de Carrito tras Checkout | Sistema | Carrito | IMPLEMENTADO | `POST /api/carrito/checkout` | `src/domain/fulfillment.js` | `test/domain.test.js` | Limpieza atómica del carrito al confirmar. |
| `CU-2001` | CU-CORE-05 | Checkout con Validación de Inventario | Cliente | Checkout | IMPLEMENTADO | `POST /api/carrito/checkout` | `src/catalog/stock.js` | `test/domain.test.js` | Reserva y comprobación estricta de stock. |
| `CU-2002` | CU-CORE-05 | Idempotencia y Prevención de Doble Clic | Sistema | Checkout | IMPLEMENTADO | `POST /api/carrito/checkout` | `src/http/validation.js` | `test/domain.test.js` | Bloqueo por token de idempotencia en cabecera. |
| `CU-2501` | CU-CORE-06 | Creación de Pedido con Folio Único | Sistema | Pedidos | IMPLEMENTADO | `POST /api/carrito/checkout` | `src/domain/order-workflow.js` | `test/domain.test.js` | Registro transaccional en PostgreSQL. |
| `CU-2502` | CU-CORE-07 | Consulta de Ticket Térmico e Historial | Cliente | Pedidos | IMPLEMENTADO | `GET /api/pedidos/historial` | `src/orders/tracking-token.js` | `scripts/accessibility-static.js` | Formato 80mm con token opaco de seguimiento. |
| `CU-3001` | CU-CORE-06 | Checkout Mercado Pago Sandbox | Cliente | Pagos | IMPLEMENTADO | `POST /api/pagos/mercado-pago/preferencia` | `src/payments/mercado-pago.js` | `test/domain.test.js` | Integración SDK Mercado Pago Checkout Pro. |
| `CU-3002` | CU-CORE-06 | Procesamiento de Webhook Mercado Pago | Sistema | Pagos | IMPLEMENTADO | `POST /api/webhooks/mercado-pago` | `src/payments/ledger.js` | `test/domain.test.js` | Conciliación de pagos y firma HMAC. |
| `CU-3501` | CU-CORE-08 | Transición de Estado en Cocina Kanban | Personal | Cocina | IMPLEMENTADO | `PUT /api/admin/pedidos/:id/estado` | `src/domain/order-workflow.js` | `test/domain.test.js` | Máquina de estados: PENDING->PREPARING->READY. |
| `CU-4501` | CU-CORE-09 | Ajuste Directo de Stock en Inventario | Admin | Inventario | IMPLEMENTADO | `PUT /api/productos/:id` | `src/inventory/ledger.js` | `test/domain.test.js` | Auditoría de movimientos de stock. |
| `CU-5501` | CU-CORE-10 | Dashboard de Administración Obsidian | Admin | Administración | IMPLEMENTADO | `/admin` | `admin.js` | `scripts/ui-contract-test.js` | Contratos UI y tokens visuales Apple Glass. |
| `CU-6001` | CU-CORE-11 | Reportes Financieros y Gráficos Chart.js | Admin | Reportes | IMPLEMENTADO | `GET /api/admin/pedidos` | `src/analytics/report.js` | `test/domain.test.js` | Agregación de ingresos y categorías. |
| `CU-7001` | CU-CORE-14 | Encapasulamiento e Inspección Health Check | Público | Seguridad | IMPLEMENTADO | `GET /api/health` | `src/operations/health-report.js` | `scripts/verify-use-cases.js` | Retorna `status`, `service`, `timestamp`, `database`. |
| `CU-7002` | CU-CORE-14 | Rate Limiting Persistente | Sistema | Seguridad | IMPLEMENTADO | Middleware | `src/security/persistent-rate-limit.js` | `test/domain.test.js` | Protección contra ataques de fuerza bruta. |
