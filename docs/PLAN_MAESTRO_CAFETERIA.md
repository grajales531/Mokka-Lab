# Plan maestro funcional y técnico de Mokka Lab

## 1. Propósito

Este documento consolida tres fuentes:

1. Los 45 casos de uso del documento `Casos_de_Uso_Cafeteria_Web_Admin_Usuario.docx`.
2. El workflow general de cafetería revisado previamente.
3. La implementación real de Mokka Lab sobre Express, Prisma y MySQL.

El objetivo no es crear 45 soluciones aisladas. Cada caso conserva su identificador para trazabilidad, pero la aplicación se construirá por dominios compartidos, transacciones y reglas comunes. Así se evita duplicar lógica de precios, permisos, pagos, inventario y estados.

## 2. Resultado de la comparación

### Decisión general

- Se conservan los 45 casos de uso: todos representan una necesidad válida cuando Mokka Lab incluye tienda web, administración, caja, cocina, inventario y entrega.
- Ningún caso se elimina por completo.
- Se consolidan casos que son dos caras del mismo dominio. Por ejemplo, CU-13 aplica una promoción y CU-36 la administra; deben usar un solo motor de promociones.
- Las funciones avanzadas se implementarán por fases y mediante banderas de funcionalidad. Que un caso permanezca no significa que deba liberarse antes que sus dependencias.
- La aplicación seguirá siendo inicialmente un monolito modular. No se introducirán microservicios sin una necesidad demostrable.

### Fuera del alcance actual

No se incluirán por defecto nómina, contabilidad general completa, tostado industrial, marketplace de terceros, crédito al consumidor, biometría ni optimización avanzada de flotillas. Se podrán integrar después, pero no son necesarios para declarar completa la plataforma de cafetería definida aquí.

## 3. Qué existe hoy

La base actual ya ofrece:

- Sesiones MySQL y acceso local, Google e invitado.
- Catálogo público, búsqueda básica, descuentos, existencias y productos destacados.
- Extras permitidos, productos complementarios y carrito persistente.
- Checkout con efectivo o tarjeta simulada.
- Pedido transaccional con descuento de stock.
- Estados `PENDING`, `PREPARING`, `READY`, `DELIVERED` y `CANCELLED`.
- Confirmación manual de efectivo, cancelación, reembolso lógico y restauración de stock.
- Historial privado, favoritos, likes únicos, reseñas y sugerencias.
- Panel administrativo de productos, inventario, ventas, cocina, reseñas y sugerencias.

La implementación es una base funcional, pero todavía no equivale al flujo completo. Las principales limitaciones son: una sola sucursal implícita, stock por producto en vez de ingredientes, roles sin permisos granulares, pago de tarjeta simulado, ausencia de idempotencia, eventos de pedido, caja, compras, promociones, fidelización, soporte, entrega, auditoría y notificaciones.

## 4. Disposición inicial de los 45 casos de uso

Esta tabla conserva la línea base previa a F0–F8. El estado de cierre actualizado y su evidencia están en `docs/AUDITORIA_CIERRE_45_CASOS.md`.

Leyenda: **Sí** significa que existe el flujo principal; **Parcial**, que existe una parte útil pero faltan reglas esenciales; **No**, que todavía no hay un flujo equivalente.

| ID | Caso de uso | Estado actual | Decisión | Dominio destino | Entrega |
| --- | --- | --- | --- | --- | --- |
| CU-01 | Consultar página de inicio | Parcial | Conservar y ampliar | Experiencia y catálogo | F2 |
| CU-02 | Seleccionar sucursal y modalidad | No | Conservar; base de precio, stock y horario | Sucursales y capacidad | F2 |
| CU-03 | Consultar y buscar menú | Parcial | Conservar y contextualizar por sucursal/canal | Experiencia y catálogo | F2 |
| CU-04 | Ver detalle y personalizar producto | Parcial | Conservar; sustituir extras simples por configurador | Catálogo y recetas | F2 |
| CU-05 | Registrarse | Parcial | Conservar; añadir verificación y consentimientos | Identidad | F1 |
| CU-06 | Iniciar sesión | Parcial | Conservar; añadir sesiones, bloqueo y MFA | Identidad | F1 |
| CU-07 | Recuperar contraseña | No | Conservar | Identidad | F1 |
| CU-08 | Gestionar perfil y preferencias | No | Conservar | Identidad | F1 |
| CU-09 | Gestionar direcciones | No | Conservar; necesario para delivery | Identidad y entrega | F1/F7 |
| CU-10 | Gestionar favoritos | Sí | Conservar | Participación del cliente | F1 |
| CU-11 | Agregar producto al carrito | Parcial | Conservar; firma de configuración e idempotencia | Compra | F3 |
| CU-12 | Editar y validar carrito | Parcial | Conservar; revalidar reglas, precios y promociones | Compra | F3 |
| CU-13 | Aplicar cupón o promoción | No | Conservar; compartir motor con CU-36 | Comercial | F3/F6 |
| CU-14 | Realizar checkout | Parcial | Conservar; coordinar con CU-15 y CU-16 | Compra | F3 |
| CU-15 | Procesar pago | Sí | Mercado Pago Checkout Pro, webhook firmado, retorno verificado y reembolsos idempotentes | Pagos | F3 |
| CU-16 | Crear pedido | Parcial | Conservar; instantánea, folio, reserva y eventos | Pedidos | F3 |
| CU-17 | Consultar seguimiento | Parcial | Conservar; línea de tiempo, ETA y token invitado | Pedidos | F3 |
| CU-18 | Cancelar pedido | Parcial | Conservar; autoservicio según política | Pedidos y reembolsos | F3 |
| CU-19 | Repetir pedido | No | Conservar; crear carrito con catálogo vigente | Compra | F6 |
| CU-20 | Emitir reseña | Parcial | Conservar; exigir pedido completado y moderación | Participación | F6 |
| CU-21 | Abrir caso de soporte | No | Conservar; migrar sugerencias cuando corresponda | Soporte | F7 |
| CU-22 | Crear pedido desde caja | No | Conservar porque el alcance incluye caja y efectivo | POS y caja | F4 |
| CU-23 | Aceptar o rechazar pedido | Parcial | Conservar; decisión explícita, motivo y promesa | Operación | F4 |
| CU-24 | Preparar pedido | Parcial | Conservar; evolucionar Kanban a líneas/estaciones | Producción | F4 |
| CU-25 | Gestionar faltante o sustitución | No | Conservar | Producción y reembolsos | F4 |
| CU-26 | Marcar listo y entregar en sucursal | Parcial | Conservar; añadir verificación y eventos | Operación | F4 |
| CU-27 | Asignar y completar entrega | No | Conservar detrás de modalidad delivery | Entrega | F7 |
| CU-28 | Gestionar categorías | Parcial | Conservar; reemplazar texto libre por entidad | Catálogo | F2 |
| CU-29 | Gestionar productos y variantes | Parcial | Conservar y versionar | Catálogo | F2 |
| CU-30 | Gestionar modificadores y recetas | Parcial | Conservar; unir personalización e inventario | Catálogo e inventario | F2/F5 |
| CU-31 | Gestionar precios y disponibilidad | Parcial | Conservar; reglas por contexto y vigencia | Catálogo | F2 |
| CU-32 | Gestionar sucursales y horarios | No | Conservar | Sucursales y capacidad | F2 |
| CU-33 | Gestionar usuarios, empleados y roles | Parcial | Conservar; reemplazar admin total por RBAC | Identidad y autorización | F1 |
| CU-34 | Gestionar inventario | Parcial | Conservar; reemplazar stock global por kardex | Inventario | F5 |
| CU-35 | Registrar compras y proveedores | No | Conservar | Compras | F5 |
| CU-36 | Gestionar promociones y cupones | No | Conservar; compartir motor con CU-13 | Comercial | F6 |
| CU-37 | Gestionar fidelización | No | Conservar | Fidelización | F6 |
| CU-38 | Cancelación y reembolso administrativo | Parcial | Conservar; compartir motor con CU-18 | Pagos y soporte | F3/F7 |
| CU-39 | Gestionar tickets de soporte | Parcial | Conservar; evolucionar buzón a tickets con SLA | Soporte | F7 |
| CU-40 | Consultar dashboard y reportes | Parcial | Conservar; definir KPIs y conciliación | Analítica | F8 |
| CU-41 | Configurar notificaciones | No | Conservar | Notificaciones | F7 |
| CU-42 | Consultar auditoría | No | Conservar; requisito transversal desde F1 | Gobierno y seguridad | F1/F8 |
| CU-43 | Abrir y cerrar turno/caja | No | Conservar; requisito para efectivo en POS | POS y caja | F4 |
| CU-44 | Gestionar capacidad y pausas | No | Conservar | Sucursales y operación | F2/F4 |
| CU-45 | Administrar configuración general | Parcial | Conservar; versionar y proteger secretos | Plataforma | F1/F8 |

## 5. Consolidaciones para evitar duplicación

Los casos mantienen su trazabilidad, pero comparten implementación:

1. **Sucursal y disponibilidad:** CU-02, CU-31, CU-32 y CU-44.
2. **Catálogo y configurador:** CU-03, CU-04 y CU-28 a CU-30.
3. **Compra transaccional:** CU-11 a CU-16.
4. **Ciclo del pedido:** CU-17, CU-18 y CU-23 a CU-27.
5. **Promociones:** CU-13 consume las reglas que administra CU-36.
6. **Cancelaciones y reembolsos:** CU-18 y CU-38 comparten libro financiero; cambian actor y permisos.
7. **Soporte:** CU-21 crea los tickets que CU-39 administra.
8. **Inventario y compras:** CU-30, CU-34 y CU-35 comparten ingredientes, unidades, lotes, recetas y movimientos.
9. **Administración y control:** CU-33, CU-40, CU-42 y CU-45 comparten autorización, alcance y auditoría.

## 6. Funciones actuales fuera del catálogo recibido

### Likes globales y productos destacados

Se conservan. El like expresa popularidad comunitaria y es distinto de favorito, que es privado. Los destacados automáticos se derivarán del ranking de likes, con controles contra abuso y desempate documentado. No deben desplazar disponibilidad local.

### Productos complementarios

Se conservan como recomendación y venta adicional. Podrán considerar carrito, sucursal, disponibilidad y alérgenos, pero nunca alterarán silenciosamente el pedido.

### Buzón de sugerencias

Se conserva la experiencia, pero sus datos se migrarán a soporte con tipos `SUGGESTION`, `COMPLAINT`, `ORDER_ISSUE` y `ACCOUNT_ISSUE`. Así no existirán dos bandejas incompatibles.

### Favoritos

Se conservan como CU-10. Un favorito puede permanecer aunque no esté disponible, pero debe mostrar la disponibilidad vigente.

## 7. Elementos actuales que se retirarán o transformarán

No se borrarán hasta migrar y verificar datos.

| Elemento actual | Acción | Motivo |
| --- | --- | --- |
| `Product.legacyLikeCount` | Retirar tras conciliación | Duplica los likes reales y puede divergir. |
| `Product.featuredAutomatic` | Derivar o convertir en caché | El ranking debe tener una sola fuente de verdad. |
| `Product.category` como texto | Migrar a `Category` y relación | Impide orden, publicación, horario y alcance. |
| `Product.stock` global | Migrar a proyección de disponibilidad | No representa ingredientes, reservas, lotes ni sucursales. |
| `ProductAllowedExtra` | Migrar a grupos de modificadores | No soporta mínimos, máximos, variantes o incompatibilidades. |
| `CARD_TEST` | Limitar a desarrollo y pruebas | No es un cobro real ni conciliable. |
| Autorización basada solo en `ADMIN` | Sustituir por capacidades/alcance | Cada puesto necesita permisos diferentes. |
| Reseña no vinculada a pedido | Sustituir por reseña verificada | CU-20 exige compra completada y pertenencia. |
| Sugerencia como entidad aislada | Migrar a ticket tipado | Evita duplicar atención, estados y reportes. |

## 8. Arquitectura objetivo

- Monolito modular Node.js/Express durante esta etapa.
- Prisma y MySQL como persistencia transaccional.
- Servicios de dominio independientes de HTML y de `req`/`res`.
- API versionada bajo `/api/v1`.
- Trabajos asíncronos para notificaciones, conciliación y exportaciones.
- Patrón outbox en MySQL para que un pedido no dependa de correo, SMS o analítica.
- Banderas de funcionalidad por sucursal y ambiente.

### Módulos

1. `identity`: cuentas, sesiones, verificación, recuperación, perfil, direcciones y consentimientos.
2. `authorization`: roles, capacidades, alcances y MFA.
3. `branches`: sucursales, zonas, horarios, modalidades, capacidad y pausas.
4. `catalog`: categorías, variantes, modificadores, alérgenos, precios y publicación.
5. `cart`: configuración, validación, totales y checkout.
6. `payments`: intentos, eventos, conciliación y reembolsos.
7. `orders`: instantáneas, folios, estados, eventos y seguimiento.
8. `operations`: aceptación, estaciones, producción, sustituciones y entrega.
9. `pos`: cajas, turnos, movimientos y pedidos presenciales.
10. `inventory`: ingredientes, recetas, lotes, reservas, kardex y conteos.
11. `purchasing`: proveedores, órdenes, aprobaciones y recepciones.
12. `commercial`: promociones, fidelización, likes, favoritos y recomendaciones.
13. `delivery`: cobertura, asignaciones, estados y evidencia mínima.
14. `support`: tickets, mensajes, SLA, escalamiento y satisfacción.
15. `notifications`: plantillas, preferencias, cola y entregas.
16. `reporting`: KPIs, filtros, exportaciones y conciliación.
17. `governance`: auditoría, configuración, privacidad y retención.

## 9. Modelo MySQL objetivo

La ampliación será incremental; no se reemplazará el esquema de una sola vez.

### Identidad y permisos

- `users`, `user_profiles`, `user_addresses`, `user_consents`
- `sessions`, `email_verification_tokens`, `password_reset_tokens`, `mfa_factors`
- `roles`, `permissions`, `user_role_assignments`, `role_permissions`
- `employee_branch_scopes`

### Sucursales y catálogo

- `branches`, `branch_hours`, `branch_special_hours`, `branch_channels`
- `delivery_zones`, `capacity_slots`, `ordering_pauses`
- `categories`, `category_branch_rules`
- `products`, `product_variants`, `product_images`, `product_allergens`
- `modifier_groups`, `modifier_options`, `product_modifier_groups`
- `price_rules`, `availability_rules`

### Compra, pago y pedido

- `carts`, `cart_items`, `cart_item_modifiers`, `checkout_sessions`
- `payment_attempts`, `payment_events`, `refunds`, `refund_items`
- `orders`, `order_items`, `order_item_modifiers`, `order_events`
- `order_adjustments`, `order_reservations`, `idempotency_keys`

### Operación, caja y entrega

- `stations`, `order_line_tasks`, `production_events`, `substitution_requests`
- `registers`, `cash_shifts`, `cash_movements`, `cash_counts`
- `delivery_assignments`, `delivery_events`, `delivery_evidence`

### Inventario y compras

- `ingredients`, `units`, `unit_conversions`, `recipes`, `recipe_items`
- `inventory_lots`, `inventory_balances`, `inventory_movements`, `stock_reservations`
- `suppliers`, `supplier_items`, `purchase_orders`, `purchase_order_items`
- `goods_receipts`, `goods_receipt_items`, `purchase_approvals`

### Comercial, soporte y control

- `promotions`, `promotion_rules`, `promotion_codes`, `promotion_redemptions`
- `loyalty_accounts`, `loyalty_ledger`, `loyalty_rules`
- `support_tickets`, `support_messages`, `support_attachments`, `support_events`
- `notification_templates`, `notification_preferences`, `notification_deliveries`
- `audit_events`, `outbox_events`, `application_settings`, `feature_flags`

## 10. Máquinas de estados objetivo

El estado operativo y el financiero permanecen separados.

### Pedido

`DRAFT -> AWAITING_PAYMENT -> RECEIVED -> ACCEPTED -> IN_PREPARATION -> READY -> HANDED_OFF -> COMPLETED`

Salidas controladas: `RECEIVED -> REJECTED`, estados permitidos a `CANCELLED`, incidencias a `ON_HOLD` y delivery mediante `ASSIGNED -> OUT_FOR_DELIVERY -> DELIVERED`.

Cada transición tendrá actor, motivo, versión esperada y evento inmutable. La interfaz nunca podrá inventar una transición que el backend no permita.

### Pago

`CREATED -> REQUIRES_ACTION/PENDING -> AUTHORIZED -> CAPTURED`

Salidas adicionales: `FAILED`, `CANCELLED`, `PARTIALLY_REFUNDED`, `REFUNDED` y `CHARGEBACK`. El backend conciliará la respuesta o webhook firmado del proveedor.

## 11. Fases de implementación

### F0. Normalización y red de seguridad

- Convertir este plan en backlog trazable por CU.
- Corregir codificación UTF-8 y validar variables de entorno.
- Separar rutas, servicios, repositorios, validadores y frontend sin cambiar comportamiento.
- Añadir pruebas unitarias, API y end-to-end; mantener el smoke test.
- Crear datos de prueba deterministas y estrategia de respaldo/restauración.
- Documentar contratos de API y errores.

**Salida:** flujo actual cubierto por pruebas y listo para migraciones incrementales.

### F1. Identidad, autorización y gobierno base

Casos: CU-05 a CU-10, CU-33, base de CU-42 y CU-45.

- Verificación de correo, recuperación de contraseña y revocación de sesiones.
- Perfil, preferencias, consentimientos y direcciones.
- RBAC por capacidad y alcance de sucursal.
- MFA obligatorio para administradores.
- Rate limiting, CSRF, cookies seguras y reautenticación sensible.
- Auditoría inmutable y configuración no secreta versionada.

**Salida:** ningún endpoint administrativo depende solo de ocultar botones o del rol global `ADMIN`.

### F2. Sucursales, catálogo y configurador

Casos: CU-01 a CU-04, CU-28 a CU-32 y base de CU-44.

- Sucursales, zona horaria, horarios regulares y especiales.
- Modalidades iniciales: recoger y consumir; delivery habilitable.
- Categorías como entidad con orden, publicación y alcance.
- Productos versionados, variantes y grupos de modificadores.
- Alérgenos, etiquetas e incompatibilidades.
- Precios/disponibilidad por sucursal, canal, horario y vigencia.
- Capacidad por franja y pausas por modalidad.
- Migración compatible del catálogo actual.

**Salida:** oferta, precio y disponibilidad varían por sucursal sin alterar pedidos históricos.

### F3. Compra, pago, pedido y seguimiento

Casos: CU-11 a CU-18 y base de CU-38.

- Firma canónica de configuración para combinar líneas idénticas.
- Calculador único de precios, impuestos, descuentos, tarifas y propina.
- Checkout con dirección/mesa/recogida, horario e instantánea final.
- Idempotencia en carrito, pago, pedido y reembolso.
- Adaptador de pago real; `CARD_TEST` solo en desarrollo.
- Webhooks firmados, conciliación y recuperación de respuestas perdidas.
- Folio, instantáneas, reservas y eventos de pedido.
- Seguimiento con línea de tiempo y token seguro de invitado.
- Cancelación de cliente según estado y política.

**Salida:** una clave produce como máximo un cobro y un pedido; fallar una notificación no revierte la compra.

### F4. Operación, producción, POS y caja

Casos: CU-22 a CU-26, CU-43 y finalización de CU-44.

- Aceptación/rechazo con hora prometida.
- Producción por estación y línea.
- Rehechos, faltantes, sustituciones y ajustes financieros.
- Verificación de listo y entrega en sucursal.
- POS para venta anónima o cliente identificado.
- Apertura/cierre de turno, fondo, movimientos y arqueo.
- Efectivo bloqueado cuando no existe turno abierto.

**Salida:** cada venta en efectivo concilia con caja y cada línea preparada tiene tiempos y responsable.

### F5. Ingredientes, recetas, inventario y compras

Casos: finalización de CU-30, CU-34 y CU-35.

- Ingredientes, unidades, conversiones y recetas versionadas.
- Lotes, caducidad, disponible/reservado y kardex inmutable.
- Entrada, merma, ajuste, conteo y transferencia.
- Proveedores, órdenes, aprobación y recepción parcial.
- Costos, diferencias y documentos controlados.
- Disponibilidad del menú derivada de recetas e inventario.

**Salida:** toda variación se explica por un movimiento y una recepción repetida no duplica stock.

### F6. Promociones, fidelización y participación

Casos: CU-13, CU-19, CU-20, CU-36 y CU-37; evolución de CU-10.

- Motor de promociones con alcance, vigencia, límites, prioridad y combinación.
- Simulador administrativo idéntico al checkout.
- Libro de puntos con acumulación, reserva, canje, vencimiento y reversión.
- Repetir pedido con oferta y precios actuales.
- Reseña verificada y moderación.
- Likes con antifraude básico y favoritos privados.

**Salida:** descuento, cupón y puntos son transaccionales y reversibles sin editar saldos.

### F7. Entrega, soporte y notificaciones

Casos: CU-21, CU-27, CU-39, CU-41 y finalización de CU-09/CU-38.

- Cobertura y validación de dirección.
- Asignación de repartidor y estados de entrega.
- Acceso temporal a datos mínimos del cliente.
- Tickets con prioridad, SLA, mensajes públicos y notas internas.
- Migración del buzón a tickets tipados.
- Reembolsos parciales/totales con autorización por monto.
- Preferencias, plantillas y cola reintentable de notificaciones.

**Salida:** una incidencia mantiene historial y fallar mensajes no afecta el pedido.

### F8. Analítica, privacidad, resiliencia y producción

Casos: CU-40, finalización de CU-42 y CU-45; endurecimiento transversal.

- Diccionario de KPIs y reportes por sucursal/canal/modalidad.
- Conciliación de pedidos, pagos, reembolsos, caja e inventario.
- Exportaciones auditadas.
- Exportación/eliminación de datos, retención y enmascaramiento.
- Logs estructurados, correlation ID, métricas, alertas y trazas.
- Backups verificados, restauración y plan de incidentes.
- Pruebas de carga, accesibilidad y seguridad.

**Salida:** la plataforma puede operar y auditarse sin conocimiento manual de la base.

## 12. Orden de migraciones sin detener la aplicación

Para cada sustitución se usará expandir–migrar–contraer:

1. Crear tablas/columnas nuevas sin eliminar las anteriores.
2. Importar y conciliar datos actuales.
3. Usar escritura dual solo durante la transición necesaria.
4. Cambiar lecturas a la nueva fuente.
5. Ejecutar conciliación.
6. Retirar escritura antigua.
7. Eliminar estructura obsoleta en una migración posterior y respaldada.

Las migraciones destructivas nunca compartirán despliegue con el primer cambio de lectura.

## 13. Reglas transversales obligatorias

- Fechas en UTC y presentación en zona horaria de sucursal.
- Dinero decimal y moneda explícita.
- Precio, disponibilidad y permisos validados en backend.
- Idempotencia en pago, pedido, recepción, reembolso y movimientos críticos.
- Concurrencia controlada en estados y saldos.
- Instantáneas históricas; nunca reconstruir ventas con catálogo actual.
- Auditoría con actor, alcance, motivo, fecha, resultado y `correlationId`.
- Datos personales mínimos, cifrados o enmascarados.
- Archivos validados por tipo real, tamaño y análisis de seguridad.
- Accesibilidad WCAG 2.2 AA.
- Español inicial, preparado para localización.
- Ningún módulo termina si solo tiene tabla, API o pantalla.

## 14. Definición de terminado por caso de uso

Cada CU deberá incluir:

1. Criterios específicos Dado/Cuando/Entonces.
2. Migración MySQL y compatibilidad/rollback.
3. Seed o fábrica de prueba.
4. Servicio de dominio y validación en servidor.
5. Endpoints documentados con autorización y errores.
6. Interfaz según actor.
7. Estados vacío, carga, error, reintento y concurrencia.
8. Auditoría, métricas y notificaciones aplicables.
9. Pruebas unitarias, integración/API y end-to-end.
10. Pruebas negativas de permisos, precio y acceso ajeno.
11. Accesibilidad de teclado, foco, etiquetas y contraste.
12. Documentación y evidencia de aceptación.

## 15. Estrategia de pruebas

- **Unitarias:** precios, promociones, recetas, permisos, estados y reembolsos.
- **Integración:** Prisma/MySQL, transacciones, reservas, outbox y adaptadores.
- **API:** contratos, alcance, idempotencia, validación y paginación.
- **End-to-end:** registro, compra, pago, producción, entrega, cancelación y soporte.
- **Concurrencia:** último producto, doble pago, doble recepción, estados y canje.
- **Seguridad:** sesión, MFA, CSRF, XSS, inyección, rate limit, archivos y secretos.
- **Accesibilidad:** teclado, lector de pantalla, zoom, contraste y errores.
- **Rendimiento:** catálogo, carrito, checkout, producción y reportes.
- **Recuperación:** webhook tardío, timeout, caída de proveedor, job duplicado y backup.

Herramientas recomendadas: Vitest o Node Test Runner, Supertest y Playwright.

## 16. Puertas de aceptación por fase

Una fase solo se cierra cuando:

- Las migraciones funcionan desde base vacía y desde la versión anterior.
- El seed es idempotente.
- Las rutas respetan permisos y alcance.
- Los flujos críticos pasan en MySQL real.
- No hay regresión en el smoke test.
- Se probaron éxito, error, reintento y concurrencia.
- Existe conciliación para dinero, puntos, caja o inventario cuando aplique.
- El mapa CU -> pantalla -> endpoint -> tabla -> prueba está actualizado.

## 17. Decisiones adoptadas y puntos de confirmación

El plan puede comenzar con estas decisiones recomendadas:

1. **Multi-sucursal en el modelo y una sucursal inicial en operación.**
2. **Recoger y consumir primero; delivery mediante bandera.**
3. **MySQL continúa como base oficial.** Los JSON solo sirven para migración/seed.
4. **Pago abstraído por proveedor.** Se elegirá antes de F3; `CARD_TEST` no será producción.
5. **Impuestos configurables.** La facturación fiscal nacional será integración separada.
6. **Inventario por ingredientes como fuente de verdad.** Stock de producto será proyección temporal.
7. **Likes permanecen.** Favoritos son privados y fidelización tiene libro propio.
8. **Monolito modular.** Servicios separados solo por una necesidad comprobada.

## 18. Observaciones sobre el documento recibido

El contenido funcional es aprovechable y completo, pero antes de convertirlo en tickets se normalizarán dos defectos editoriales repetidos:

- En varios casos, **Prioridad** contiene criterios de aceptación en lugar de `Alta`, `Media` o `Baja`.
- Los criterios de aceptación repiten tres reglas genéricas de seguridad y auditoría. Se conservarán como requisitos transversales, pero cada CU tendrá criterios funcionales propios.

No se perderá ninguna regla sustantiva durante esa limpieza.

## 19. Primer incremento ejecutable

El primer incremento será F0 y la parte estructural de F1:

1. Crear la matriz de trazabilidad automatizable.
2. Modularizar el servidor sin modificar contratos actuales.
3. Introducir validación central, errores y pruebas de API.
4. Crear roles, permisos, alcances y auditoría.
5. Añadir recuperación, perfil, direcciones y sesiones.
6. Migrar las rutas administrativas al control de capacidades.

Después, F2 podrá ampliar catálogo y sucursales sin reproducir permisos globales ni datos sin auditoría.

## 20. Registro de implementación

### 2026-07-15 — Inicio de F0 y base de F1

- La prueba integral existente pasó contra MySQL antes de la refactorización.
- Se extrajeron reglas de dinero, validación, estados de pedido y capacidades a módulos probables de forma aislada.
- Se añadieron pruebas unitarias y verificación automática de CU-01 a CU-45.
- Se sustituyó la comprobación administrativa rígida por middleware de capacidades.
- Se agregó `audit_events`, correlation ID y consulta paginada de auditoría exclusiva para administradores.
- Cambios de estado, cobros en efectivo, catálogo, reseñas y sugerencias generan auditoría transaccional.
- La migración `20260715120000_add_audit_events` fue aplicada correctamente.
- Las pruebas unitarias y el recorrido completo de compra, cancelación, efectivo y entrega continúan aprobando.

F0 permanece en progreso hasta separar las rutas HTTP del servicio monolítico y ampliar la cobertura de API; F1 ya tiene su base de permisos y auditoría.

### 2026-07-16 — Identidad de cliente aplicada y validada en MySQL

- Se añadieron perfil, teléfono, idioma, consentimiento de marketing y estado de verificación de correo.
- Se implementaron hasta 10 direcciones por cliente con dirección predeterminada y auditoría.
- Se agregaron tokens de un solo uso y con vencimiento para verificación y recuperación de contraseña; solo se persisten hashes SHA-256.
- Se creó el centro de cuenta del cliente con pedidos, perfil y direcciones, manteniendo el lenguaje visual Apple Glass existente.
- La recuperación de contraseña funciona de extremo a extremo en desarrollo y queda preparada para conectar el proveedor de correo transaccional.
- Se añadieron pruebas unitarias de tokens, perfil y direcciones, además de ampliar el smoke test MySQL.
- Docker Desktop quedó operativo con MySQL 8.4 saludable en el puerto `3307`.
- Se aplicaron correctamente las migraciones `20260715044000_init_mysql`, `20260715120000_add_audit_events` y `20260716100000_add_customer_profile`.
- La base se pobló con el catálogo inicial y el smoke test MySQL completo aprobó registro, verificación de correo, perfil, direcciones, recuperación de contraseña, compra, efectivo, entrega y auditoría.
- La validación visual automatizada aprobó el centro de cuenta en escritorio (`1440px`) y móvil (`390px`) sin desbordamiento horizontal.

La siguiente fase es F2: sucursales, horarios, canales, categorías, variantes, modificadores, precios y disponibilidad contextual.

### 2026-07-16 — Inicio operativo de F2

- Se añadió la migración expansiva `20260716160000_add_branch_catalog_foundation` sin eliminar los campos heredados de producto ni la tabla de sesiones.
- MySQL ya almacena sucursales, horarios regulares y especiales, canales, modalidades, capacidad, pausas, categorías, reglas por sucursal, ofertas locales, variantes y grupos de modificadores.
- El seed crea de forma idempotente la sucursal principal, publica sus modalidades y enlaza las categorías y existencias actuales con ofertas por canal.
- El catálogo público resuelve precio, stock y disponibilidad por sucursal/canal; carrito y pedido conservan el contexto y el pedido guarda la sucursal como instantánea histórica.
- Checkout, cancelación y limpieza de pruebas descuentan o restauran tanto el stock heredado como la oferta local durante la transición.
- Se añadieron APIs públicas de sucursales y categorías, APIs administrativas auditadas para gestionarlas y una capacidad específica `branches.manage`.
- La tienda incorpora selector Apple Glass de sucursal y modalidad, filtros de categoría provenientes de MySQL y protección contra cambiar de contexto con artículos activos.
- La validación aprobó sintaxis, trazabilidad de 45 casos, 9 pruebas unitarias, smoke test completo y revisión visual responsive en `1440px` y `390px` sin desbordamiento.

F2 continúa en progreso: falta construir las pantallas administrativas del configurador y sustituir por completo `Product.category`, `Product.stock` y `ProductAllowedExtra` después de verificar la migración de datos.

### 2026-07-16 — Configurador comercial y personalización persistente

- La migración `20260716190000_add_product_configuration` agregó alérgenos, etiquetas dietéticas, selección de variante, modificadores de carrito/pedido y configuración comercial sin eliminar las estructuras heredadas.
- El seed normaliza la sucursal inicial como `plaza` / `Moka-Lab`, con zona `America/Mexico_City`, horarios `00:00–22:00` entre semana y `00:00–20:00` en fin de semana.
- Recoger y comer en sucursal tienen una promesa inicial de 35 minutos. Delivery usa cobertura radial genérica de 8 km, mínimo de $150 MXN, tarifa de $35 MXN, gratuidad desde $350 MXN y promesa de 45 minutos; no se inventaron colonias ni ubicaciones comerciales.
- Bebidas configurables incluyen cuatro tamaños, temperatura, leche, espresso, shots, dulzor, edulcorante, sabores, bombas de jarabe, hielo, espuma, crema fría, crema batida, drizzle, toppings e intensidad de chai/matcha. Alimentos incluyen presentaciones, cocción, picante, tostado, pan, queso, salsas/aderezos, acompañamientos, agregados, retiros y servicio de postres.
- Cada grupo aplica mínimos, máximos, opciones predeterminadas, orden y diferencias de precio. El backend vuelve a validar todas las selecciones y calcula el precio sin confiar en el navegador.
- Variante, modificadores e instrucciones especiales quedan persistidos en el carrito y se copian al pedido, de modo que cambios futuros del catálogo no alteren la venta histórica.
- Se agregó configuración comercial en MySQL para moneda, impuestos incluidos, tasa, propinas, compra invitada y programación; la tasa inicial es un parámetro provisional, no una decisión fiscal irreversible.
- La tienda conserva el estilo Apple Glass y muestra alérgenos, etiquetas dietéticas, precio estimado y reglas de selección. La validación automatizada aprobó escritorio y móvil sin desbordamiento horizontal.
- El panel administrativo permite seleccionar cualquier producto, editar sus variantes activas/predeterminadas y asignar cualquiera de los 22 grupos de modificadores. Las variantes retiradas se desactivan en lugar de borrarse para preservar referencias históricas.
- La sucursal, sus siete horarios y los cinco pares canal/modalidad también son editables desde administración; delivery mantiene pedido mínimo, radio, tarifa y umbral gratuito sin depender de zonas ficticias.
- Categorías, grupos globales y opciones cuentan con altas, edición, orden, publicación y archivado administrativo auditado. Las opciones omitidas se desactivan y no se eliminan si ya forman parte de carritos o pedidos históricos.
- El smoke test crea, edita, archiva y elimina de forma controlada entidades temporales para demostrar que los CRUD administrativos operan realmente contra MySQL sin contaminar el catálogo inicial.

### 2026-07-17 — Base transaccional de F3

- La migración `20260716230000_add_order_transaction_foundation` agregó folio único, versión, desglose financiero, moneda, promesa, `order_events` e `idempotency_keys`; los pedidos previos recibieron folio y evento de importación.
- Checkout acepta `Idempotency-Key`, guarda solicitud y respuesta en la misma transacción del pedido y devuelve exactamente el pedido original ante un reintento equivalente. Reutilizar la clave con datos diferentes responde conflicto.
- El calculador único desglosa artículos, descuento, impuesto incluido o adicional, delivery y propina. La tienda consume las mismas reglas comerciales y presenta opciones de propina Apple Glass.

### 2026-07-17 — Contexto de entrega y programación de F3

- La migración `20260717030000_add_checkout_fulfillment_context` agrega al pedido la fecha solicitada, la instantánea del cumplimiento y notas generales, sin depender de que la dirección del perfil siga existiendo.
- Delivery exige una dirección guardada del mismo usuario, aplica pedido mínimo y conserva destinatario, teléfono, domicilio, instrucciones y coordenadas disponibles. No se inventan colonias ni zonas; el radio queda como regla comercial hasta disponer de coordenadas reales.
- Comer en sucursal admite una referencia opcional de mesa o entrega en barra. Recoger conserva el nombre y teléfono disponibles del cliente.
- La programación respeta anticipación por modalidad, intervalos, horizonte configurable, horario regular/especial y capacidad por sucursal/modalidad. Los pedidos inmediatos mantienen la promesa calculada.
- La clave de idempotencia ahora incluye dirección, horario, mesa y notas, evitando que una misma clave pueda reutilizarse silenciosamente con otro contexto.
- El smoke test recorre recoger, delivery programado con dirección y comer aquí con referencia de mesa; además verifica efectivo, cancelación, restauración de inventario y limpieza de datos temporales.

### 2026-07-17 — Libro financiero y concurrencia de F3

- Las migraciones `20260717043000_add_payment_ledger` y `20260717044500_backfill_legacy_refunds` agregan `payment_attempts`, `payment_events`, `refunds` y `refund_items`, además de consolidar pagos/reembolsos históricos existentes.
- `Payment` conserva proveedor, versión y monto reembolsado. `CARD_TEST` y efectivo implementan el mismo contrato de intentos/eventos sin almacenar tarjeta, CVV ni datos bancarios.
- Cancelación del cliente, cancelación administrativa y reembolso manual comparten un único motor transaccional. Un pago pendiente se cancela; uno capturado genera un reembolso trazable con partidas y evento inmutable.
- El endpoint administrativo de reembolsos acepta devoluciones parciales o completas, valida el saldo, exige motivo y clave idempotente, y rechaza reutilizar la misma clave con otro importe o motivo.
- Cobro y transiciones de pedido usan versiones optimistas en MySQL. Dos operadores con la misma versión no pueden aplicar cambios simultáneos; el segundo recibe conflicto y debe recargar.
- El panel Apple Glass muestra el saldo financiero real y ofrece un modal de reembolso sólo cuando queda saldo. La recaudación descuenta reembolsos y no contabiliza pagos pendientes ni completamente devueltos.
- Las pruebas cubren cálculo de saldo, partidas de reembolso, permisos, reembolso completo por cancelación, reembolso parcial, repetición idempotente y versión obsoleta.
- Cada pedido registra creación y estado inicial del pago; cobro en efectivo, cancelación del cliente y transiciones administrativas agregan eventos inmutables con actor y metadata.
- El pedido expone folio, versión, promesa y línea de tiempo. `GET /api/pedidos/:id/seguimiento` valida pertenencia y `POST /api/pedidos/:id/cancelar` aplica estado, tiempo, reembolso y restauración de stock en una transacción.
- Las pruebas demuestran que dos solicitudes con la misma clave generan un solo pedido, que una clave no puede cambiar de contenido y que la cancelación del cliente restaura inventario y registra el evento correspondiente.
- La configuración comercial también cuenta con pantalla administrativa y auditoría; el panel tolera que Chart.js no esté disponible sin impedir el historial de ventas.
- Sintaxis, trazabilidad, 14 pruebas unitarias y el smoke test MySQL completo quedaron aprobados con una compra personalizada real.

### 2026-07-17 — Seguimiento público seguro de F3

- La migración `20260717050000_add_public_order_tracking` agrega a cada pedido una huella SHA-256 única y una expiración. MySQL nunca almacena el token compartible en texto claro.
- El checkout crea un token aleatorio de 256 bits con vigencia predeterminada de siete días. La respuesta idempotente devuelve el mismo enlace si el navegador repite exactamente la compra, sin crear otro pedido.
- El token se coloca en el fragmento `#token=` del enlace; esa parte no llega al servidor al solicitar la página ni se filtra como `Referer`. El JavaScript lo usa solamente para llamar al endpoint público sin sesión.
- `GET /api/pedidos/seguimiento/publico/:token` devuelve sólo folio, sucursal, modalidad, estado, tiempos, cantidades y eventos operativos. Excluye usuario, correo, teléfono, dirección, notas, metadata interna y libro de pago.
- `POST /api/pedidos/:id/seguimiento-token/renovar` exige que la sesión sea dueña del pedido, reemplaza la huella, invalida inmediatamente el enlace anterior y registra evento y auditoría.
- La tienda ofrece el enlace al terminar el checkout y permite generar/copiar uno nuevo desde el historial. La nueva pantalla responsive mantiene el lenguaje Apple Glass y explica expresamente la protección de datos.
- Las pruebas cubren opacidad, hash y expiración del token, acceso anónimo, ausencia de campos privados, rechazo de tokens inválidos, rotación y revocación del enlace anterior.

### 2026-07-17 — Aceptación y producción por estaciones de F4

- La migración `20260717060000_add_production_operations` agrega estaciones, reglas producto-estación, órdenes de producción, tareas por línea e incidencias. Todas las entidades conservan actor, fechas, versión y relaciones con el pedido original.
- El seed configura bar y bebidas, cocina caliente, cocina fría, panadería/postres y control/entrega para `Moka-Lab`. Las reglas iniciales se crean sólo cuando el producto aún no tiene asignación, por lo que futuras decisiones administrativas no se sobrescriben.
- Aceptar un pedido crea una tarea por línea y conserva la hora prometida; rechazar exige motivo y, en una única transacción, cancela el pedido, restaura existencias, revierte el pago y registra eventos/auditoría.
- Cada tarea transita entre cola, preparación, bloqueo, terminada y cancelada con control optimista de versión. El primer inicio mueve automáticamente el pedido a preparación y registra al responsable.
- Faltante, sustitución, calidad y rehecho tienen registro propio. Una incidencia operativa bloquea la línea; resolver la última incidencia abierta la devuelve a preparación. Un rehecho incrementa su contador y reinicia los tiempos sin borrar el primer historial.
- El endpoint general de estado rechaza iniciar un pedido no aceptado y no permite marcarlo listo hasta que todas las líneas estén terminadas.
- La pantalla de cocina conserva Apple Glass y ahora muestra decisión, promesa, estaciones con color, responsable, línea, incidencias y acciones. Los motivos se capturan en un modal propio; no se usan diálogos nativos.
- La prueba integral cubre aceptación, división por estación, inicio, sustitución, bloqueo, resolución, finalización de todas las líneas, control de versión, listo, cobro en efectivo y entrega. También comprueba rechazo con reembolso y restauración.

### 2026-07-17 — Turnos, movimientos y arqueo de caja de F4

- La migración `20260717070000_add_cash_shifts` agrega turnos y movimientos inmutables. `openKey` impone en MySQL un solo turno abierto por combinación sucursal-terminal incluso ante aperturas concurrentes.
- Apertura y cierre conservan operador, fondo, notas, tiempos y versión. El cierre calcula efectivo esperado, efectivo contado y diferencia sin modificar o eliminar movimientos previos.
- Entradas, salidas y ajustes manuales exigen motivo y clave idempotente. Repetir la misma clave conserva un único movimiento; reutilizarla con otro contenido devuelve conflicto.
- Confirmar un pago en efectivo ahora exige caja abierta, bloquea optimistamente el turno y agrega `CASH_SALE` relacionado con pedido y pago dentro de la misma transacción. Si la caja fue cerrada desde otra pantalla, el cobro completo se revierte.
- Los reembolsos en efectivo comparten el mismo principio y agregan un movimiento negativo `CASH_REFUND`; si no hay turno abierto, la salida física queda bloqueada.
- La pestaña Apple Glass “POS y Caja” permite seleccionar sucursal/terminal, abrir turno, consultar indicadores, registrar movimientos, revisar el libro, capturar el conteo y consultar cierres recientes.
- Las pruebas cubren signos de movimientos, cálculo de arqueo, rechazo de cobro sin turno, apertura, entrada manual, venta, reembolso, efectivo esperado, cierre exacto y limpieza de datos temporales.

### 2026-07-17 — Venta de mostrador POS de F4

- `GET /api/admin/pos/catalogo` consume el mismo catálogo contextual de la tienda con canal `COUNTER`; por ello respeta sucursal, modalidad, pausa, oferta local, stock, variantes, modificadores, alérgenos y extras permitidos.
- `GET /api/admin/pos/clientes` permite identificar una cuenta por nombre, correo o teléfono. Omitirla crea una venta anónima sin inventar perfiles ni datos personales.
- `POST /api/admin/pos/ventas` valida todas las líneas y calcula descuento, impuestos, propina y total con las funciones compartidas del checkout web. La personalización se conserva como instantánea del pedido.
- La transacción POS descuenta stock local/global, crea folio, seguimiento seguro, pago, intento, eventos, auditoría y pedido `COUNTER`. En efectivo también bloquea la versión del turno y crea `CASH_SALE`; cualquier fallo revierte todo.
- La clave idempotente está ligada al operador y al contenido completo. Un reintento idéntico devuelve el mismo pedido y cambiar productos, cliente, modalidad o pago con la misma clave devuelve conflicto.
- La pestaña Apple Glass incorpora catálogo buscable, carrito, selector de cliente, recoger/comer aquí, referencia de mesa, personalización por grupos, extras, instrucciones y envío directo al tablero de cocina.
- El smoke prueba una venta POS identificada y en efectivo dentro del mismo turno usado por una venta web, confirma el replay idempotente y concilia ambas ventas más el reembolso en el arqueo final.

### 2026-07-17 — Capacidad y pausas operativas de F4

- La migración `20260717080000_add_operational_pauses` agrega capacidad a cada estación y pausas auditables con alcance `BRANCH`, `FULFILLMENT` o `STATION`, responsable, motivo, vigencia y finalización manual.
- El catálogo web y POS consultan las pausas activas dentro de `resolveCatalogContext`; una pausa global o de modalidad bloquea nuevas operaciones con el motivo configurado, sin alterar pedidos ya creados.
- Al iniciar una línea, la transacción toma `FOR UPDATE` sobre la estación, revalida pausas y cuenta tareas en preparación. Esto serializa inicios concurrentes y evita superar la capacidad configurada.
- Resolver una incidencia deja la tarea nuevamente en cola para que la reanudación respete la pausa y el cupo vigentes, en vez de saltarse el control operativo.
- El panel Apple Glass de cocina muestra ocupación/capacidad por estación, permite editar el límite, crear pausas temporales o indefinidas y reanudar cada alcance sin usar diálogos nativos.
- El smoke valida bloqueo de catálogo por modalidad, reanudación, edición de capacidad, bloqueo de tarea por estación y arranque correcto tras reanudar. Las pausas temporales se limpian al finalizar la prueba.
- Con este incremento quedan implementados los entregables directos de F4 para CU-22 a CU-26, CU-43 y la parte operativa de CU-44; los controles de horario/capacidad por franja ya provienen de F2/F3.

### 2026-07-17 — Ingredientes, recetas, lotes y compras de F5

- La migración `20260717090000_add_ingredients_recipes_inventory` incorpora unidades dimensionales, ingredientes, recetas versionadas, componentes, lotes y movimientos de inventario. El seed carga únicamente insumos genéricos de cafetería y existencias iniciales; no inventa proveedores ni ubicaciones comerciales.
- Cada producto activo tiene una receta base revisable. La oferta pública calcula una capacidad máxima por la receta activa y los lotes disponibles, excluyendo lotes vencidos o no activos.
- Checkout web y POS agregan necesidades por producto y extra, asignan lotes FEFO bajo bloqueo `FOR UPDATE` y crean movimientos `RESERVATION`. La cancelación crea `RELEASE`; la entrega crea `CONSUMPTION` y descuenta existencia/reserva de manera atómica.
- Las APIs administrativas permiten crear ingredientes, versionar recetas, recibir lotes, registrar merma/ajuste/conteo y consultar el kardex con actor, referencia e idempotencia.
- La migración `20260717113000_add_procurement` incorpora proveedores, relaciones proveedor–ingrediente, órdenes, líneas y recepciones parciales. No se precarga ningún proveedor ficticio para conservar la posibilidad de adaptar o vender el proyecto.
- Una recepción de compra valida el saldo pendiente, crea o incrementa el lote, actualiza la cantidad recibida, deriva `PARTIALLY_RECEIVED`/`RECEIVED` y asienta `PURCHASE_RECEIPT`. Repetir la misma clave no duplica existencias.
- El panel Apple Glass añade `Insumos y recetas` y `Compras`, con indicadores, alertas de reorden/caducidad, formularios operativos, editor multicomponente, órdenes recientes y recepción por línea.
- El smoke MySQL valida ingrediente, lote, merma, kardex, receta, reserva/liberación/consumo por pedido, proveedor, orden, recepción parcial, replay idempotente y recepción completa; todos los datos temporales se revierten al finalizar.
- Validación del incremento: 15 migraciones aplicadas, 18 pruebas unitarias, 45/45 casos trazables y smoke MySQL completo aprobado.

F5 permanece en progreso para transferencias entre sucursales, aprobación/cancelación formal de órdenes, discrepancias contra documento y adjuntos controlados. El núcleo de CU-30, CU-34 y CU-35 ya opera sobre MySQL.

### 2026-07-17 — Fundamento transaccional de promociones y fidelización F6

- La migración `20260717140000_add_promotions_loyalty` agrega promociones, alcance por producto/categoría, redenciones por pedido, cuentas de fidelidad y movimientos inmutables de puntos con idempotencia y reversas enlazadas.
- El motor compartido evalúa vigencia, subtotal mínimo, canal, modalidad, cupón, límites globales/por usuario, prioridad, política exclusiva/apilable y tope de descuento para porcentaje, monto fijo o envío gratis.
- El saldo de fidelidad separa puntos disponibles, reservados y acumulados históricos; las funciones de dominio impiden saldos negativos y calculan acumulación sobre importes elegibles.
- Validación del fundamento: 16 migraciones aplicadas, 19 pruebas unitarias, trazabilidad 45/45 y smoke MySQL de regresión aprobado.

### 2026-07-17 — Promociones y fidelización conectadas a ventas F6

- La migración `20260717143000_add_loyalty_settings` agrega parámetros editables para habilitación, puntos por moneda, valor monetario del punto, canje mínimo y porcentaje máximo del pedido.
- Las APIs administrativas permiten crear/editar promociones, definir productos/categorías, vigencia, cupón, límites, prioridad y combinación, además de simular el resultado antes de publicar.
- Checkout y POS calculan promociones con el mismo motor, guardan cada redención en el pedido y respetan límites globales/por usuario. La cancelación cambia la redención a `REVERSED`.
- El canje toma bloqueo sobre la cuenta, mueve disponible a reservado y descuenta su valor del pago. Cancelar crea `RELEASE`; entregar crea `REDEEM` y `EARN` idempotentes.
- El cliente puede consultar saldo y movimientos; administración puede realizar ajustes idempotentes con motivo y auditoría independiente.
- El smoke valida cupón, simulación, ajuste idempotente, reserva de 20 puntos, devolución por cancelación, reversión promocional y acumulación al entregar, además de toda la regresión de inventario/caja/producción.
- Validación actual: 17 migraciones, 19 pruebas unitarias, 45/45 casos trazables y smoke MySQL completo aprobado.

### 2026-07-17 — Cierre funcional de F6

- La migración `20260717160000_add_loyalty_expiration` agrega vencimiento configurable, fecha de caducidad por lote acumulado y unicidad de cada movimiento `EXPIRE` respecto de su origen.
- El consumo de puntos se reconstruye FIFO desde el libro inmutable. El procesador vence únicamente el remanente real de cada lote y pospone cuentas con puntos reservados para no afectar compras en curso.
- Administración puede configurar acumulación, valor, canje y vigencia, además de ejecutar el procesador desde la interfaz Apple Glass. El cliente ve fechas de vencimiento en sus movimientos.
- `POST /api/pedidos/:id/repetir` reconstruye un carrito vacío usando la sucursal, modalidad, precios, variantes, modificadores, extras, recetas y existencias vigentes. Las sustituciones u omisiones se devuelven como advertencias.
- La migración `20260717170000_add_verified_review_moderation` exige una compra entregada, conserva el pedido que verifica la opinión y limita a una reseña editable por cliente/producto.
- Moderación ya no destruye reseñas: permite ocultar/restaurar con motivo, actor, fecha y auditoría; el catálogo público sólo expone las publicadas.
- Validación de cierre: 19 migraciones aplicadas, 19 pruebas unitarias, trazabilidad 45/45 y smoke MySQL completo aprobado, incluyendo repetición, vencimiento, compra verificada y moderación.

F6 queda completada. El siguiente incremento activo es F7: cobertura de entrega, asignación de repartidor, soporte tipado y notificaciones reintentables.

### 2026-07-17 — Entrega y soporte F7

- La migración `20260717180000_add_delivery_operations` incorpora perfiles de repartidor, asignación versionada, estados de última milla y eventos inmutables.
- La cobertura usa radio y coordenadas reales cuando existen. Si faltan, devuelve `REVIEW_REQUIRED` sin inventar zonas; una distancia fuera del radio bloquea el checkout.
- El repartidor dispone de un acceso de backoffice limitado a sus entregas. Sólo ve destinatario, teléfono, domicilio e instrucciones mientras la asignación está activa; el acceso expira al entregar, fallar o cancelar.
- El flujo `ASSIGNED → PICKED_UP → IN_TRANSIT → DELIVERED` sincroniza pedido, inventario y fidelidad. El smoke recorre cocina, listo y entrega completa.
- La migración `20260717190000_add_support_tickets` agrega tickets por tipo, prioridad, SLA, pedido/sucursal, responsable, mensajes públicos y notas internas.
- Cliente y administración cuentan con pantallas Apple Glass. Las notas internas no salen por la API del cliente y cada actualización relevante queda auditada.
- Validación actual: 21 migraciones aplicadas, 21 pruebas unitarias, trazabilidad 45/45 y smoke MySQL completo aprobado.

F7.1 y F7.2 quedan completadas. F7.3 continúa con preferencias, plantillas y cola reintentable de notificaciones.

### 2026-07-17 — Notificaciones y cierre de interfaz F7

- La migración `20260717200000_add_notification_queue` incorpora preferencias por cliente, plantillas versionadas y entregas independientes por canal con estado, intentos, próxima ejecución, error e idempotencia.
- Crear un pedido, cambiar su estado, avanzar una entrega o publicar una respuesta de soporte encola avisos dentro de la misma transacción de negocio. Procesarlos ocurre después: un fallo de correo nunca revierte la compra ni el ticket.
- El cliente dispone de una pestaña Apple Glass para activar o desactivar centro interno, correo, pedidos, entregas, soporte y marketing, consultar hasta 100 avisos y marcarlos como leídos.
- Administración puede activar, editar y versionar plantillas, inspeccionar el estado de la cola y procesar reintentos manualmente. Todos los cambios de plantilla y ejecuciones quedan auditados.
- El correo opera en modo `log` durante desarrollo. La migración `20260717234500_add_notification_provider_reference` y el transporte SMTP neutral permiten usar en producción cualquier servicio compatible, conservar su identificador de mensaje y recuperar trabajos abandonados en `PROCESSING`; no se registran destinatario ni contenido en los logs.
- La regresión quedó en 22 pruebas unitarias, 45 casos trazables y un smoke MySQL completo que verifica pedido, aviso interno, respuesta de soporte, lectura, preferencia de exclusión y consola administrativa.

F7 queda completada en backend e interfaces. El siguiente frente activo es cerrar las piezas avanzadas de F5 y después continuar con F8: conciliación, privacidad, resiliencia y operación productiva.

### 2026-07-17 — Cierre avanzado de abastecimiento F5

- La migración `20260717210000_add_procurement_controls_and_transfers` separa creación y aprobación de órdenes mediante `purchases.manage` y `purchases.approve`. Una orden nace `DRAFT`; sólo después de aprobarse se emite y puede recibirse.
- Las recepciones conservan costo unitario real, diferencia contra el costo esperado, factura o remisión y una URL documental exclusivamente HTTPS. La variación total queda en auditoría y el costo real se propaga al lote y kardex.
- Las transferencias descuentan lotes disponibles del origen al despachar, permanecen `IN_TRANSIT` y crean lotes/movimientos `TRANSFER_IN` al confirmar recepción. Salida y entrada tienen claves idempotentes separadas y bloqueos transaccionales.
- La pantalla Apple Glass de insumos permite despachar y recibir transferencias. Con la única sucursal actual explica que se requiere otra ubicación real y mantiene el botón inactivo, sin sembrar sucursales ficticias.
- La pantalla de compras muestra borradores, aprobación auditada, costo recibido y referencia documental. La prueba integral confirmó además que un borrador no puede recibirse.
- Validación: 23 migraciones aplicadas, 22 pruebas unitarias, trazabilidad 45/45 y smoke MySQL completo aprobado.

F5 queda completada para el alcance general definido. El frente activo pasa a F8.

### 2026-07-17 — Analítica, privacidad y resiliencia F8

- `src/analytics/report.js` calcula venta bruta/neta, reembolsos, descuentos, impuestos, propinas, ticket promedio, puntualidad y cortes por día, canal y modalidad desde pagos y eventos persistidos, no desde cifras reconstruidas en el navegador.
- `/api/admin/reportes/resumen` concilia pagos en efectivo contra `CASH_SALE`/`CASH_REFUND`, y agrega excepciones de SLA, inventario, compras y variación de costo. El panel Apple Glass admite periodo, sucursal, canal y modalidad.
- La exportación CSV requiere `reports.export` y crea `REPORT_EXPORTED` en auditoría. `reports.read` y `reports.export` permanecen separados para asignar acceso mínimo.
- El cliente puede exportar sus datos en JSON. La eliminación exige confirmación y contraseña local, bloquea si existen pedidos activos y anonimiza contacto, direcciones, avisos, reseñas, sugerencias, soporte e instantáneas de entrega; conserva registros financieros desidentificados.
- `/api/admin/operacion/salud` expone latencia MySQL, migraciones, solicitudes, 5xx, memoria, colas y excepciones sin PII. Los logs HTTP estructurados normalizan IDs y preservan `correlationId`.
- Las operaciones mutables rechazan origen cruzado, acceso cliente/admin y recuperación tienen límites independientes, y `CARD_TEST` queda bloqueado automáticamente con `NODE_ENV=production`.
- `scripts/backup-mysql.ps1` creó un respaldo local de 252220 bytes con SHA-256 `BF66D90C33F7A0851EF2CFE5A8ECD7CF90491C180D5005960BF6B76105F5A3F6`. `scripts/test-backup-restore.ps1` lo restauró, validó tablas críticas y eliminó la base temporal; el manifiesto registra `restoreTested: true`.
- Validación actual: 23 migraciones vigentes, 23 pruebas unitarias, 45/45 casos trazables, smoke MySQL completo y ensayo de restauración real aprobados.

### 2026-07-17 — MFA, accesibilidad, carga y configuración operativa validada

- La migración `20260717220000_add_admin_totp_mfa` guarda únicamente el secreto TOTP cifrado con AES-256-GCM y la fecha de activación. Producción exige MFA; desarrollo puede activarlo con `MFA_REQUIRED=true`.
- La migración `20260717233000_add_mfa_recovery_codes` agrega ocho códigos de recuperación de alta entropía. Se muestran una sola vez, MySQL conserva únicamente hashes ligados al secreto del servidor y cada consumo se bloquea y elimina transaccionalmente para impedir reutilización concurrente.
- El acceso administrativo diferencia enrolamiento pendiente, desafío de segundo factor y sesión plenamente autorizada. Una sesión parcial no puede consumir las APIs del panel.
- `admin-mfa.html` conserva el estilo Apple Glass y permite registrar el secreto en una aplicación autenticadora y confirmar el primer código antes de elevar la sesión.
- El test aislado `test:mfa` comprueba enrolamiento obligatorio, almacenamiento de ocho hashes, acceso con recuperación, consumo a siete y rechazo del mismo código al reutilizarlo; el smoke verifica además el reto TOTP de una cuenta ya configurada.
- La puerta estática de accesibilidad revisa cinco páginas, landmarks principales, nombres de botones, etiquetas, `aria-live`, textos alternativos, IDs únicos y foco visible; todos los hallazgos iniciales de botones de cierre quedaron corregidos.
- La carga local más reciente ejecutó 240 solicitudes de lectura con concurrencia 20, cero fallos, p50 de 146.74 ms, p95 de 525.15 ms y máximo de 633.41 ms. Estas cifras son una línea base local y deben repetirse en la infraestructura de publicación.
- La semilla MySQL materializa la sucursal `plaza` / `Moka-Lab`, Plaza Américas, Mérida, Yucatán, C.P. `12345`, teléfono `999111222`, zona `America/Mexico_City`, horario `00:00–22:00` entre semana y `00:00–20:00` el fin de semana.
- CU-33 queda cerrado con `users.manage` reservado a `ADMIN`, una pestaña Apple Glass para personal, alta/edición/archivado, roles operativos, protección de la propia sesión y del último administrador activo, cambio de contraseña y restablecimiento MFA auditado. Caja, cocina, inventario, compras y reparto pueden abrir el backoffice, pero el servidor y el menú exponen únicamente los módulos autorizados por sus capacidades; la configuración comercial exige `settings.manage`.
- Recoger y comer aquí prometen 35 minutos. Delivery queda habilitado con 45 minutos, radio editable de 8 km, mínimo de $150 MXN, tarifa de $35 MXN y gratuidad desde $350 MXN; sin coordenadas reales se marca `REVIEW_REQUIRED` en vez de inventar colonias o ubicaciones.
- El catálogo inicial incorpora variantes de bebidas, porciones de alimentos y una cobertura ampliada de personalización inspirada en operaciones de cafetería reales, sin copiar nombres comerciales ni atar el modelo a una sola cadena.
- Las rutas responden de forma estable bajo `/api/v1` sin romper los clientes existentes de `/api`. `scripts/generate-openapi.js` genera y verifica `docs/openapi.json`; el smoke comprueba índice, salud y documento versionados.
- Las banderas se mantienen en su entidad canónica para no crear dos fuentes de verdad: cada canal/modalidad de sucursal tiene `enabled`, pedidos programados y fidelización usan `CommerceSettings`, las plantillas de notificación tienen `active`, y tarjeta de prueba se controla por ambiente. Las pantallas de sucursal, configuración y mensajería ya permiten operarlas sobre MySQL.
- El respaldo final quedó en `mokka-lab-20260717-004137.sql`, con 26 migraciones y SHA-256 `B66ADDED6C5D80BC2F9529326BA23B7CD75F655D90120484B4DB705F8A3CB982`; se restauró correctamente en una base temporal aislada y se eliminó después de verificar tablas críticas.
- Validación actual: 26 migraciones vigentes, 25 pruebas unitarias, 45/45 casos trazables, enrolamiento y recuperación MFA, accesibilidad estática, carga local, smoke MySQL y restauración completa aprobados.

F8 queda avanzada en analítica, conciliación, privacidad, observabilidad, seguridad, recuperación y QA local. El correo ya cuenta con integración SMTP neutral; para un despliegue comercial todavía deben decidirse servicios y políticas reales: proveedor de pago, credenciales SMTP, dominio/HTTPS, retención legal, almacenamiento cifrado externo y repetición de carga/accesibilidad en la infraestructura objetivo.
