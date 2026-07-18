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

## Complementos vendibles y modificadores

Fecha de cierre de la fase: 17 de julio de 2026.

### Decisión

Los modificadores de receta (`ModifierGroup`) y los complementos vendibles no son el mismo concepto. Un modificador como "sin cebolla" o "leche de avena" altera la preparación; un complemento como "papas extra" es otro producto con precio, receta, existencias y trazabilidad propios. Convertir ambos en opciones simples habría perdido control de inventario e historial.

La nueva fuente autoritativa para complementos vendibles es `ProductAddonGroup` + `AddonGroup` + `AddonGroupItem`. Permite agrupar, ordenar y establecer mínimos/máximos mientras cada opción sigue apuntando a un producto real. `ProductAllowedExtra` se conserva temporalmente como proyección plana para clientes anteriores.

### Cambios realizados

- Los 30 vínculos históricos de 15 productos se migraron a 15 grupos autoritativos sin descartar ninguno.
- Catálogo y endpoint de complementos publican `gruposExtras`; `extras` y `extrasPermitidos` continúan como compatibilidad.
- Carrito y POS validan pertenencia y límites contra los grupos autoritativos.
- Repetir pedido consulta primero los grupos y conserva el retiro seguro de opciones descontinuadas.
- Crear/editar/sembrar productos sincroniza atómicamente la proyección plana y el grupo autoritativo.
- La migración `20260718040000_add_authoritative_addon_groups` es aditiva y reversible a nivel de lectura: no elimina la tabla histórica.

### Evidencia

- 31 pruebas unitarias aprobadas, incluida validación de mínimo, máximo y opciones no autorizadas.
- Smoke test MySQL/API aprobado, incluida publicación agrupada y rechazo de un extra fuera del grupo.
- Auditoría de datos: 15 productos agrupados, 15 enlaces de grupo y 0 divergencias contra los 30 vínculos compatibles.
- 30 migraciones aplicadas correctamente en MySQL.

## Likes, popularidad y destacados

Fecha de cierre de la fase: 17 de julio de 2026.

### Decisión

`ProductLike` es la única fuente de likes visibles y cada registro exige un usuario, por lo que una persona sólo puede dar un like por producto. Los cinco conteos importados del JSON no tenían identidad verificable; convertirlos en `ProductLike` habría inventado usuarios y atribuciones. Se conservaron de forma honesta como `popularityBaseline`, una base histórica separada que puede influir en el ranking pero nunca se presenta como likes actuales.

`featuredAutomatic` continúa como caché controlada porque permite ordenar el catálogo sin agregar conteos en cada lectura. Ahora cada recálculo escribe `featuredAutomaticCalculatedAt`, usa un desempate estable y ninguna ruta distinta al recalculador lo activa.

### Cambios realizados

- La migración `20260718050000_consolidate_product_popularity` copia los valores históricos a `popularityBaseline` y elimina `legacyLikeCount`.
- El contador público y la respuesta del botón like incluyen exclusivamente relaciones `ProductLike`.
- El ranking suma likes reales y base histórica; ante empate prioriza más likes reales y después el identificador menor para que sea determinista.
- Cada recálculo marca todos los productos con la misma fecha y actualiza los cinco primeros disponibles.
- El sembrado conserva la base histórica sin tocar los likes relacionales de usuarios.

### Evidencia

- 32 pruebas unitarias aprobadas, incluido el desempate entre dos productos con la misma puntuación.
- Smoke test MySQL/API aprobado, incluida la suma/resta exacta de un like real.
- Auditoría de datos: 1 like real, base histórica total 5 y 0 destacados sin fecha de cálculo.
- 31 migraciones aplicadas correctamente en MySQL.

## Seguridad de aplicación

Fecha de cierre de la fase: 17 de julio de 2026.

### Decisiones

- Los límites de autenticación deben sobrevivir reinicios y funcionar entre varias instancias. Por eso `SecurityRateLimit` en MySQL sustituye el mapa en memoria. La clave almacena una huella HMAC de alcance, IP e identidad; no conserva correo ni IP en claro.
- Una carga de imagen no es confiable por declarar `image/png`. Se valida la firma binaria, se asigna una extensión derivada del MIME aceptado y se elimina inmediatamente cualquier archivo que no coincida.
- La CSP bloquea scripts inline y atributos `on*`. Para hacerla aplicable se externalizaron login y MFA y se sustituyeron 29 acciones inline por listeners/delegación. Los estilos inline se mantienen temporalmente mediante `style-src 'unsafe-inline'` porque forman parte del diseño actual; los scripts no reciben esa excepción.
- HSTS sólo se emite en producción y `APP_BASE_URL` debe ser HTTPS. `TRUST_PROXY_HOPS` evita confiar ciegamente en encabezados reenviados y debe coincidir con la topología real.

### Cambios realizados

- CSP, `nosniff`, protección de marcos, política de referente/permisos, COOP/CORP y HSTS de producción.
- Cookies `HttpOnly`, `SameSite=Lax`, `Secure` en producción y soporte explícito de proxy confiable.
- Rate limit persistente con cabeceras estándar de límite, remanente, reinicio y reintento.
- Validación de firmas JPEG, PNG, WebP y AVIF antes de aceptar imágenes de productos.
- Scripts administrativos de login/MFA publicados con `no-store`.
- La migración `20260718060000_add_persistent_security_rate_limits` crea la estructura compartida.

### Evidencia

- 33 pruebas unitarias aprobadas.
- Smoke test MySQL/API aprobado: CSP presente, intento 13 bloqueado, archivo PNG falsificado rechazado y flujo completo sin regresiones.
- Accesibilidad estática aprobada en 6 páginas.
- Prueba real de navegador aprobada en tienda y administrador: ordenar, abrir/cerrar personalización, buzón, login, edición y moderación sin errores de consola ni violaciones CSP.
- Inspección visual confirma que el estilo oscuro Apple Glass y la transparencia del panel se conservaron.
- 32 migraciones aplicadas correctamente en MySQL.

## Cumplimiento, inocuidad, retiro y alérgenos

Fecha de cierre de la fase: 17 de julio de 2026.

### Decisión

MokaLab debe soportar la ejecución y evidencia de controles reales sin declarar que una inspección física ocurrió. `ComplianceControl` es la fuente autoritativa del plan vivo; `FoodSafetyLog` registra una ejecución; `ProductRecall` y `ProductRecallLot` gobiernan cuarentena y disposición; los campos alimentarios de `Order` gobiernan el protocolo específico del pedido.

Una alergia no se guarda sólo como nota libre. Se diferencia de intolerancia y preferencia, exige detalle y reconocimiento de contacto cruzado, y avanza por `DECLARED`, `ACCEPTED`, `PREPARED` y `SEALED`. Un incidente abre un control crítico y queda en auditoría.

### Evidencia

- 21 controles base distribuidos entre inocuidad, accesibilidad, ciberseguridad, continuidad y regulación.
- Smoke MySQL/API aprobado para control fallido, acción correctiva, cuarentena, conciliación, cierre y restauración de lote.
- Smoke aprobado para el protocolo completo de alergia.
- Las migraciones `20260718070000_add_compliance_food_safety_recall` y `20260718083000_add_dietary_and_nutrition` son aditivas y no descartan históricos.

## Nutrición verificable

### Decisión

`ProductNutritionProfile` es la fuente autoritativa de nutrición base por porción. `ProductVariant.nutritionDelta` y `ModifierOption.nutritionDelta` agregan únicamente diferencias explícitas. `Order.nutritionSnapshot` conserva lo calculado al confirmar el pedido.

Si falta el perfil de cualquier producto o extra, el resultado es `DATOS_INCOMPLETOS`; no se convierte la ausencia en cero ni se muestran valores ficticios. Publicar exige porción, al menos un nutriente, fuente HTTPS, fecha y actor verificador.

### Evidencia

- Prueba unitaria de normalización, cálculo por cantidad, variante y modificador, además de rechazo de valores negativos.
- Smoke crea un perfil temporal con fuente HTTPS, comprueba cafeína y lo elimina por cascada con el producto temporal.
- La interfaz pública distingue claramente entre perfil verificado y datos aún no disponibles.
- En el corte hay 33 productos activos y 0 perfiles reales; ese cero es una dependencia de contenido, no un defecto oculto.

## Corte técnico actual

- 42 pruebas unitarias aprobadas.
- Smoke MySQL/API aprobado.
- 136 rutas versionadas y verificadas en OpenAPI.
- 34 migraciones aplicadas; Prisma reporta el esquema al día.
- 6 páginas aprobadas por accesibilidad estática.
- Tienda y administración verificadas en escritorio y móvil sin desbordamiento horizontal ni errores de consola; la corrección posterior de imágenes y avatar conserva regresión automática y requiere confirmación visual con una sesión Google real.
- 240 solicitudes de carga local, concurrencia 20 y 0 fallos.
- `npm audit --audit-level=high`: 0 vulnerabilidades reportadas.
- Snapshot de integridad: 0 divergencias de categoría, stock y complementos; 0 productos sin oferta activa.
