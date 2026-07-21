# Auditoría integral de MokaLab y del catálogo de 2,000 casos de uso

Fecha de inicio: 2026-07-17.

## 1. Objetivo

Esta auditoría no parte de la suposición de que todo lo planeado debe construirse ni de que todo lo existente debe conservarse. Cruzará cuatro universos:

1. El comportamiento real del proyecto actual.
2. Los 45 casos históricos y las fases F0-F8 del plan anterior.
3. Las implementaciones, decisiones y pendientes registrados en el task `Revisar MokaLab` (`019f63a2-422a-7d51-8431-9212c9411d1b`).
4. El catálogo general `CU-001` a `CU-2000`, que es una fuente de candidatos y no una orden de implementar todo.

El resultado debe explicar con evidencia:

- Lo que ya existe y debe conservarse.
- Lo que existe, pero está incompleto o no está suficientemente probado.
- Lo que falta y conviene implementar.
- Lo que existe y conviene retirar, sustituir o consolidar.
- Lo que es válido para otras cafeterías, pero no aplica a MokaLab.

## 2. Principio central

Ningún caso se conservará, agregará, fusionará, postergará o eliminará sin un porqué explícito.

El número de casos no será una medida de calidad. El catálogo de 2,000 casos amplía la cobertura para no olvidar posibilidades; la auditoría deberá reducirlo a un alcance coherente con el tipo de negocio, usuarios, operación, presupuesto, riesgos y objetivos de MokaLab.

## 3. Jerarquía de evidencia

Cuando dos fuentes se contradigan, se usará este orden:

1. Comportamiento observado mediante una prueba reproducible.
2. Código, esquema MySQL, migraciones y configuración vigente.
3. Interfaz realmente accesible para el actor correspondiente.
4. Pruebas automatizadas que ejerciten el flujo.
5. Documentación de cierre actualizada.
6. Planes, conversaciones y afirmaciones históricas.

Una afirmación de un chat o documento sirve para descubrir qué revisar, pero no demuestra por sí sola que una función existe o funciona.

## 4. Estados permitidos

Cada caso o capacidad recibirá uno de estos estados:

| Estado | Significado | Decisión habitual |
| --- | --- | --- |
| `EXISTE_VALIDADO` | Tiene flujo, reglas críticas, persistencia, permisos y prueba suficiente. | Conservar y dejar fuera del backlog de construcción. |
| `EXISTE_PARCIAL` | Existe una parte útil, pero falta una regla, actor, interfaz, integración o excepción importante. | Completar sin reconstruir lo que ya funciona. |
| `EXISTE_SIN_PRUEBA` | Hay código o interfaz, pero falta evidencia reproducible. | Probar antes de conservar o reemplazar. |
| `FALTA_PRIORITARIO` | No existe y es necesario para el modelo de MokaLab o para evitar un riesgo serio. | Incorporar al backlog con prioridad razonada. |
| `FALTA_POSTERGABLE` | Es útil, pero no es necesario para el alcance actual. | Mantener como expansión futura. |
| `SOBRA_REEMPLAZAR` | Existe, pero duplica, confunde, es inseguro o contradice el modelo objetivo. | Migrar datos y retirar de forma controlada. |
| `CONSOLIDAR` | Varios casos describen un mismo motor o flujo con actores distintos. | Implementar una capacidad compartida y conservar trazabilidad. |
| `NO_APLICA` | Es real en otro modelo de cafetería, pero no aporta al negocio definido. | Excluir con explicación y condición de reevaluación. |
| `BLOQUEADO_EXTERNO` | El código existe, pero depende de credenciales, contrato, hardware, dominio o proveedor. | Separar trabajo interno terminado de activación externa. |
| `DEUDA_TECNICA` | El comportamiento sirve, pero la estructura eleva costo o riesgo futuro. | Refactorizar según impacto, sin fingir que es un caso funcional faltante. |

## 5. Evidencia mínima para afirmar que un caso está implementado

Un caso será `EXISTE_VALIDADO` solamente si cumple lo aplicable:

- Actor y permisos identificados.
- Entrada o interfaz utilizable.
- Regla de negocio verificable.
- Persistencia correcta cuando corresponda.
- Estado anterior y posterior comprobables.
- Manejo de errores y excepción principal.
- Auditoría para acciones sensibles.
- Prueba automática o procedimiento manual reproducible.
- Dependencias externas diferenciadas de la implementación interna.
- Evidencia de que no rompe otro flujo relevante.

Una ruta HTTP aislada o una tabla vacía no bastan para llamarlo implementado.

## 6. Preguntas obligatorias para cada decisión

### Para conservar

1. ¿Qué necesidad real resuelve?
2. ¿Quién lo usa?
3. ¿Qué evidencia demuestra que funciona?
4. ¿Qué costo o riesgo tendría quitarlo?
5. ¿Se solapa con otra capacidad?

### Para implementar

1. ¿Qué brecha concreta cierra?
2. ¿Es necesaria para MokaLab o solo común en otra cadena?
3. ¿Qué ocurre si no se implementa?
4. ¿Qué depende de ella?
5. ¿Puede resolverse ampliando algo existente?
6. ¿Cuál es la prueba de aceptación?

### Para retirar o reemplazar

1. ¿Qué daño, duplicación o confusión produce?
2. ¿Existe una alternativa mejor ya disponible?
3. ¿Qué datos o usuarios dependen de ella?
4. ¿Cómo se migrará sin perder trazabilidad?
5. ¿Qué prueba demuestra que el reemplazo cubre el comportamiento necesario?
6. ¿Puede retirarse inmediatamente o requiere transición?

### Para declarar que no aplica

1. ¿A qué modelo de negocio sí pertenece?
2. ¿Por qué MokaLab no tiene ese actor, canal o proceso?
3. ¿La exclusión es permanente o depende de una futura expansión?
4. ¿Hay una versión más pequeña del caso que sí aporta valor?

## 7. Matriz de auditoría que se construirá

| Campo | Contenido |
| --- | --- |
| ID auditado | ID de los 45 históricos, de los 2,000 generales o identificador técnico. |
| Capacidad consolidada | Nombre común cuando varios casos comparten motor. |
| Actor | Cliente, caja, cocina, reparto, gerente, administrador, sistema o tercero. |
| Necesidad | Problema real que resuelve. |
| Evidencia actual | Archivo, ruta, modelo, interfaz y prueba. |
| Resultado de prueba | Aprobado, fallido, parcial, no ejecutable o bloqueado. |
| Estado | Uno de los estados permitidos. |
| Decisión | Conservar, completar, implementar, consolidar, postergar, reemplazar o excluir. |
| Por qué | Justificación de negocio, técnica, seguridad y operación. |
| Riesgo de la decisión | Consecuencia probable de agregar, quitar o no actuar. |
| Dependencias | Datos, proveedor, hardware, credenciales o caso previo. |
| Aceptación | Evidencia necesaria para cerrar la decisión. |

## 8. Hallazgos de partida

Estos hallazgos no son todavía la clasificación definitiva de todos los casos:

1. `docs/AUDITORIA_CIERRE_45_CASOS.md` declara 45/45 implementados.
2. La tabla histórica de `docs/PLAN_MAESTRO_CAFETERIA.md` conserva estados iniciales `Sí`, `Parcial` y `No`; por tanto, esa columna ya no describe el estado actual y debe tratarse como línea base histórica.
3. `scripts/verify-use-cases.js` comprueba numeración, orden y etiquetas documentales; no ejecuta por sí mismo los 45 comportamientos.
4. El smoke test sí ejerce una parte amplia del sistema y contiene 191 aserciones, pero se revisará caso por caso para identificar qué afirmaciones de cierre demuestra realmente.
5. Los 27 tests unitarios prueban reglas de dominio importantes, pero no equivalen a 2,000 casos implementados.
6. La aplicación mantiene un monolito grande: `server.js` tiene 5,559 líneas, `app.js` 2,404 y `admin.js` 2,851. Esto es deuda técnica, no una función de usuario faltante.
7. El esquema contiene 48 modelos y numerosas máquinas de estado; la cobertura funcional es mucho mayor que el prototipo original.
8. Mercado Pago tiene adaptador, preferencia, webhook, retorno y reembolso implementados; el task anterior terminó todavía solicitando una compra aprobada de sandbox, confirmación del webhook y reembolso completo. La auditoría debe separar código implementado de validación externa final.
9. El túnel Cloudflare registrado en el task anterior es temporal y no equivale a un despliegue permanente.
10. SMTP está abstraído, pero su entrega real depende de un proveedor y credenciales de producción.

## 9. Transformaciones heredadas que deben auditarse expresamente

El plan anterior indicó retirar o transformar estas estructuras. Siguen presentes total o parcialmente y no deben borrarse sin migración:

| Elemento | Situación observada | Pregunta de auditoría |
| --- | --- | --- |
| `Product.legacyLikeCount` | Continúa en esquema y cálculo de likes. | ¿Quedan datos heredados que aún no se conciliaron con `ProductLike`? |
| `Product.featuredAutomatic` | Continúa como caché persistente de destacados. | ¿Se deriva de una sola regla o puede divergir? |
| `Product.category` | Continúa junto a la entidad `Category`. | ¿Algún flujo sigue leyendo el texto heredado? |
| `Product.stock` | Continúa junto a inventario por ingredientes, lotes y ofertas. | ¿Es proyección compatible o segunda fuente de verdad? |
| `ProductAllowedExtra` | Continúa junto al configurador de modificadores. | ¿Lo consume algún flujo actual o ya puede migrarse? |
| `CARD_TEST` | Existe en esquema y pruebas; el servidor lo bloquea con `NODE_ENV=production`. | ¿Está suficientemente aislado para conservarlo solo como herramienta de prueba? |
| `CustomerSuggestion` | Continúa además de tickets de soporte. | ¿Representa buzón simple legítimo o duplica atención y estados? |

La decisión puede ser conservar temporalmente, convertir en caché controlada, migrar o retirar. Cada una deberá incluir evidencia de datos y consumidores.

## 10. Pruebas ejecutadas al iniciar esta auditoría

| Prueba | Resultado |
| --- | --- |
| `npm.cmd run check` | Aprobado; sintaxis, trazabilidad documental y OpenAPI con 122 rutas versionadas. |
| `npm.cmd test` | 27/27 pruebas unitarias aprobadas. |
| `npm.cmd run test:smoke` | Aprobado contra MySQL/API. |
| `npm.cmd run test:a11y` | Aprobado estáticamente en seis páginas. |
| `npm.cmd run test:mfa` | Enrolamiento TOTP y código de recuperación de un uso aprobados. |
| `npm.cmd run test:load` | 240 solicitudes, concurrencia 20, cero fallos y p95 de 745.51 ms. |

La accesibilidad dinámica, la experiencia con lector de pantalla, pagos externos, correo real, restauración del respaldo más reciente y flujos manuales de interfaz todavía deberán verificarse de forma separada.

## 11. Fases de la auditoría

### A. Reconstrucción del alcance

- Extraer decisiones, implementaciones y pendientes del task anterior.
- Marcar afirmaciones sustituidas por trabajo posterior.
- Separar requisito, implementación y dependencia externa.

### B. Inventario vivo del proyecto

- Mapear páginas, rutas, modelos, roles, capacidades e integraciones.
- Identificar código heredado, duplicación y deuda técnica.
- Relacionar pruebas existentes con comportamientos demostrados.

### C. Cruce con los 45 casos históricos

- Revalidar cada cierre de `CU-01` a `CU-45`.
- Corregir cualquier etiqueta que sea más amplia que su evidencia.
- Identificar qué casos históricos consolidan múltiples capacidades.

### D. Cruce con los 2,000 casos generales

- Agrupar por capacidad, no por coincidencia literal.
- Evitar declarar faltantes 2,000 implementaciones independientes.
- Clasificar universales, aplicables por modelo, expansiones y no aplicables.
- Detectar casos generales ya cubiertos por un mismo motor existente.

### E. Decisiones y roadmap

- Emitir listas razonadas de lo que hay, falta y sobra.
- Definir migraciones antes de cualquier retiro.
- Ordenar implementaciones por valor, riesgo y dependencia.
- Especificar pruebas de aceptación.

## 12. Regla de cambio durante la auditoría

La auditoría será primero diagnóstica. No se eliminará ni reescribirá código funcional mientras se está clasificando. Una recomendación de retiro no autoriza por sí sola el borrado: primero se presentará la evidencia, la migración y el impacto para aprobación.
