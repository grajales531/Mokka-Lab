# Resultado de la auditoría integral de MokaLab

Fecha de corte: 2026-07-17 (America/Mexico_City).

## 1. Dictamen ejecutivo

MokaLab ya es una plataforma funcional amplia para una cafetería con tienda web, caja, cocina, inventario, compras, reparto y administración. No es correcto describirla como un prototipo vacío ni tampoco como una aplicación “100 % terminada”. El núcleo de los 45 casos históricos existe; 34 casos alcanzan evidencia suficiente para conservarse como `EXISTE_VALIDADO`, nueve quedan `EXISTE_PARCIAL` y dos dependen de una validación externa final.

El catálogo CU-001–CU-2000 no representa 2,000 módulos que deban construirse. Incluye, deliberadamente, negocios diferentes: cafetería independiente, cadena, franquicia, tostador industrial, finca, hotel, hospital, aeropuerto, universidad, fabricante, centro de distribución y operación internacional. Implementarlo literalmente produciría una aplicación incoherente y mucho más costosa de operar. La matriz complementaria clasifica cada bloque y explica por qué se conserva, completa, consolida, posterga o excluye.

La decisión general es:

1. Conservar el núcleo transaccional actual.
2. Completar validación externa, experiencia dinámica, seguridad y despliegue.
3. Consolidar fuentes heredadas antes de retirar columnas o entidades.
4. Postergar capacidades reales que pertenecen a una expansión futura del negocio.
5. Declarar no aplicables los dominios de franquicia, agricultura, tostado industrial, manufactura, instituciones y logística pesada mientras MokaLab siga siendo una cafetería vendible de una o varias sucursales.

## 2. Evidencia observada

| Evidencia | Resultado | Qué demuestra | Qué no demuestra |
| --- | --- | --- | --- |
| Prisma/MySQL | 79 modelos, 40 enumeraciones y 27 migraciones | Persistencia amplia y máquinas de estado reales. | Que todas las combinaciones de negocio estén probadas. |
| OpenAPI | 122 rutas y 142 operaciones | Superficie API versionada y documentada. | Calidad de UX ni cumplimiento de cada caso. |
| `npm run check` | Aprobado | Sintaxis, numeración histórica y OpenAPI coherentes. | Comportamiento de los 45 casos; el verificador es documental. |
| `npm test` | 27/27 aprobadas, 164 aserciones | Reglas de dominio, dinero, permisos, MFA, pagos, producción, caja, inventario y promociones. | Integraciones externas o experiencia completa. |
| `npm run test:smoke` | Aprobado, 191 aserciones | Flujo API/MySQL amplio, transacciones, permisos y regresión. | Navegador real, proveedor de correo y liquidación real de pago. |
| `npm run test:mfa` | Aprobado | Enrolamiento TOTP y recuperación de un solo uso. | Entrega operativa de secretos o soporte de producción. |
| `npm run test:a11y` | Seis páginas aprobadas estáticamente | Landmarks, nombres, `alt`, IDs y foco básico. | Teclado completo, lector de pantalla, zoom, contraste efectivo o móvil. |
| `npm run test:load` | 240 solicitudes, concurrencia 20, cero fallos, p95 546.95 ms | Resistencia local básica. | Capacidad de producción, varias instancias o Internet real. |
| Navegador local | Catálogo con 24 productos visibles, personalizador, carrito, Mercado Pago habilitado al abrir checkout y redirección `/admin` → `/admin/login` | Flujos visibles principales y protección del panel sin sesión. | Todo el panel autenticado, todos los tamaños de pantalla o proveedores externos. |
| Respaldo | `mokka-lab-20260717-095159.sql`, SHA-256 registrado y restauración aislada marcada como aprobada | Recuperación del respaldo de ese corte. | Automatización programada, retención externa o recuperación ante pérdida total del equipo. |

La consulta del servicio de vulnerabilidades de npm no se ejecutó: requiere enviar el inventario de dependencias al registro externo y esa transmisión necesita autorización explícita. No se interpreta como “sin vulnerabilidades”; queda `BLOQUEADO_EXTERNO`.

## 3. Inventario funcional vivo

### Cliente

- Catálogo por sucursal, canal y modalidad; búsqueda, categorías, destacados y disponibilidad.
- Producto con variantes, modificadores, extras, alérgenos, etiquetas, instrucciones, complementos y reseñas.
- Invitado, cuenta local, Google, verificación, recuperación, perfil, privacidad, direcciones y preferencias.
- Carrito persistente, promociones, puntos, propina, horario inmediato/programado y delivery.
- Efectivo, tarjeta de prueba sólo en desarrollo y Mercado Pago Checkout Pro.
- Historial, repetición, cancelación, seguimiento público/privado, favoritos, likes, reseñas, soporte, avisos y sugerencias.

### Operación y administración

- Roles `CUSTOMER`, `CASHIER`, `KITCHEN`, `INVENTORY`, `PURCHASING`, `DELIVERY`, `MANAGER` y `ADMIN` con 24 capacidades explícitas.
- POS, turnos de caja, movimientos, conciliación y reembolsos.
- Pedidos, aceptación/rechazo, estaciones, producción, incidencias, rehecho, listo y entrega.
- Repartidores, asignaciones y estados de última milla.
- Categorías, productos, variantes, modificadores, sucursales, horarios, canales y configuración comercial.
- Ingredientes, unidades, recetas, lotes, FEFO, kardex, conteos, mermas, transferencias, proveedores, órdenes y recepciones.
- Promociones, fidelización, soporte, notificaciones, auditoría, reportes, CSV y salud operativa.

### Dependencias externas

- Mercado Pago: credenciales y preferencia están configuradas; falta documentar en una prueba reproducible pago aprobado de sandbox, webhook recibido y reembolso confirmado por el proveedor.
- Google Identity: el flujo fue corregido y observado por el usuario, pero el origen de producción dependerá del dominio final.
- Correo: la abstracción y cola existen; no hay SMTP configurado en el ambiente auditado.
- Publicación: el túnel temporal no es un hosting permanente; falta dominio, HTTPS estable, proxy, backups externos y observabilidad de producción.

## 4. Revalidación de los 45 casos históricos

| ID | Estado auditado | Decisión | Por qué y evidencia |
| --- | --- | --- | --- |
| CU-01 | `EXISTE_PARCIAL` | Completar | Inicio y catálogo cargan en navegador y pasan accesibilidad estática; faltan pruebas responsive, teclado y lector de pantalla. |
| CU-02 | `EXISTE_VALIDADO` | Conservar | Sucursal, canal y modalidad persisten contexto y el smoke prueba que no se mezclan carritos. |
| CU-03 | `EXISTE_PARCIAL` | Completar prueba | Catálogo contextual y filtros existen; falta automatizar búsqueda, ordenamientos y estados vacíos desde navegador. |
| CU-04 | `EXISTE_VALIDADO` | Conservar | Navegador y smoke comprobaron variante, modificadores, alérgenos, extras e instantánea del pedido. |
| CU-05 | `EXISTE_PARCIAL` | Conservar y completar | Registro local, consentimiento y fusión de invitado están probados; alta Google depende del origen OAuth externo. |
| CU-06 | `EXISTE_VALIDADO` | Conservar | Sesión cliente/backoffice, RBAC, MFA y recuperación se prueban automáticamente; Google queda como integración separada. |
| CU-07 | `EXISTE_PARCIAL` | Completar | Token hash, vencimiento y consumo funcionan; sin SMTP el usuario no recibe el enlace por un canal real. |
| CU-08 | `EXISTE_VALIDADO` | Conservar | Perfil, preferencias, exportación y baja tienen API, persistencia, permisos y smoke. |
| CU-09 | `EXISTE_PARCIAL` | Completar | CRUD e instantánea funcionan; la cobertura radial es una aproximación y no sustituye geocodificación/cartografía real. |
| CU-10 | `EXISTE_VALIDADO` | Conservar | Favorito privado, disponibilidad vigente y aislamiento por cuenta se ejercitan en smoke. |
| CU-11 | `EXISTE_VALIDADO` | Conservar | Alta de línea personalizada, combinación e inventario están probados. |
| CU-12 | `EXISTE_VALIDADO` | Conservar | Edición, eliminación y revalidación transaccional están cubiertas. |
| CU-13 | `EXISTE_VALIDADO` | Consolidar | La aplicación y administración comparten un solo motor de promociones, evitando cálculos divergentes. |
| CU-14 | `EXISTE_VALIDADO` | Conservar | Checkout invitado/registrado, inmediato/programado, delivery, propina e idempotencia pasan smoke. |
| CU-15 | `BLOQUEADO_EXTERNO` | Conservar implementación; validar proveedor | Efectivo y adaptador Mercado Pago existen. Falta demostrar el ciclo externo aprobado → webhook → reembolso; `CARD_TEST` no cuenta como pago real. |
| CU-16 | `EXISTE_VALIDADO` | Conservar | Folio, instantáneas, desglose, reserva y eventos inmutables persisten en MySQL. |
| CU-17 | `EXISTE_VALIDADO` | Conservar | Historial privado y token público opaco con expiración/rotación están probados. |
| CU-18 | `EXISTE_VALIDADO` | Consolidar | Cancelación usa el mismo libro financiero y restauración que el reembolso administrativo. |
| CU-19 | `EXISTE_VALIDADO` | Conservar | Repetición revalida catálogo, configuración y stock actuales. |
| CU-20 | `EXISTE_VALIDADO` | Conservar | Reseña exige compra entregada y tiene moderación reversible. |
| CU-21 | `EXISTE_VALIDADO` | Consolidar | El cliente crea el ticket que administra CU-39; compartir motor evita dos historiales. |
| CU-22 | `EXISTE_VALIDADO` | Conservar | POS, cliente opcional, personalización, efectivo e idempotencia pasan smoke. |
| CU-23 | `EXISTE_VALIDADO` | Conservar | Aceptación/rechazo, motivo, promesa y reversa transaccional están cubiertos. |
| CU-24 | `EXISTE_VALIDADO` | Conservar | Estaciones, tareas, responsables, tiempos y capacidad se prueban. |
| CU-25 | `EXISTE_VALIDADO` | Conservar | Faltante, calidad, sustitución, bloqueo, resolución y rehecho quedan auditados. |
| CU-26 | `EXISTE_VALIDADO` | Conservar | Sólo permite listo tras terminar líneas y entrega efectivo tras cobro. |
| CU-27 | `EXISTE_VALIDADO` | Conservar alcance actual | Asignación y estados de reparto funcionan; rastreo GPS y prueba fotográfica pertenecen a una ampliación. |
| CU-28 | `EXISTE_VALIDADO` | Conservar | CRUD, orden y archivado lógico de categorías conservan históricos. |
| CU-29 | `EXISTE_VALIDADO` | Conservar | Productos, variantes, ofertas y archivado están probados. |
| CU-30 | `EXISTE_VALIDADO` | Conservar motor; migrar legado | El configurador y recetas funcionan, pero `ProductAllowedExtra` aún convive como compatibilidad. |
| CU-31 | `EXISTE_PARCIAL` | Completar consolidación | Precio contextual funciona; cuatro productos tienen divergencia entre `Product.stock` y ofertas por sucursal. |
| CU-32 | `EXISTE_VALIDADO` | Conservar | Sucursal, siete horarios, canales, modalidades y promesas tienen CRUD y smoke. |
| CU-33 | `EXISTE_VALIDADO` | Conservar | Capacidades mínimas, protección del último admin y reset MFA están probados. |
| CU-34 | `EXISTE_PARCIAL` | Completar migración | Lotes, FEFO, kardex y transferencias funcionan; persisten consumidores de stock global como segunda fuente. |
| CU-35 | `EXISTE_VALIDADO` | Conservar | Proveedor, orden, aprobación, recepción parcial, costo real e idempotencia están probados. |
| CU-36 | `EXISTE_VALIDADO` | Consolidar | CRUD/simulación y aplicación consumen el mismo motor de CU-13. |
| CU-37 | `EXISTE_VALIDADO` | Conservar | Saldo, reserva, canje, acumulación, reversa, ajuste y vencimiento FIFO están cubiertos. |
| CU-38 | `EXISTE_PARCIAL` | Completar validación externa | Libro, límites, idempotencia y efectivo están probados; falta reembolso sandbox confirmado por Mercado Pago. |
| CU-39 | `EXISTE_VALIDADO` | Consolidar | SLA, asignación, estados, respuesta pública y nota interna privada usan tickets de CU-21. |
| CU-40 | `EXISTE_VALIDADO` | Conservar | Venta neta, puntualidad, excepciones, filtros, conciliación y CSV pasan smoke. |
| CU-41 | `BLOQUEADO_EXTERNO` | Conservar implementación; activar SMTP | Preferencias, plantillas, cola y reintentos están probados, pero no hay proveedor real configurado. |
| CU-42 | `EXISTE_VALIDADO` | Conservar | Evento inmutable, actor, correlación, entidad y filtros están probados. |
| CU-43 | `EXISTE_VALIDADO` | Conservar | Apertura, movimientos, ventas, reembolsos, conteo, diferencia y cierre están cubiertos. |
| CU-44 | `EXISTE_VALIDADO` | Conservar | Capacidad y pausas por sucursal/modalidad/estación tienen reglas y smoke. |
| CU-45 | `EXISTE_PARCIAL` + `DEUDA_TECNICA` | Completar plataforma | Configuración, API, salud y respaldo existen; faltan despliegue estable, escaneo de dependencias, observabilidad externa y modularización. |

## 5. Decisiones sobre estructuras heredadas

| Elemento | Evidencia de datos/consumidores | Decisión | Por qué | Migración y aceptación antes de retirar |
| --- | --- | --- | --- | --- |
| `Product.legacyLikeCount` | Cinco productos, suma 5; existe 1 `ProductLike`; el total todavía suma ambos. | `SOBRA_REEMPLAZAR`, no borrar aún | Es una segunda fuente de likes y puede duplicar popularidad. | Convertir cada valor heredado a una migración explicable o congelarlo como base histórica; comparar ranking y totales antes/después. |
| `Product.featuredAutomatic` | Cuatro productos marcados; un trabajo recalcula el top. | Conservar temporalmente como caché controlada | Evita cálculo repetido, pero puede divergir si hay escrituras fuera del recalculador. | Prohibir escrituras ajenas, registrar `calculatedAt`, recalcular y probar desempates; luego decidir caché o cálculo al vuelo. |
| `Product.category` | No hay discrepancias actuales con `Category`, pero servidor, seed y administración aún leen/escriben el texto. | `SOBRA_REEMPLAZAR` gradualmente | Duplicar nombre y FK permite divergencia futura. | Cambiar todos los consumidores a `categoryId`, impedir nuevas diferencias, validar cero discrepancias y después retirar texto. |
| `Product.stock` | Cuatro productos difieren de alguna oferta; UI, POS, seed y checkout todavía lo consumen. | `FALTA_PRIORITARIO` consolidar | Es el riesgo de datos más alto: puede vender de más o marcar agotado incorrectamente. | Definir oferta/receta/lote como fuente; crear proyección compatible; comparar checkout, POS y reportes antes de eliminar. |
| `ProductAllowedExtra` | 30 vínculos en 15 productos; existen grupos de modificadores en 24 productos. | `CONSOLIDAR` | Dos configuradores pueden aceptar combinaciones distintas. | Mapear vínculos a grupos con límites, verificar precio y carrito histórico, dejar lectura de compatibilidad temporal y retirar después. |
| `CARD_TEST` | Cero pagos actuales; rutas lo bloquean en producción. | Conservar sólo para pruebas | Es útil para smoke y desarrollo, pero no es conciliable ni debe aparecer en producción. | Añadir prueba que confirme ausencia en `NODE_ENV=production` y mantener datos claramente etiquetados. |
| `CustomerSuggestion` | Cero registros; la UI admite sugerencia anónima y soporte exige cuenta. | Consolidar experiencia, no eliminarla | El canal anónimo aporta valor; la bandeja y estados duplicados no. | Crear ticket con actor opcional/anonimizado, migrar registros si aparecen, mantener la misma UX y probar privacidad. |
| `ProductSuggestion` | Motor de complementos separado del buzón. | Conservar | Es recomendación de venta, no atención al cliente; no es duplicidad semántica. | Mantener disponibilidad, alérgenos y consentimiento de agregado explícito. |

## 6. Deuda técnica y riesgos transversales

| Hallazgo | Decisión | Por qué importa |
| --- | --- | --- |
| `server.js` 5,559 líneas, `app.js` 2,404 y `admin.js` 2,851 | Modularizar incrementalmente | La función sirve, pero el tamaño aumenta regresiones y dificulta pruebas aisladas. No justifica microservicios. |
| Doce archivos rastreados modificados y 22 entradas sin rastrear sobre un único commit inicial | Crear un punto base versionado antes de la siguiente fase | Perder o mezclar este trabajo sería un riesgo mayor que cualquier caso funcional. Debe revisarse el alcance antes de commit. |
| Rate limit en memoria | Sustituir en despliegue multiinstancia | Cada proceso tendría un contador distinto y un reinicio borraría límites. |
| Sin CSP explícita y HSTS delegado/no configurado aquí | Endurecer cabeceras de producción | Reduce impacto de inyección y conexiones inseguras; debe coordinarse con proxy y Google/Mercado Pago. |
| Upload valida MIME declarado, no firma real del archivo | Endurecer carga | El cliente puede mentir sobre MIME; falta inspección de contenido, recodificación y almacenamiento no ejecutable. |
| Imágenes y archivos en disco local | Sustituir al desplegar varias instancias | Un contenedor efímero puede perder archivos y las instancias no comparten almacenamiento. |
| Smoke concentrado en un archivo de 891 líneas | Dividir por dominio | Una sola prueba secuencial dificulta localizar fallos y ejecutar casos selectivos. |
| OpenAPI sin etiquetas de dominio | Completar documentación | Las 142 operaciones existen, pero son difíciles de navegar y gobernar por módulo. |

## 7. Qué significa “100 %” para MokaLab

MokaLab estará completa para el alcance elegido cuando:

1. Los 45 casos históricos estén validados o sus dependencias externas estén activadas.
2. Todos los casos CU-001–CU-2000 aplicables al modelo elegido tengan decisión y prueba; los `NO_APLICA` no se construyan sólo para elevar un contador.
3. No existan dos fuentes de verdad para likes, categoría, stock o configurador.
4. Pago, correo, dominio, HTTPS, respaldo externo y observabilidad funcionen en el ambiente objetivo.
5. Existan pruebas de navegador para cliente, caja, cocina, inventario y administración, además de accesibilidad dinámica.
6. El código quede versionado, modularizado en incrementos seguros y con una ruta reproducible de despliegue/rollback.

## 8. Orden recomendado para la codificación posterior

1. **Fase A — Protección del trabajo:** revisar secretos/artefactos, establecer rama y commit base, y documentar rollback.
2. **Fase B — Fuentes de verdad:** migrar stock, categoría, extras y likes con pruebas comparativas.
3. **Fase C — Calidad de interfaz:** E2E de cliente/admin, responsive, teclado y lector de pantalla; corregir hallazgos.
4. **Fase D — Integraciones:** Mercado Pago completo, SMTP, Google con dominio final y facturación sólo si se define proveedor fiscal.
5. **Fase E — Seguridad y operación:** CSP, rate limit compartido, uploads, almacenamiento, observabilidad, backups externos y escaneo de dependencias autorizado.
6. **Fase F — Capacidades prioritarias faltantes:** ejecutar únicamente los grupos `FALTA_PRIORITARIO` de la matriz, en orden de dependencia.
7. **Fase G — Expansiones:** activar casos `FALTA_POSTERGABLE` sólo si el producto se vende para ese modelo de negocio.

No se realizó ninguna eliminación de código durante esta auditoría.
