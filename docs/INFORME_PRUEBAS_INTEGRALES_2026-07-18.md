# Informe de pruebas integrales de MokaLab

Fecha de ejecución: 18 de julio de 2026  
Entorno: Windows, Node.js, MySQL 8.4 en Docker, aplicación local en `http://localhost:3000`  
Alcance: interfaz de cliente, administración, API, base de datos, seguridad, continuidad y evidencia de casos de uso.

## Resultado ejecutivo

La regresión automatizada terminó correctamente. No quedaron datos temporales de prueba y la aplicación continuó saludable al finalizar.

- 45 de 45 casos históricos trazados como implementados.
- 2000 de 2000 identificadores del catálogo maestro cubiertos, sin huecos ni duplicados.
- 42 de 42 pruebas unitarias aprobadas.
- 136 rutas versionadas presentes en OpenAPI.
- 6 páginas aprobadas por la auditoría estática de accesibilidad.
- 6 superficies y 16 accesos administrativos aprobados por los contratos de interfaz.
- 6 páginas, redirecciones administrativas y 12 recursos locales verificados.
- 240 solicitudes de carga, concurrencia 20, cero fallos, p95 de 495.18 ms.
- 0 vulnerabilidades reportadas por `npm audit`.
- 34 migraciones Prisma aplicadas; el esquema está actualizado.
- Respaldo MySQL creado y restaurado en una base aislada; la prueba de recuperación terminó correctamente.
- 0 usuarios, pedidos, productos, categorías, grupos, ingredientes, proveedores o promociones temporales de las pruebas.

## Plan aplicado

1. Verificar repositorio, proceso Node, MySQL, Docker, migraciones y configuración segura.
2. Comprobar sintaxis, trazabilidad, contratos de interfaz, accesibilidad, recursos y OpenAPI.
3. Ejecutar pruebas unitarias de dominio, seguridad, pagos, caja, inventario, promociones, sonidos y flujos operativos.
4. Ejecutar una prueba transaccional completa de cliente y administración contra MySQL.
5. Comprobar MFA, permisos por rol, protección entre sitios y rutas administrativas protegidas.
6. Medir carga concurrente y revisar dependencias vulnerables.
7. Crear un respaldo real, restaurarlo en una base temporal y verificar su integridad.
8. Auditar los datos después de las pruebas para detectar residuos o desviaciones.
9. Repetir la regresión después de corregir cualquier hallazgo.

## Cobertura del área de usuario

| Capacidad | Evidencia | Resultado |
| --- | --- | --- |
| Sesión de invitado y cliente | Sesiones API y smoke MySQL | Aprobado |
| Protección de solicitudes entre sitios | Origen y `Sec-Fetch-Site` no autorizados reciben 403 | Aprobado |
| Catálogo, categorías y oferta por sucursal | Catálogo público y existencias contextuales | Aprobado |
| Variantes, modificadores y extras | Configuración autoritativa del producto | Aprobado |
| Favoritos, likes y destacados | Activación, reversión y contador real | Aprobado |
| Carrito y checkout | Cálculos de subtotal, impuesto, envío, propina, descuentos y puntos | Aprobado |
| Pedido programado y modalidades | Reglas de horario, anticipación, intervalos, pickup, consumo local y entrega | Aprobado |
| Pago en efectivo | Creación, aceptación, producción, cobro y entrega | Aprobado |
| Mercado Pago | Configuración, preferencia, confirmación y adaptador probados; no se hizo un cargo real | Aprobado técnicamente; proveedor real no cobrado |
| Repetir pedido | Compra y repetición con inventario suficiente; agotados rechazados | Aprobado |
| Seguimiento | Token opaco, consulta y estados de entrega | Aprobado |
| Reseñas | Creación tras compra, publicación y moderación | Aprobado |
| Sonidos de compra | Patrones, silencio persistente y operación sin Web Audio | Aprobado |
| Perfil, direcciones y privacidad | Validaciones, preferencias y exportación/borrado controlado | Aprobado por API |

## Cobertura del área administrativa

| Capacidad | Evidencia | Resultado |
| --- | --- | --- |
| Acceso administrativo | Redirección sin sesión, inicio de sesión y sesión administrativa | Aprobado |
| MFA y recuperación | Enrolamiento TOTP, desafío y código de recuperación de un solo uso | Aprobado |
| Roles y permisos | ADMIN, CASHIER, KITCHEN y COURIER; denegación de capacidades no concedidas | Aprobado |
| Personal | Alta, edición, desactivación y restablecimiento de MFA | Aprobado |
| Sucursales y operación | Horarios, canales, pausas, estaciones y capacidad | Aprobado |
| Categorías, productos y configurador | CRUD temporal con limpieza, variantes y grupos | Aprobado |
| Existencias e inventario | Stock por sucursal, lotes, FEFO, kardex, recetas y movimientos idempotentes | Aprobado |
| Compras y proveedores | Orden, aprobación, recepción parcial/completa e idempotencia | Aprobado |
| Transferencias | Despacho, recepción y kardex entre sucursales | Aprobado |
| Pedidos y cocina | Aceptación, tareas, incidencias, preparación y control de versión | Aprobado |
| Caja y POS | Apertura, movimientos, venta, cobro en efectivo, reembolso y arqueo | Aprobado |
| Entrega | Repartidor, asignación y estados hasta `DELIVERED` | Aprobado |
| Promociones y fidelidad | Simulación, puntos, ajuste idempotente y vencimientos | Aprobado |
| Soporte y notificaciones | Tickets, notas internas, respuesta, cola, reintentos y preferencias | Aprobado |
| Inocuidad y cumplimiento | Alérgenos, bitácoras, controles y retiro de lote | Aprobado funcionalmente |
| Reportes y auditoría | Resumen, CSV, conciliación y eventos con actor/correlación | Aprobado |

## Seguridad y continuidad

- Las contraseñas y tokens no se imprimieron en la evidencia.
- Las cabeceras CSP, `nosniff`, protección de marcos, política de referentes y aislamiento de origen están configuradas y probadas.
- Los endpoints administrativos rechazan sesiones sin permisos.
- MFA administrativo está probado con secretos cifrados y recuperación de un solo uso.
- La prueba de integridad confirmó cero pagos `CARD_TEST` persistidos.
- `npm audit --audit-level=high` reportó cero vulnerabilidades el 18 de julio de 2026.
- El respaldo `mokka-lab-20260718-020000.sql` tuvo SHA-256 `B44B2EA14D35B794D529B2ADB2FADE2E54E20E84CF1BDE71D6FA92A2F2E1B0DB` y fue restaurado correctamente en una base aislada. El respaldo temporal está fuera del repositorio.

## Hallazgo corregido durante la prueba

La primera ejecución del smoke seleccionaba un producto con una sola unidad y después intentaba repetir el pedido. El sistema rechazó correctamente la repetición por inventario agotado, pero la prueba lo interpretaba como fallo.

Se corrigió la precondición para elegir un producto con al menos dos unidades. La decisión conserva la regla real de negocio —no vender productos agotados— y hace determinista la prueba de repetición. Después del cambio, la regresión completa aprobó.

También se amplió la auditoría de datos para detectar residuos de usuarios, pedidos, productos, categorías, grupos, ingredientes, proveedores y promociones creados por automatización. Todos terminaron en cero.

## Límites y pendientes que no deben confundirse con fallos

1. La inspección visual manual con mouse y teclado no pudo ejecutarse porque el controlador de escritorio del entorno falló antes de iniciar. Los contratos estáticos, accesibilidad, recursos, redirecciones y flujos API sí fueron probados. Sigue pendiente una pasada humana en escritorio y móvil para juzgar recortes, superposiciones y sensación visual.
2. No se realizó un cargo monetario real ni un reembolso real en Mercado Pago. La integración y sus adaptadores están cubiertos; la certificación del proveedor requiere credenciales de prueba válidas y una operación sandbox controlada.
3. Google Login requiere interacción con el proveedor y una cuenta autorizada. No se automatizó una cuenta personal ni se almacenaron sus credenciales.
4. Los 21 controles de cumplimiento continúan abiertos porque representan trabajo operativo/legal que debe documentar una cafetería real; cerrarlos automáticamente fabricaría evidencia.
5. Los 33 productos no tienen perfiles nutricionales verificados. Es correcto mantenerlos sin publicar hasta contar con fichas técnicas y fuentes reales.
6. La prueba de correo usa transporte controlado/log cuando no hay SMTP real. La entrega en un buzón externo debe certificarse al configurar el proveedor final.

## Comandos reproducibles

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:a11y
npm.cmd run test:ui
npm.cmd run test:frontend
npm.cmd run test:api-docs
npm.cmd run test:smoke
npm.cmd run test:mfa
npm.cmd run test:load
npm.cmd run security:audit
npm.cmd run audit:data
npx.cmd prisma migrate status
```

Para repetir la recuperación de respaldo sin tocar la base principal:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-cycle.ps1 -OutputDirectory C:\tmp\MokaLab-nightly-restore-test -KeepPlaintext
```

## Estado al cierre

- `GET /api/salud`: `estado=ok`, `baseDeDatos=mysql`.
- `GET /api/salud/vivo`: `proceso=activo`.
- Esquema Prisma: actualizado.
- Datos temporales automatizados: cero.
- Servidor local: disponible en `http://localhost:3000`.

