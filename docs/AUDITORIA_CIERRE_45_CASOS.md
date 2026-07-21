# Auditoría de cierre de los 45 casos de uso

Fecha de corte: 2026-07-17. Esta matriz describe la cobertura implementada después de F0–F8 y del cierre de cumplimiento. `IMPLEMENTADO` significa que el flujo principal, sus reglas críticas y su persistencia están disponibles en MySQL. No significa que credenciales, permisos, inspecciones o proveedores externos ya estén activados en un negocio real.

| ID | Cobertura | Evidencia funcional | Verificación principal |
| --- | --- | --- | --- |
| CU-01 | IMPLEMENTADO | Inicio, destacados automáticos, categorías, buscador y estados de catálogo en `index.html` / `app.js`. | Accesibilidad estática y carga. |
| CU-02 | IMPLEMENTADO | `GET /api/sucursales` y cambio de contexto sucursal/canal/modalidad sin mezclar carritos. | Smoke de sucursal y contexto. |
| CU-03 | IMPLEMENTADO | Catálogo contextual, búsqueda, filtros y oferta efectiva por sucursal. | Smoke y carga de `/api/productos`. |
| CU-04 | IMPLEMENTADO | Detalle con variantes, modificadores, extras, alérgenos, etiquetas, instrucciones y nutrición verificada/no disponible de forma honesta. | Unitarias de nutrición, navegador y smoke conservan instantánea personalizada. |
| CU-05 | IMPLEMENTADO | Registro local/Google, consentimiento, verificación y fusión de carrito invitado. | Smoke de registro y sesión. |
| CU-06 | IMPLEMENTADO | Sesiones MySQL separadas para cliente/backoffice, RBAC y MFA TOTP con recuperación. | `npm run test:mfa` y smoke. |
| CU-07 | IMPLEMENTADO | Solicitud y consumo de token de recuperación almacenado sólo como hash. | Pruebas unitarias y smoke. |
| CU-08 | IMPLEMENTADO | Perfil, teléfono, locale, marketing, preferencias de avisos, exportación y baja. | Smoke y pruebas de privacidad. |
| CU-09 | IMPLEMENTADO | CRUD de direcciones propias, instantánea de entrega y cobertura real/revisión manual. | Smoke de delivery. |
| CU-10 | IMPLEMENTADO | Favoritos por cuenta y disponibilidad vigente independiente del favorito. | Smoke de participación. |
| CU-11 | IMPLEMENTADO | Alta de línea con variante, grupos, extras, instrucciones y validación de stock. | Smoke de carrito. |
| CU-12 | IMPLEMENTADO | Edición/eliminación, combinación de líneas equivalentes y revalidación en checkout. | Smoke transaccional. |
| CU-13 | IMPLEMENTADO | Cupón y promoción calculados por el motor compartido según alcance, vigencia y límites. | Unitarias de promociones y smoke. |
| CU-14 | IMPLEMENTADO | Checkout invitado/registrado, inmediato/programado, propina, delivery, declaración alimentaria y clave idempotente. | Smoke end-to-end, incluido protocolo de alergia. |
| CU-15 | IMPLEMENTADO | Efectivo y Mercado Pago Checkout Pro con preferencia idempotente, retorno validado, webhook firmado, consulta autoritativa, reintento y reembolso; `CARD_TEST` permanece sólo en desarrollo. | Unitarias del adaptador y smoke financiero interno; una liquidación real exige credenciales/dominio del propietario. |
| CU-16 | IMPLEMENTADO | Pedido con folio, instantáneas, desglose, reserva, promesa, versión y eventos inmutables. | Smoke MySQL. |
| CU-17 | IMPLEMENTADO | Historial privado y seguimiento público con token opaco, expiración y rotación. | Unitarias de token y smoke. |
| CU-18 | IMPLEMENTADO | Cancelación autoservicio dentro de ventana, restauración y reversa financiera/promocional. | Smoke de cancelación. |
| CU-19 | IMPLEMENTADO | Repetición con catálogo/stock/configuración vigentes y advertencias por sustitución. | Smoke de repetición. |
| CU-20 | IMPLEMENTADO | Reseña única por compra entregada, edición y moderación reversible con motivo. | Smoke de compra verificada. |
| CU-21 | IMPLEMENTADO | Creación de ticket tipado con prioridad, SLA, pedido y conversación pública. | Smoke de soporte cliente. |
| CU-22 | IMPLEMENTADO | POS contextual con cliente opcional, personalización, idempotencia, efectivo/tarjeta de prueba y cocina. | Smoke POS. |
| CU-23 | IMPLEMENTADO | Aceptación o rechazo explícito con motivo, promesa y reversa transaccional. | Smoke de producción. |
| CU-24 | IMPLEMENTADO | Producción por estaciones y líneas con responsable, tiempos, versión y capacidad. | Unitarias y smoke de cocina. |
| CU-25 | IMPLEMENTADO | Faltante, sustitución, calidad, bloqueo, resolución y rehecho auditables. | Smoke de incidencias. |
| CU-26 | IMPLEMENTADO | Regla de todas las líneas terminadas, listo, cobro en efectivo y entrega en sucursal. | Smoke de cocina/caja. |
| CU-27 | IMPLEMENTADO | Repartidor por sucursal, asignación y flujo recogido/en ruta/entregado con acceso mínimo temporal. | Smoke de última milla. |
| CU-28 | IMPLEMENTADO | CRUD y archivado lógico de categorías con reglas por sucursal. | Smoke administrativo. |
| CU-29 | IMPLEMENTADO | CRUD de productos, variantes, ofertas y archivado sin romper históricos. | Smoke de configurador. |
| CU-30 | IMPLEMENTADO | Grupos/opciones, recetas versionadas, componentes, unidades y asignación por producto. | Smoke de receta y personalización. |
| CU-31 | IMPLEMENTADO | Precio, stock, vigencia y tiempo por sucursal/canal con disponibilidad derivada de receta. | Unitarias de oferta y smoke. |
| CU-32 | IMPLEMENTADO | CRUD de sucursales, siete horarios, canales, modalidades, promesas y archivado seguro. | Smoke fija Moka-Lab/plaza. |
| CU-33 | IMPLEMENTADO | Personal y roles con mínimo privilegio, alta/edición/archivo, último admin protegido, reset MFA auditado y backoffice filtrado por capacidad. | Smoke de acceso cajero, denegación de personal/configuración y cambio cajero→cocina. |
| CU-34 | IMPLEMENTADO | Ingredientes, lotes FEFO, reservas, consumo, merma, conteo, ajustes, kardex y transferencias. | Unitarias de inventario y smoke. |
| CU-35 | IMPLEMENTADO | Proveedores, borrador/aprobación de orden, recepción parcial, costo real, documento y transferencia. | Smoke de compras. |
| CU-36 | IMPLEMENTADO | CRUD/simulación de promociones, cupón, alcance, prioridad, combinación y límites. | Unitarias y smoke. |
| CU-37 | IMPLEMENTADO | Puntos disponibles/reservados, canje, acumulación, reversa, ajuste y vencimiento FIFO. | Unitarias y smoke. |
| CU-38 | IMPLEMENTADO | Reembolso parcial/completo idempotente, permiso separado y conciliación de efectivo. | Smoke financiero/caja. |
| CU-39 | IMPLEMENTADO | Backoffice de tickets con SLA, asignación, estado, respuesta pública y nota interna privada. | Smoke de soporte admin. |
| CU-40 | IMPLEMENTADO | KPIs, venta neta, puntualidad, excepciones, conciliación, filtros y CSV auditado. | Smoke de reportes. |
| CU-41 | IMPLEMENTADO | Preferencias, plantillas versionadas, cola idempotente, SMTP neutral, referencia de entrega y recuperación de trabajos atascados. | Unitarias de transporte y smoke de entrega/recuperación; la entrega real depende de un SMTP contratado. |
| CU-42 | IMPLEMENTADO | Auditoría inmutable filtrable con actor, entidad, correlación y metadata segura. | Smoke de auditoría. |
| CU-43 | IMPLEMENTADO | Apertura, libro, entradas/salidas, venta/reembolso, conteo, diferencia y cierre versionado. | Unitarias de arqueo y smoke. |
| CU-44 | IMPLEMENTADO | Capacidad por intervalo/estación y pausas de sucursal, modalidad o estación. | Unitarias y smoke de concurrencia. |
| CU-45 | IMPLEMENTADO | Configuración comercial/fidelidad/notificaciones, API v1/OpenAPI, salud viva/lista, métricas protegidas, secretos por entorno, almacenamiento persistente, backup cifrado y restauración. | Check, OpenAPI, carga, MFA, npm audit, restore test y navegador responsive. |

## Resultado

- 45 casos implementados de forma interna y verificable; la trazabilidad automatizada reporta 45/45 y 0 condicionados en código.
- CU-15 usa Mercado Pago; la activación de un despliegue requiere credenciales propias, dominio HTTPS y secreto de webhook, no una segunda implementación.
- El transporte SMTP ya está implementado; producción necesita credenciales de un servicio contratado.
- Dominio/HTTPS, almacenamiento externo, monitoreo, datos nutricionales, ejecución de controles físicos y política legal siguen siendo dependencias explícitas del despliegue objetivo.
