# Resultado final de la auditoría integral de MokaLab

Fecha de corte: 17 de julio de 2026, `America/Mexico_City`.

## Dictamen

MokaLab tiene terminado y probado el núcleo de software aplicable a una cafetería vendible de una o varias sucursales: tienda, identidad, carrito, pedidos, pagos, caja, cocina, reparto, inventario, compras, promociones, fidelización, soporte, reportes, cumplimiento y administración. Los 45 casos históricos están implementados internamente y conservan trazabilidad automatizada.

Esto no significa que un negocio real ya esté autorizado o listo para producción sin configuración. Dominio, HTTPS público, credenciales productivas, correo, almacenamiento externo, monitoreo externo, política legal, valores nutricionales y la ejecución física de controles dependen del propietario, proveedores o responsables acreditados. La aplicación registra esas actividades y exige evidencia; no finge haberlas realizado.

El catálogo CU-001–CU-2000 tampoco equivale a 2,000 pantallas obligatorias. Incluye capacidades de cafeterías independientes, cadenas, franquicias, fincas, tostadores, plantas, hospitales, aeropuertos, universidades y centros de distribución. Construir literalmente los casos `NO_APLICA` sería incorrecto porque introduciría actores, contratos, hardware y riesgos que MokaLab no tiene. La decisión por cada bloque consecutivo de diez casos está en [MATRIZ_DECISIONES_CU_001_2000.md](./MATRIZ_DECISIONES_CU_001_2000.md).

## Cómo se tomó cada decisión

| Decisión | Regla aplicada | Razón |
| --- | --- | --- |
| `EXISTE_VALIDADO` | Código, persistencia y una prueba proporcional al riesgo demuestran el flujo. | Se conserva y protege con regresión; rehacerlo aumentaría riesgo sin aportar capacidad. |
| `EXISTE_PARCIAL` | Existe un motor útil, pero faltan datos reales, validación dinámica, hardware o ejecución operativa. | Se amplía el motor existente y se declara la dependencia; no se duplica. |
| `FALTA_PRIORITARIO` | La capacidad es necesaria para el modelo actual y no tenía reemplazo suficiente. | Se implementó en esta fase cuando dependía del software; la parte física o externa queda explícita. |
| `FALTA_POSTERGABLE` | Es válida sólo para una expansión comercial futura. | Se posterga para no encarecer ni desviar el producto actual. |
| `NO_APLICA` | Falta el actor, canal, contrato, equipo o modelo de negocio que le da sentido. | No se implementa por inercia; se reevalúa si cambia el alcance comercial. |
| `BLOQUEADO_EXTERNO` | El código está listo, pero la evidencia final depende de un proveedor o ambiente que MokaLab no controla. | Se conserva la integración y se documenta exactamente qué debe activar el propietario. |
| `CONSOLIDAR` / `SUSTITUIR` | Dos estructuras resolvían el mismo concepto o una era sólo compatibilidad. | Primero se migran datos, se comparan resultados y se prueban consumidores; sólo después puede retirarse legado. |

No se eliminó código durante el diagnóstico. Las sustituciones de stock, categoría, complementos y popularidad fueron aditivas, con migración, proyección compatible y pruebas antes de retirar cualquier estructura.

## Evidencia actual

| Evidencia | Resultado actual | Qué demuestra | Límite de la evidencia |
| --- | --- | --- | --- |
| Prisma/MySQL | 88 modelos, 47 enumeraciones y 34 migraciones aplicadas | Persistencia relacional, estados, historial y cambios reproducibles. | No acredita inspecciones ni obligaciones legales. |
| OpenAPI | 136 rutas versionadas | La superficie HTTP coincide con el código y se puede gobernar. | No sustituye pruebas de comportamiento. |
| Trazabilidad histórica | 45 de 45 casos, 0 condicionados internamente | Cada caso histórico conserva una implementación identificable. | Las dependencias externas se reportan aparte. |
| Unitarias | 42 de 42 aprobadas | Dinero, permisos, stock, pagos, MFA, seguridad, nutrición, imágenes públicas, retroalimentación sonora y reglas de dominio. | No prueban la presentación visual ni la percepción subjetiva del audio. |
| Smoke MySQL/API | Aprobado | Flujo transaccional completo, permisos, caja, inventario, alergias, nutrición verificable, retiro y limpieza de datos temporales. | Mercado Pago/SMTP reales requieren proveedores. |
| Accesibilidad estática | 6 páginas aprobadas | Landmarks, nombres, `alt`, IDs y foco visible. | Un lector de pantalla y usuarios reales siguen siendo validación operativa. |
| Navegador real | Tienda y administración fueron aprobadas en 1280×720 y 390×844; después se corrigió la CSP de imágenes y el avatar Google con regresión automática | Apple Glass, modales, contraste, responsive y contratos DOM permanecen protegidos; la corrección de medios exige una nueva confirmación manual con sesión Google real. | No sustituye una auditoría WCAG externa con tecnologías asistivas ni la inspección visual posterior a cambios. |
| Carga local | 240 solicitudes, concurrencia 20, 0 fallos, p50 134.92 ms, p95 531.06 ms, p99 568.73 ms | Estabilidad básica del ambiente local. | No dimensiona tráfico de Internet ni varias instancias. |
| Dependencias | `npm audit --audit-level=high`: 0 vulnerabilidades | No hay vulnerabilidades conocidas reportadas por el registro al corte. | Debe repetirse en CI y con cada actualización. |
| MFA | Enrolamiento y recuperación de un solo uso aprobados | Protección administrativa operativa. | Producción necesita soporte y custodia de secretos. |
| Respaldo | Backup local, restauración aislada, ciclo cifrado/mirror/retención implementados | El dato puede respaldarse y restaurarse sin tocar la base principal. | Certificado, espejo y programación externa dependen del despliegue. |
| Observabilidad | Salud viva/lista y métricas protegidas por token | El proceso, MySQL y alertas se pueden supervisar sin exponer datos personales. | Falta contratar/conectar un recolector externo. |

## Fuentes de verdad consolidadas

| Capacidad | Fuente autoritativa | Compatibilidad conservada | Evidencia y razón |
| --- | --- | --- | --- |
| Stock vendible | `BranchProductOffer.stock` por sucursal/canal; receta/lotes determinan capacidad por ingredientes. | `Product.stock` es una proyección calculada, no una regla de venta. | 0 divergencias de proyección y smoke que fuerza la proyección global a cero sin bloquear una oferta válida. Se evita mezclar inventarios. |
| Categoría | `Product.categoryId` → `Category`. | `Product.category` proyecta el nombre para clientes anteriores. | 0 productos huérfanos y 0 divergencias. La FK evita categorías inexistentes. |
| Complementos | `ProductAddonGroup` + `AddonGroup` + `AddonGroupItem`. | `ProductAllowedExtra` proyecta IDs planos para clientes anteriores. | 15 productos, 30 vínculos compatibles y 0 divergencias; grupos agregan mínimos/máximos sin convertir extras vendibles en modificadores de receta. |
| Likes | `ProductLike`, único por usuario/producto. | `popularityBaseline` conserva popularidad histórica sin atribuirla a usuarios ficticios. | El contador público usa sólo likes reales; el ranking puede usar la base histórica de forma explícita y determinista. |
| Destacados | Recalculador único de `featuredAutomatic` con `featuredAutomaticCalculatedAt`. | No hay otra ruta autorizada para activar el caché. | 0 destacados sin fecha; el caché evita agregaciones en cada lectura sin volverse una segunda fuente libre. |

## Capacidades prioritarias auditadas en esta fase

| Familia | Estado después de implementación | Decisión y por qué |
| --- | --- | --- |
| CU-381–390 Inocuidad | `EXISTE_VALIDADO` en software + `DEPENDENCIA_OPERATIVA` | Se agregaron bitácoras de temperatura, limpieza, plagas, enfermedad, inspección y alérgenos; un fallo exige acción correctiva y abre control. La medición física sólo puede registrarla un responsable real. |
| CU-501–510 Accesibilidad ampliada | `EXISTE_PARCIAL` | HTML estático, foco, contraste y responsive están probados. Se mantienen controles de auditoría/corrección porque lector de pantalla, zoom extremo y atención asistida necesitan pruebas con tecnologías y usuarios reales. |
| CU-771–780 Fraude y ciberseguridad | `EXISTE_PARCIAL` | Idempotencia, rate limit persistente, MFA, sesiones separadas, auditoría, webhooks verificados y controles de seguridad reducen abuso. Un motor antifraude externo y respuesta humana requieren señales reales. |
| CU-1121–1130 Resiliencia | `EXISTE_PARCIAL` | Cola persistente, recuperación, salud, backup/restore y controles de continuidad existen. El modo manual y un simulacro de caída deben ejecutarse en la operación objetivo. |
| CU-1181–1190 Alérgenos | `EXISTE_VALIDADO` en software + `DEPENDENCIA_OPERATIVA` | El checkout diferencia alergia, intolerancia y preferencia; una alergia exige detalle y reconocimiento de contacto cruzado. Administración controla `DECLARED → ACCEPTED → PREPARED → SEALED` o registra incidente crítico. La cafetería debe validar físicamente si puede atenderla. |
| CU-1191–1200 Nutrición | `EXISTE_PARCIAL` deliberado | Se implementaron perfiles por porción, nutrientes, cafeína, deltas de variante/modificador, fuente HTTPS, verificación responsable e instantánea del pedido. Hay 0 perfiles reales porque inventar valores sería inseguro; deben cargarse fichas técnicas o laboratorio. |
| CU-1371–1380 Continuidad | `EXISTE_PARCIAL` | RTO, restauración, manuales, simulacro y responsables están modelados como controles; backup cifrado y espejo están soportados. La programación y el sitio externo dependen de infraestructura real. |
| CU-1531–1540 Retiro | `EXISTE_VALIDADO` en software + `DEPENDENCIA_OPERATIVA` | Un retiro pasa de borrador a activo, bloquea lotes con locks, concilia cantidades/disposición y sólo cierra con causa raíz y acción correctiva. Comunicación con proveedor/autoridad sigue siendo externa. |
| CU-1881–1890 Gobierno de accesibilidad | `EXISTE_PARCIAL` | Se sembraron controles con responsable, frecuencia, vencimiento y evidencia. No se marcan completos hasta adjuntar una auditoría real. |
| CU-1901–1910 Ciberseguridad | `EXISTE_PARCIAL` | CSP, HSTS de producción, proxy explícito, validación binaria de imágenes, S3 opcional, rate limit MySQL, MFA, métricas protegidas, npm audit y backup cifrado están implementados. Monitoreo y simulacro de incidente dependen del ambiente. |
| CU-1921–1930 Cumplimiento regulatorio | `EXISTE_PARCIAL` | Existe registro vivo de obligaciones, cambios, capacitación e inspección con evidencia. El sistema no puede decidir por sí solo jurisdicción, permiso sanitario, impuestos ni política legal de un comprador futuro. |

## Cumplimiento, inocuidad y nutrición

Se agregaron los modelos `ComplianceControl`, `FoodSafetyLog`, `ProductRecall`, `ProductRecallLot` y `ProductNutritionProfile`, además de la declaración alimentaria del pedido. Los permisos `compliance.execute` y `compliance.manage` separan ejecución de gobierno.

El seed crea 21 controles abiertos:

- 6 de inocuidad;
- 3 de accesibilidad;
- 4 de ciberseguridad;
- 4 de continuidad;
- 4 regulatorios.

Permanecen abiertos a propósito. `COMPLETED` exige una URL HTTPS o notas verificables y registra responsable, revisión y próxima fecha. Cerrar automáticamente esos controles habría convertido una plantilla de software en evidencia falsa.

En nutrición hay 33 productos activos y 0 perfiles verificados. La tienda muestra “datos verificados aún no disponibles” y nunca una estimación inventada. El administrador puede publicar un perfil sólo con porción, al menos un nutriente, fuente HTTPS, fecha y actor; las personalizaciones aplican deltas explícitos y el pedido conserva una instantánea. Si algún artículo no tiene datos, el cálculo se declara incompleto con sus faltantes.

## Seguridad y datos sensibles

- Los secretos viven en variables de entorno y no se entregan al navegador.
- Producción rechaza secretos débiles, HTTP público, `CARD_TEST`, almacenamiento efímero no autorizado y métricas sin token robusto.
- Las sesiones usan MySQL, cookie `HttpOnly`, `SameSite=Lax` y `Secure` en producción.
- Autenticación tiene rate limit persistente con huellas HMAC; no guarda correo/IP en claro en la tabla de límites.
- Imágenes se validan por firma binaria, reciben UUID y pueden almacenarse en S3/CDN; la CSP limita sus orígenes.
- Mercado Pago se consulta de forma autoritativa y valida webhook/importe/moneda/referencia; MokaLab no captura datos de tarjeta.
- Auditoría registra actor, correlación y transiciones críticas sin exponer contraseñas, tokens ni credenciales.
- Métricas no contienen datos personales y requieren token.
- El ciclo de respaldo impide copiar un backup externo sin cifrado CMS.
- La cuenta temporal usada para la revisión visual fue cerrada y eliminada.

## Datos observados sin información personal

El script `scripts/audit-data-snapshot.js` produce un inventario reproducible sin nombres, correos, direcciones ni secretos. En el corte actual reportó:

- 33 productos y una sucursal;
- 0 productos sin categoría;
- 0 divergencias de categoría, stock o complementos;
- 0 productos sin oferta activa;
- 0 destacados sin fecha de cálculo;
- 21 controles abiertos, 0 bitácoras físicas y 0 retiros activos;
- 0 perfiles nutricionales verificados;
- 0 pagos `CARD_TEST` persistidos.

## Dependencias externas que no deben ocultarse

| Dependencia | Código actual | Qué falta y quién lo hace |
| --- | --- | --- |
| Mercado Pago productivo | Preferencia, retorno, webhook, consulta y reembolso implementados. | El propietario registra dominio HTTPS, credenciales productivas y URL de webhook; después ejecuta una compra/reembolso controlados. |
| Google Identity productivo | Token ID y separación de roles implementados. | El propietario agrega el dominio final a orígenes JavaScript autorizados. |
| Correo | SMTP neutral, plantillas, cola, reintentos y recuperación implementados. | El propietario contrata/configura SMTP y verifica entrega, rebote y remitente. |
| Dominio y HTTPS | Configuración de base URL, HSTS, proxy y cookies seguras implementada. | Hosting/DNS/certificado y `TRUST_PROXY_HOPS` pertenecen a la infraestructura elegida. |
| Imágenes externas | Adaptador S3 y CDN implementado. | Se requieren bucket, permisos mínimos, URL pública y ciclo de vida. |
| Backup externo | Cifrado CMS, espejo y retención implementados. | Se requieren certificado público, ruta externa protegida y programador de tareas. |
| Monitoreo | Salud y Prometheus protegidos. | Se requiere recolector, alertas y responsables de guardia. |
| Nutrición | Modelo, validación, publicación y cálculo implementados. | Un responsable carga fichas técnicas/laboratorio por producto y personalización. |
| Cumplimiento físico/legal | Controles, evidencias, fechas, responsables y acciones correctivas implementados. | El comprador define jurisdicción y ejecuta inspecciones, capacitación, simulacros y permisos reales. |

## Deuda técnica que se conserva conscientemente

- `server.js` sigue siendo grande aunque ya separa configuración, frontend, plataforma, salud, métricas, participación y cumplimiento. Continuar modularizando es mantenimiento incremental, no motivo para duplicar servicios.
- `Product.stock`, `Product.category` y `ProductAllowedExtra` permanecen como proyecciones compatibles. No gobiernan decisiones; retirarlos exige una versión de API y confirmar que no existen consumidores externos.
- `style-src 'unsafe-inline'` permanece por estilos heredados. Los scripts inline ya fueron retirados de los flujos sensibles; eliminar estilos inline debe hacerse por lotes visualmente verificados.
- El smoke principal sigue siendo amplio. Ya separó utilidades de sesión/plataforma, pero conviene dividirlo por dominio cuando exista CI paralelo.
- Accesibilidad dinámica, recuperación ante desastre, respuesta a incidentes y cumplimiento legal requieren ejercicios humanos; el software sólo puede soportarlos y conservar evidencia.

## Condición de cierre

El desarrollo interno aplicable está listo cuando esta auditoría, la matriz de 2,000 casos, la matriz de 45 casos, las migraciones y todas las pruebas permanecen coherentes. La publicación comercial sólo puede declararse lista después de activar y probar las dependencias externas anteriores en el dominio del comprador.

Por tanto, la decisión final es conservar todo el núcleo actual, conservar las proyecciones compatibles hasta una versión de API posterior, no implementar familias `NO_APLICA`, no falsear controles físicos ni datos nutricionales y continuar únicamente con activaciones externas o expansiones que un comprador defina explícitamente.
