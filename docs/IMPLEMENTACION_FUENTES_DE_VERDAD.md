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
