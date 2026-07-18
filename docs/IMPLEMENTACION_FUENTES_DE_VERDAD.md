# Implementacion de fuentes de verdad

## Inventario contextual

Fecha de cierre de la fase: 17 de julio de 2026.

### Decision

`BranchProductOffer.stock` es la fuente autoritativa de stock vendible para una combinacion de sucursal y canal. `Product.stock` se conserva como una proyeccion temporal de compatibilidad, calculada con el mayor stock de las ofertas activas del producto.

Se eligio el maximo y no la suma porque las ofertas representan asignaciones o disponibilidades por canal; sumarlas presentaria como inventario fisico unidades que podrian estar compartidas. Tampoco se exige que todas sean iguales, porque una cafeteria puede reservar cantidades distintas para tienda web, mostrador y entrega.

### Cambios realizados

- Catalogo, carrito, checkout y POS exigen una oferta contextual activa; la ausencia de oferta significa no disponible.
- Checkout y POS descuentan una sola vez la oferta correspondiente. El campo global ya no limita ni duplica el descuento.
- Cancelaciones y rechazos restauran la oferta de la sucursal/canal y vuelven a calcular la proyeccion.
- El administrador puede seleccionar sucursal y canal y modificar el stock exacto de esa oferta.
- La edicion general del producto ya no sobrescribe por accidente el stock de todos los canales.
- Los destacados automaticos solo consideran productos con alguna oferta activa y existencias.
- La migracion `20260718020000_consolidate_branch_offer_stock` recalcula la proyeccion sin eliminar datos.

### Compatibilidad y retiro futuro

`Product.stock` no se elimina todavia porque hay lectores historicos, semillas y formularios que aun lo conocen. Podra retirarse cuando la matriz de consumidores confirme que ninguna interfaz o integracion externa lo usa. Antes de eliminarlo se requerira otra migracion, una version de API y pruebas de reemplazo.

### Evidencia

- 29 pruebas unitarias aprobadas.
- Smoke test MySQL/API aprobado, incluyendo una venta cuando la proyeccion global fue forzada a cero para demostrar que no bloquea el stock contextual.
- Accesibilidad estatica aprobada en 6 paginas.
- 124 rutas documentadas y verificadas en OpenAPI.
- 28 migraciones aplicadas correctamente en MySQL.

## Categorías relacionales

Fecha de cierre de la fase: 17 de julio de 2026.

### Decisión

`Product.categoryId` y su relación `categoryEntity` son la fuente autoritativa. `Product.category` permanece como proyección textual de compatibilidad para exportaciones y clientes anteriores, pero ya no decide filtros, disponibilidad ni pertenencia a una categoría.

La relación es obligatoria y usa borrado restringido. Esto impide dejar productos huérfanos al eliminar una categoría. Desactivar una categoría o su regla de sucursal oculta correctamente sus productos en ese contexto sin destruir el historial.

### Cambios realizados

- Catálogo, detalle, complementos, carrito y repetición de pedidos leen la relación canónica.
- El catálogo exige categoría activa y regla activa para la sucursal seleccionada.
- Renombrar una categoría actualiza la proyección textual dentro de la misma transacción.
- Crear una sucursal genera reglas para todas las categorías activas y ofertas explícitas con stock cero para cada producto/canal habilitado.
- La migración `20260718030000_consolidate_product_category` rescata huérfanos en `otros`, sincroniza proyecciones e impone la llave foránea obligatoria.

### Evidencia

- 30 pruebas unitarias aprobadas.
- Smoke test MySQL/API aprobado, incluida la sincronización al renombrar y la inicialización de una sucursal.
- Auditoría de datos: 0 productos sin categoría y 0 divergencias de proyección.
- 29 migraciones aplicadas correctamente en MySQL.
