# Matriz de decisiones CU-001–CU-2000

Esta matriz cubre todos los identificadores mediante 200 familias consecutivas de diez casos. Una decisión aplicada al rango completo cubre cada caso del rango; cuando el bloque mezcla capacidades, la fila identifica las excepciones. `NO_APLICA` significa “no pertenece al modelo actual”, no que el caso sea irreal. `FALTA_POSTERGABLE` conserva la opción para una versión vendible a otro tipo de cafetería.

## CU-001–CU-1000

| Familia | IDs | Decisión | Por qué |
| --- | --- | --- | --- |
| 1. Descubrimiento y acceso | CU-001–CU-010 | `EXISTE_PARCIAL` | Sucursal, horario, modalidad y contacto existen; faltan mapa, transporte, amenidades y accesibilidad física publicada. |
| 2. Llegada y capacidad | CU-011–CU-020 | `FALTA_POSTERGABLE` | MokaLab no opera fila ni reserva de mesas; sólo la elección comer aquí/recoger aporta ahora. |
| 3. Cuenta del cliente | CU-021–CU-030 | `EXISTE_PARCIAL` | Invitado, registro, sesión, recuperación, perfil y baja existen; faltan gestión de dispositivos, moneda y zona horaria elegibles. |
| 4. Privacidad y preferencias | CU-031–CU-040 | `EXISTE_PARCIAL` | Consentimiento, avisos, exportación e historial existen; faltan sucursal/modalidad favorita y accesibilidad personal. |
| 5. Consulta del menú | CU-041–CU-050 | `EXISTE_VALIDADO` | Categorías, búsqueda, fotografías, variantes, precios, disponibilidad, agotados y promociones se muestran por sucursal. |
| 6. Información alimentaria | CU-051–CU-060 | `EXISTE_PARCIAL` | Ingredientes, alérgenos y etiquetas existen; ahora también hay perfiles por porción, cafeína, fuente HTTPS y cálculo por personalización. Sigue parcial porque los 33 productos requieren fichas técnicas reales y la comparación/origen no debe inventarse. |
| 7. Personalización de bebidas | CU-061–CU-070 | `EXISTE_VALIDADO` | Variantes y grupos cubren tamaño, base, leche, espresso, jarabes, toppings, hielo e instrucciones con límites. |
| 8. Personalización de alimentos | CU-071–CU-080 | `EXISTE_VALIDADO` | El mismo configurador soporta porción, ingredientes, acompañamientos, sustituciones, incompatibilidades y precio. |
| 9. Canales para ordenar | CU-081–CU-090 | `EXISTE_PARCIAL` | Web y POS están implementados; mesero, kiosco, QR, teléfono, mensajería, drive-thru y marketplace no deben fingirse. |
| 10. Pedidos especiales | CU-091–CU-100 | `EXISTE_PARCIAL` | Programación, repetición y favoritos existen; pedido grupal, aportaciones y reserva de capacidad avanzada faltan. |
| 11. Carrito y validación | CU-101–CU-110 | `EXISTE_VALIDADO` | Alta, cantidad, eliminación, notas, contexto, stock y tiempo se revalidan transaccionalmente. |
| 12. Precios y cargos | CU-111–CU-120 | `EXISTE_VALIDADO` | Productos, modificadores, impuesto incluido, entrega, propina, sucursal y total transparente comparten cálculo. |
| 13. Promociones | CU-121–CU-130 | `EXISTE_VALIDADO` | Motor con cupones, aplicación, alcance, combinación, prioridad, vigencia y límites está probado. |
| 14. Confirmación | CU-131–CU-140 | `EXISTE_VALIDADO` | Actor, contacto, contexto, dirección, líneas, políticas, confirmación, folio y comprobante están persistidos. |
| 15. Métodos de pago | CU-141–CU-150 | `BLOQUEADO_EXTERNO` | Efectivo y Mercado Pago están codificados; pago físico, gift card, transferencia, mixto y ciclo sandbox final no están validados. |
| 16. División y administración del pago | CU-151–CU-160 | `EXISTE_PARCIAL` | Cambio de método, captura, reintento, duplicados y efectivo existen; división y pago mixto se postergan. |
| 17. Comprobantes y devoluciones | CU-161–CU-170 | `EXISTE_PARCIAL` | Ticket y reembolsos total/parcial existen; factura fiscal, nota de crédito y contracargo requieren proveedor/regulación. |
| 18. Ciclo de vida del pedido | CU-171–CU-180 | `EXISTE_VALIDADO` | Folio, estaciones, estado, ETA, prioridad, cancelación y eventos inmutables cubren el motor común. |
| 19. Sustituciones y excepciones | CU-181–CU-190 | `EXISTE_VALIDADO` | Producción gestiona faltante, sustitución, autorización, precio, cancelación, demora y escalamiento. |
| 20. Producción | CU-191–CU-200 | `EXISTE_VALIDADO` | Cola, estación, receta, tareas de bebidas/alimentos y terminación se modelan como trabajo por línea. |
| 21. Empaque y liberación | CU-201–CU-210 | `EXISTE_PARCIAL` | Integridad y liberación existen; empaque por temperatura, sellado, utensilios y etiquetas requieren controles explícitos. |
| 22. Control de calidad | CU-211–CU-220 | `EXISTE_PARCIAL` | Incidencia, rechazo, rehecho, motivo y tiempos existen; temperatura, peso y evaluación sensorial no se capturan. |
| 23. Servicio en mesa | CU-221–CU-230 | `FALTA_POSTERGABLE` | “Comer aquí” existe, pero MokaLab no opera mesas, cuentas abiertas, tiempos ni división de cuenta como restaurante. |
| 24. Recolección y drive-thru | CU-231–CU-240 | `EXISTE_PARCIAL` | Mostrador, aviso, verificación y entrega existen; banqueta, locker y drive-thru requieren infraestructura. |
| 25. Entrega a domicilio | CU-241–CU-250 | `EXISTE_PARCIAL` | Cobertura, dirección, costo, repartidor y estados existen; GPS, comunicación protegida y prueba de entrega faltan. |
| 26. Incidencias de entrega | CU-251–CU-260 | `EXISTE_PARCIAL` | Soporte/reembolso resuelve incidencias; reasignación avanzada y conciliación de plataforma no están completas. |
| 27. Posventa | CU-261–CU-270 | `EXISTE_PARCIAL` | Reseñas, quejas, sugerencias, soporte, seguimiento y repetición existen; objetos perdidos y devoluciones retail no aplican aún. |
| 28. Recuperación del servicio | CU-271–CU-280 | `EXISTE_VALIDADO` | Tickets, prioridad, compensación/reembolso, autoridad, seguimiento y cierre comparten trazabilidad. |
| 29. Fidelización | CU-281–CU-290 | `EXISTE_VALIDADO` | Acumulación, canje, saldo, movimientos, ajuste y vencimiento están probados; niveles/retos se separan como expansión. |
| 30. Tarjetas y membresías | CU-291–CU-300 | `FALTA_POSTERGABLE` | Son un negocio financiero recurrente útil, pero no necesario para la cafetería base ni para Mercado Pago actual. |
| 31. Reservaciones | CU-301–CU-310 | `FALTA_POSTERGABLE` | Requiere mapa/capacidad de mesas, depósitos y políticas que el modelo actual no usa. |
| 32. Eventos | CU-311–CU-320 | `FALTA_POSTERGABLE` | Puede ampliar ingresos, pero exige aforo, entradas, proveedores y liquidación ajenos al núcleo de pedidos. |
| 33. Catering y empresas | CU-321–CU-330 | `FALTA_POSTERGABLE` | Es una expansión B2B coherente, no un requisito para completar venta minorista. |
| 34. Inventario | CU-331–CU-340 | `EXISTE_VALIDADO` | Ingredientes, unidades, lotes, mínimos, reservas, receta, conteo y diferencias existen. |
| 35. Movimientos y mermas | CU-341–CU-350 | `EXISTE_VALIDADO` | Recepción, transferencia, ajuste, merma, cuarentena y kardex están modelados; retiro sanitario se amplía después. |
| 36. Compras | CU-351–CU-360 | `EXISTE_VALIDADO` | Solicitud/orden, aprobación, recepción parcial, faltantes y devolución documental comparten libro de compras. |
| 37. Proveedores | CU-361–CU-370 | `EXISTE_PARCIAL` | Alta, artículos y costos existen; contratos, certificaciones y scorecard requieren ampliación. |
| 38. Recetas, costos y precios | CU-371–CU-380 | `EXISTE_VALIDADO` | Receta versionada, componentes, unidades, porciones, costo y distribución por producto están presentes. |
| 39. Inocuidad | CU-381–CU-390 | `EXISTE_VALIDADO` + `DEPENDENCIA_OPERATIVA` | La bitácora cubre temperaturas, limpieza, plagas, enfermedad, inspección y alérgenos; un fallo exige acción correctiva y abre control. La medición e inspección físicas deben ejecutarlas responsables reales. |
| 40. Recursos humanos | CU-391–CU-400 | `EXISTE_PARCIAL` | Empleados, puestos, permisos y baja existen; horarios, asistencia, ausencias y capacitación no. |
| 41. Ejecución de turnos | CU-401–CU-410 | `EXISTE_PARCIAL` | Estaciones y caja existen; checklists, relevo, avisos, propinas laborales e incidentes faltan. |
| 42. Caja y efectivo | CU-411–CU-420 | `EXISTE_VALIDADO` | Apertura, fondo, responsable, movimientos, cierre, conteo y conciliación están probados. |
| 43. Equipos e instalaciones | CU-421–CU-430 | `FALTA_POSTERGABLE` | Mantenimiento aporta a operación, pero no bloquea la plataforma transaccional y requiere inventario de activos. |
| 44. Operación diaria | CU-431–CU-440 | `FALTA_POSTERGABLE` | Pausas existen; checklists de apertura, limpieza, llaves y cierre son una futura suite operativa. |
| 45. Finanzas y contabilidad | CU-441–CU-450 | `EXISTE_PARCIAL` | Ventas, costos, caja y reportes existen; contabilidad general, bancos, fiscalidad y periodos no. |
| 46. Marketing y reputación | CU-451–CU-460 | `FALTA_POSTERGABLE` | Promociones y reseñas dan base; CRM, redes, campañas y atribución son otro módulo. |
| 47. Analítica y planeación | CU-461–CU-470 | `EXISTE_PARCIAL` | KPIs y mezcla existen; pronóstico y simulación aún no tienen datos/historia suficientes. |
| 48. Cadenas y franquicias | CU-471–CU-480 | `FALTA_POSTERGABLE` + `NO_APLICA` | CU-471–CU-475 se conservan para expansión multi-sucursal; CU-476–CU-480 de franquicia no aplican al modelo actual. |
| 49. Seguridad, cumplimiento y sostenibilidad | CU-481–CU-490 | `EXISTE_PARCIAL` | RBAC, auditoría y pagos protegidos existen; fraude, regulación y sostenibilidad requieren políticas/datos externos. |
| 50. Especialidad y continuidad | CU-491–CU-500 | `FALTA_POSTERGABLE` | Origen, tueste y continuidad son útiles para café de especialidad/operación offline, pero no están en el alcance base. |
| 51. Accesibilidad ampliada | CU-501–CU-510 | `EXISTE_PARCIAL` | Se aprobaron 6 páginas estáticas, foco, contraste y vistas reales de 1280×720 y 390×844 sin desbordamiento. Lector de pantalla, zoom extremo y atención asistida requieren tecnologías y usuarios reales. |
| 52. Descubrimiento avanzado de tiendas | CU-511–CU-520 | `EXISTE_PARCIAL` | Horarios/canales existen; formatos, servicios, saturación y recomendación alternativa faltan. |
| 53. Cola y capacidad inteligentes | CU-521–CU-530 | `EXISTE_PARCIAL` | Capacidad, pausas y promesa existen; rebalanceo predictivo y cierre automático de canales se postergan. |
| 54. Catálogo omnicanal | CU-531–CU-540 | `EXISTE_PARCIAL` | Canal/sucursal, oferta y modificadores existen; propagación completa a POS/app/kiosco/marketplace no. |
| 55. Orquestación avanzada del pedido | CU-541–CU-550 | `EXISTE_PARCIAL` | Estaciones, prioridad y bloqueos existen; geolocalización, transferencia y sincronización predictiva faltan. |
| 56. Drive-thru de alto volumen | CU-551–CU-560 | `NO_APLICA` | Requiere carriles, sensores, pantallas y ventanillas que MokaLab no posee. Revaluar sólo al vender esa edición. |
| 57. Máquinas Express y autoservicio | CU-561–CU-570 | `NO_APLICA` | Es un producto IoT/telemetría distinto, sin hardware ni dispensación en el modelo actual. |
| 58. Identidad digital y recompensas | CU-571–CU-580 | `EXISTE_PARCIAL` | Cuenta, puntos y fusión de invitado existen; QR unificado, menores y riesgo de dispositivo faltan. |
| 59. Reglas avanzadas de lealtad | CU-581–CU-590 | `EXISTE_PARCIAL` | Elegibilidad, saldo y vencimiento existen; niveles y recompensas múltiples se postergan. |
| 60. Retos, concursos y juegos | CU-591–CU-600 | `FALTA_POSTERGABLE` | Aumentan engagement, pero agregan fraude, inventario de premios y regulación sin cerrar riesgos básicos. |
| 61. Saldo prepagado y tarjetas avanzadas | CU-601–CU-610 | `FALTA_POSTERGABLE` | Implica custodia de saldo y obligaciones financieras que no deben improvisarse. |
| 62. Suscripciones y planes recurrentes | CU-611–CU-620 | `FALTA_POSTERGABLE` | Requiere cobro recurrente, uso justo y pasivo; no bloquea la venta por pedido. |
| 63. Plataformas externas de delivery | CU-621–CU-630 | `FALTA_POSTERGABLE` | Delivery propio existe; agregadores requieren contratos, comisiones, webhooks y conciliación separados. |
| 64. Comercio electrónico minorista | CU-631–CU-640 | `FALTA_POSTERGABLE` | MokaLab vende alimentos, no mantiene hoy almacén/envíos/garantías de mercancía. |
| 65. Mercancía y productos para el hogar | CU-641–CU-650 | `FALTA_POSTERGABLE` | El catálogo puede ampliarse, pero seriales, garantía y distribución retail son otro dominio. |
| 66. Regalos empresariales | CU-651–CU-660 | `FALTA_POSTERGABLE` | Depende primero de tarjetas de regalo y cuentas B2B. |
| 67. Innovación y ciclo de vida del menú | CU-661–CU-670 | `FALTA_POSTERGABLE` | Versionado ayuda, pero prototipos, pilotos y expedientes regulatorios no son operación diaria. |
| 68. Panadería y cocina central | CU-671–CU-680 | `NO_APLICA` | No existe planta central ni distribución de lotes elaborados a sucursales. |
| 69. Abastecimiento agrícola | CU-681–CU-690 | `NO_APLICA` | Pertenece a productor/importador, no a la cafetería minorista actual. |
| 70. Tostado y laboratorio | CU-691–CU-700 | `NO_APLICA` | No hay tostadora ni laboratorio sensorial industrial en el modelo definido. |
| 71. Centros de distribución y logística | CU-701–CU-710 | `NO_APLICA` | Transferencias simples existen, pero no centro, flota ni cadena fría propia. |
| 72. Selección de franquiciatarios | CU-711–CU-720 | `NO_APLICA` | MokaLab no vende franquicias en el alcance actual. |
| 73. Inmuebles, construcción y apertura | CU-721–CU-730 | `NO_APLICA` | Son procesos corporativos de expansión inmobiliaria, no casos de la app operativa. |
| 74. Soporte a franquicias | CU-731–CU-740 | `NO_APLICA` | No existe relación franquiciante/franquiciatario que justifique el módulo. |
| 75. Formación y carrera del personal | CU-741–CU-750 | `FALTA_POSTERGABLE` | Es útil al crecer el equipo, pero requiere LMS, certificaciones y evaluación fuera del núcleo. |
| 76. Beneficios y experiencia del empleado | CU-751–CU-760 | `NO_APLICA` | Es una plataforma de RR. HH. y prestaciones, no una función necesaria de MokaLab. |
| 77. Finanzas avanzadas y revenue management | CU-761–CU-770 | `FALTA_POSTERGABLE` | Conciliación básica existe; pasivos, intercompañía y revenue management requieren contabilidad especializada. |
| 78. Fraude y ciberseguridad | CU-771–CU-780 | `EXISTE_PARCIAL` | Idempotencia, rate limit MySQL, MFA, auditoría, validación de webhooks y permisos reducen abuso y devolución indebida. Señales de proveedor, monitoreo externo y respuesta humana requieren operación real. |
| 79. Circularidad y operación ambiental | CU-781–CU-790 | `FALTA_POSTERGABLE` | Aporta diferenciación, pero necesita logística de envases, lavado, incentivos y medición. |
| 80. Internacionalización, gobierno e innovación | CU-791–CU-800 | `EXISTE_PARCIAL` + `NO_APLICA` | La localización MX y el retiro seguro existen parcialmente; residencia internacional y modelos corporativos no aplican al alcance actual. |
| 81. Derechos de suscripción | CU-801–CU-810 | `FALTA_POSTERGABLE` | Dependen de implementar primero suscripciones y antifraude recurrente. |
| 82. Producción diaria de alimentos frescos | CU-811–CU-820 | `FALTA_POSTERGABLE` | Recetas/lotes dan base, pero no hay plan de exhibición ni producción por franja. |
| 83. Rescate y venta de excedentes | CU-821–CU-830 | `FALTA_POSTERGABLE` | Requiere seguridad alimentaria, ventanas e integración con plataforma de rescate. |
| 84. Pedidos grupales y catering avanzado | CU-831–CU-840 | `FALTA_POSTERGABLE` | Depende del módulo grupal/B2B antes de etiquetado, montaje y liquidación. |
| 85. Cafeterías en aeropuertos y estaciones | CU-841–CU-850 | `NO_APLICA` | Terminal, seguridad, vuelos y concesionario no existen en el negocio definido. |
| 86. Planes de comida universitarios | CU-851–CU-860 | `NO_APLICA` | Aunque nació como proyecto universitario, MokaLab no administra matrícula ni planes institucionales. |
| 87. Operación de campus | CU-861–CU-870 | `NO_APLICA` | Credencial, edificios, calendario y comedor institucional pertenecen a otra edición. |
| 88. Cafeterías en hospitales | CU-871–CU-880 | `NO_APLICA` | Dieta clínica, zonas hospitalarias y emergencias exigen un producto regulado distinto. |
| 89. Servicio de café en hoteles | CU-881–CU-890 | `NO_APLICA` | Habitación, minibar, conferencia y operación hotelera no forman parte del alcance. |
| 90. Café para oficinas | CU-891–CU-900 | `NO_APLICA` | Es abastecimiento B2B con máquinas y centros de costo, no venta minorista actual. |
| 91. Venta/arrendamiento de máquinas | CU-901–CU-910 | `NO_APLICA` | Requiere catálogo de activos, crédito, instalación y contratos técnicos. |
| 92. Servicio técnico profesional | CU-911–CU-920 | `NO_APLICA` | MokaLab no es proveedor de mantenimiento de maquinaria. |
| 93. Cápsulas y consumibles profesionales | CU-921–CU-930 | `NO_APLICA` | Pertenece a suministro recurrente B2B y reciclaje de cápsulas. |
| 94. Micromercados y grab-and-go | CU-931–CU-940 | `NO_APLICA` | Requiere acceso, refrigerador inteligente, autocaja y vigilancia sin personal. |
| 95. Carritos, food trucks y pop-ups | CU-941–CU-950 | `FALTA_POSTERGABLE` | Una edición móvil es posible, pero necesita ubicación temporal, permisos y POS offline. |
| 96. Marcas virtuales y cocinas compartidas | CU-951–CU-960 | `NO_APLICA` | No hay varias marcas ni cocina compartida que separar contable y operativamente. |
| 97. Lockers y recolección automatizada | CU-961–CU-970 | `NO_APLICA` | Depende de hardware, control de temperatura y códigos de apertura. |
| 98. Autocobro y operación sin efectivo | CU-971–CU-980 | `FALTA_POSTERGABLE` | Puede ser otra edición; hoy POS tiene operador y el efectivo forma parte del alcance. |
| 99. Gobierno de kioscos digitales | CU-981–CU-990 | `NO_APLICA` | No hay terminales de kiosco ni flota remota que gobernar. |
| 100. Centro de atención | CU-991–CU-1000 | `EXISTE_PARCIAL` | Tickets, SLA y datos protegidos existen; teléfono/chat, intérprete y control de calidad multicanal faltan. |

## CU-1001–CU-2000

| Familia | IDs | Decisión | Por qué |
| --- | --- | --- | --- |
| 101. Datos maestros de productos | CU-1001–CU-1010 | `EXISTE_VALIDADO` | ID, nombre, categoría, variantes, receta, medios, vigencia y archivado están modelados; aprobación formal puede añadirse después. |
| 102. Gobierno de precios | CU-1011–CU-1020 | `EXISTE_PARCIAL` | Precio por sucursal/canal y vigencia existen; aprobación, bandas, simulación y rollback formal faltan. |
| 103. Motor de promociones | CU-1021–CU-1030 | `EXISTE_VALIDADO` | Condición, recompensa, alcance, prioridad, combinación, límites, simulación y auditoría comparten motor. |
| 104. Impuestos y fiscalidad | CU-1031–CU-1040 | `EXISTE_PARCIAL` | Impuesto/configuración existe; jurisdicción, exenciones, factura y conservación fiscal dependen de legislación/proveedor. |
| 105. Operaciones de métodos de pago | CU-1041–CU-1050 | `EXISTE_PARCIAL` | Método, proveedor, intento, rechazo y deshabilitación existen; tokenización, adquirente alterno y autenticación reforzada no. |
| 106. Liquidación y conciliación de pagos | CU-1051–CU-1060 | `EXISTE_PARCIAL` | Libro y reembolsos existen; importación de liquidación, comisión, depósito y contracargo requieren datos del proveedor. |
| 107. Seguridad del efectivo | CU-1061–CU-1070 | `EXISTE_PARCIAL` | Caja y movimientos existen; límites, doble control, bolsa, transportista, custodia y robo son controles futuros. |
| 108. Ciclo de tarjetas de regalo | CU-1071–CU-1080 | `FALTA_POSTERGABLE` | No debe crearse saldo financiero sin reglas legales, conciliación y antifraude. |
| 109. Operación financiera de lealtad | CU-1081–CU-1090 | `EXISTE_PARCIAL` | Movimientos, reversa, ajuste y vencimiento existen; valoración contable y pasivo no. |
| 110. Maestro de clientes y consentimiento | CU-1091–CU-1100 | `EXISTE_PARCIAL` | Perfil, consentimiento, fusión de invitado, anonimización y auditoría existen; deduplicación general y terceros faltan. |
| 111. Niveles de servicio al cliente | CU-1101–CU-1110 | `EXISTE_VALIDADO` | Prioridad, SLA, estados, mensajes, escalamiento y vencimiento están modelados; muestreo de calidad puede ampliarse. |
| 112. Reembolsos y recuperación avanzada | CU-1111–CU-1120 | `EXISTE_PARCIAL` | Total/parcial, límite e idempotencia existen; pagos mixtos, combos y puntos necesitan reglas adicionales. |
| 113. Resiliencia del enrutamiento | CU-1121–CU-1130 | `EXISTE_PARCIAL` | Cola persistente, recuperación de trabajos, salud, backup/restore y controles de continuidad existen. Modo manual/offline y simulacro de estación deben ejercitarse en el ambiente operativo. |
| 114. Pantallas de cocina y estaciones | CU-1131–CU-1140 | `EXISTE_VALIDADO` | Pantalla por estación, tareas, prioridad, incidencia, transferencia lógica y tiempos están cubiertos. |
| 115. Oficio de barista | CU-1141–CU-1150 | `FALTA_POSTERGABLE` | Son checklists/calibración operativa útiles, no reglas transaccionales actuales. |
| 116. Estación de bebidas frías | CU-1151–CU-1160 | `FALTA_POSTERGABLE` | Requiere lotes de bases, sanitización y par stock específicos de estación. |
| 117. Gestión de cocina de alimentos | CU-1161–CU-1170 | `FALTA_POSTERGABLE` | Receta y lote existen; temperaturas, mise en place, aceite y conservación segura requieren módulo HACCP. |
| 118. Administración de empaques | CU-1171–CU-1180 | `EXISTE_PARCIAL` | Pedido conoce modalidad; catálogo, lotes y sustitución de empaques no están modelados. |
| 119. Servicio especializado de alérgenos | CU-1181–CU-1190 | `EXISTE_VALIDADO` + `DEPENDENCIA_OPERATIVA` | Checkout diferencia alergia, intolerancia y preferencia; una alergia exige detalle y aviso de contacto cruzado. Administración controla aceptación, preparación, sellado o incidente crítico con evidencia. La capacidad física de atenderla la decide la sucursal. |
| 120. Nutrición y declaraciones | CU-1191–CU-1200 | `EXISTE_PARCIAL` | Hay expediente por porción, fuente HTTPS, verificador, cafeína, deltas de variante/modificador e instantánea. Sigue parcial deliberadamente: no hay valores reales cargados y el sistema muestra faltantes en lugar de inventarlos. |
| 121. Pronóstico de demanda | CU-1201–CU-1210 | `FALTA_POSTERGABLE` | Requiere suficiente historia, clima/eventos y medición de error antes de automatizar. |
| 122. Pronóstico de carga laboral | CU-1211–CU-1220 | `FALTA_POSTERGABLE` | No hay horarios/tiempos históricos maduros para estimar personal con seguridad. |
| 123. Programación de personal | CU-1221–CU-1230 | `FALTA_POSTERGABLE` | Es valiosa al crecer, pero implica disponibilidad y legislación laboral local. |
| 124. Asistencia y nómina | CU-1231–CU-1240 | `NO_APLICA` | MokaLab no pretende ser sistema de nómina; conviene integrar uno especializado. |
| 125. Propinas | CU-1241–CU-1250 | `EXISTE_PARCIAL` | Propina del cliente se calcula; distribución laboral, nómina, impuestos y disputas no. |
| 126. Desempeño del empleado | CU-1251–CU-1260 | `FALTA_POSTERGABLE` | Es RR. HH. avanzado y puede inducir métricas inseguras si se implementa sin política. |
| 127. Reclutamiento | CU-1261–CU-1270 | `NO_APLICA` | Un ATS no es necesario para completar la operación de cafetería. |
| 128. Seguridad laboral | CU-1271–CU-1280 | `FALTA_POSTERGABLE` | Debe existir como política operativa; digitalizarlo requiere responsables y cumplimiento local. |
| 129. Relaciones laborales | CU-1281–CU-1290 | `NO_APLICA` | Es administración laboral/sindical especializada, no una función del sistema transaccional. |
| 130. Comunicación interna | CU-1291–CU-1300 | `FALTA_POSTERGABLE` | Avisos operativos aportarían valor, pero no bloquean pedidos, caja o inventario. |
| 131. Telemetría de equipos | CU-1301–CU-1310 | `NO_APLICA` | No hay sensores, firmware ni máquinas conectadas. |
| 132. Planeación de mantenimiento | CU-1311–CU-1320 | `FALTA_POSTERGABLE` | Puede añadirse sobre un futuro inventario de activos; hoy no existe ese maestro. |
| 133. Servicios públicos | CU-1321–CU-1330 | `FALTA_POSTERGABLE` | Medidores, contratos y tarifas son una expansión de sostenibilidad/facilities. |
| 134. Limpieza operativa | CU-1331–CU-1340 | `FALTA_POSTERGABLE` | Los checklists son útiles, pero requieren químicos, evidencia y supervisión definidos por operación. |
| 135. Verificación sanitaria | CU-1341–CU-1350 | `FALTA_POSTERGABLE` | Es relevante, pero no debe fingirse sin límites críticos, instrumentos y responsables reales. |
| 136. Apertura detallada de tienda | CU-1351–CU-1360 | `FALTA_POSTERGABLE` | Caja/salud existen; alarma, equipos, calibración y reunión necesitan checklist operativo. |
| 137. Cierre detallado de tienda | CU-1361–CU-1370 | `FALTA_POSTERGABLE` | Caja y pedidos cubren parte; alimentos, equipos, llaves y alarma requieren implementación física. |
| 138. Continuidad operativa | CU-1371–CU-1380 | `EXISTE_PARCIAL` | Backup/restauración aislada, cifrado CMS, espejo/retención y controles de RTO, manual y simulacro están implementados. Certificado, programador, ubicación externa y ejercicio humano dependen del despliegue. |
| 139. Respuesta a emergencias | CU-1381–CU-1390 | `NO_APLICA` | Son procedimientos humanos/locales; la app puede enlazarlos, no reemplazarlos. |
| 140. Inmuebles y arrendamientos | CU-1391–CU-1400 | `NO_APLICA` | Es gestión inmobiliaria y contractual ajena a la cafetería operativa. |
| 141. Maestro de ingredientes | CU-1401–CU-1410 | `EXISTE_PARCIAL` | Ingrediente, unidad, proveedor, alérgeno/lote existen; especificaciones, vida abierta y sustituto formal faltan. |
| 142. Reposición de inventario | CU-1411–CU-1420 | `FALTA_POSTERGABLE` | Mínimos existen; propuesta automática requiere demanda, tránsito, empaque y capacidad. |
| 143. Conteo físico | CU-1421–CU-1430 | `EXISTE_VALIDADO` | Conteo, diferencia, ajuste, autorización y kardex están presentes; zonas ciegas son mejora. |
| 144. Lotes y caducidades | CU-1431–CU-1440 | `EXISTE_VALIDADO` | Lotes, caducidad, FEFO, reserva, cuarentena y trazabilidad están modelados. |
| 145. Merma y variación | CU-1441–CU-1450 | `EXISTE_VALIDADO` | Tipos de merma, cantidad, costo, actor y auditoría existen; analítica de patrones puede crecer. |
| 146. Abastecimiento estratégico | CU-1451–CU-1460 | `FALTA_POSTERGABLE` | Requiere escala, gasto histórico y comité; compras operativas ya cubren el negocio actual. |
| 147. Contratos de proveedores | CU-1461–CU-1470 | `FALTA_POSTERGABLE` | Proveedor y orden existen; documentos legales, firma, SLA y penalización son otra capa. |
| 148. Recepción de mercancías | CU-1471–CU-1480 | `EXISTE_VALIDADO` | Orden, línea, cantidad, costo, lote, caducidad, documento, aceptación y movimiento están cubiertos. |
| 149. Operación de almacén | CU-1481–CU-1490 | `FALTA_POSTERGABLE` | MokaLab maneja lotes por sucursal, no ubicaciones/pasillos/escaneo de almacén. |
| 150. Distribución a sucursales | CU-1491–CU-1500 | `EXISTE_PARCIAL` | Transferencia, líneas, envío y recepción existen; picking, carga y documentación logística faltan. |
| 151. Flota de transporte | CU-1501–CU-1510 | `NO_APLICA` | No existe flota propia ni gestión de combustible/mantenimiento vial. |
| 152. Logística inversa | CU-1511–CU-1520 | `NO_APLICA` | Sin activos retornables ni centro logístico, no hay proceso que digitalizar. |
| 153. Interrupciones de suministro | CU-1521–CU-1530 | `FALTA_POSTERGABLE` | Agotados/pausas existen; proveedor alterno, racionamiento y reformulación requieren gobierno adicional. |
| 154. Retiro de producto | CU-1531–CU-1540 | `EXISTE_VALIDADO` + `DEPENDENCIA_OPERATIVA` | Borrador, activación, locks, cuarentena masiva, conciliación, disposición, causa raíz, acción correctiva y cierre están probados en MySQL. Aviso a proveedor/autoridad usa datos y canales externos. |
| 155. Calidad de proveedores | CU-1541–CU-1550 | `FALTA_POSTERGABLE` | Incidencia de recepción puede iniciar la base; scorecard y acciones correctivas requieren volumen real. |
| 156. Compra de café verde | CU-1551–CU-1560 | `NO_APLICA` | MokaLab no importa ni contrata café verde. |
| 157. Producción de tostado | CU-1561–CU-1570 | `NO_APLICA` | No existe tostadora ni orden de producción industrial. |
| 158. Laboratorio sensorial | CU-1571–CU-1580 | `NO_APLICA` | No hay panel, muestras ni liberación sensorial de lotes. |
| 159. Fabricación de empaques | CU-1581–CU-1590 | `NO_APLICA` | MokaLab compra empaques; no los fabrica. |
| 160. Venta mayorista de café | CU-1591–CU-1600 | `NO_APLICA` | Es CRM/crédito B2B mayorista, distinto a la tienda actual. |
| 161. Venta de franquicias | CU-1601–CU-1610 | `NO_APLICA` | No hay oferta ni proceso legal de franquicia. |
| 162. Incorporación del franquiciatario | CU-1611–CU-1620 | `NO_APLICA` | Depende de un modelo de franquicia inexistente. |
| 163. Selección de sitios | CU-1621–CU-1630 | `NO_APLICA` | Es planeación inmobiliaria corporativa, no operación diaria. |
| 164. Proyecto de construcción | CU-1631–CU-1640 | `NO_APLICA` | Requiere gestión de obra, permisos y contratistas. |
| 165. Preapertura | CU-1641–CU-1650 | `FALTA_POSTERGABLE` | Puede convertirse en plantilla para clientes futuros, pero no bloquea la sucursal ya configurada. |
| 166. Cumplimiento de franquicia | CU-1651–CU-1660 | `NO_APLICA` | No existe contrato ni auditoría de franquiciatarios. |
| 167. Finanzas de franquicia | CU-1661–CU-1670 | `NO_APLICA` | Regalías, publicidad y mora no corresponden al negocio actual. |
| 168. Operación multiunidad | CU-1671–CU-1680 | `EXISTE_PARCIAL` | Sucursales, transferencias y filtros existen; distritos, equipos móviles y comparación normalizada faltan. |
| 169. Franquicia maestra internacional | CU-1681–CU-1690 | `NO_APLICA` | Es gobierno internacional de franquicia, fuera del alcance. |
| 170. Ubicaciones licenciadas | CU-1691–CU-1700 | `NO_APLICA` | No hay hotel/aeropuerto/anfitrión ni contrato de licencia. |
| 171. Planeación de marketing | CU-1701–CU-1710 | `FALTA_POSTERGABLE` | Promociones existen; presupuesto, medios, grupos control y atribución no. |
| 172. Ejecución de campañas | CU-1711–CU-1720 | `FALTA_POSTERGABLE` | Requiere CRM, activos, audiencias, gasto y legal; no debe mezclarse con promociones operativas. |
| 173. Redes sociales y comunidad | CU-1721–CU-1730 | `FALTA_POSTERGABLE` | Es gestión de redes externas y crisis, mejor integrada con herramientas especializadas. |
| 174. Personalización CRM | CU-1731–CU-1740 | `FALTA_POSTERGABLE` | Faltan consentimiento específico, cohortes y experimentación para recomendar sin perfilar indebidamente. |
| 175. Gestión de reputación | CU-1741–CU-1750 | `EXISTE_PARCIAL` | Reseñas internas y moderación existen; agregadores, respuesta pública y fraude externo no. |
| 176. Alianzas y marcas compartidas | CU-1751–CU-1760 | `FALTA_POSTERGABLE` | Sólo aporta cuando exista una alianza contractual real. |
| 177. Gobierno de marca | CU-1761–CU-1770 | `FALTA_POSTERGABLE` | El estilo Apple Glass existe, pero biblioteca, licencias y aprobación de marca no son motor de cafetería. |
| 178. Lanzamientos estacionales | CU-1771–CU-1780 | `EXISTE_PARCIAL` | Productos/promociones tienen vigencia; asignación especial, capacitación y retiro coordinado faltan. |
| 179. Lanzamientos de mercancía | CU-1781–CU-1790 | `FALTA_POSTERGABLE` | Depende primero de inventario retail, preventa, antifraude y envíos. |
| 180. Experiencias premium | CU-1791–CU-1800 | `FALTA_POSTERGABLE` | Es una línea futura de eventos/experiencias, no requisito de compra cotidiana. |
| 181. Gestión de carbono | CU-1801–CU-1810 | `FALTA_POSTERGABLE` | Requiere metodología, factores y datos externos antes de publicar cifras. |
| 182. Administración del agua | CU-1811–CU-1820 | `FALTA_POSTERGABLE` | Sin medidores ni procesos instrumentados, automatizar daría precisión falsa. |
| 183. Administración de energía | CU-1821–CU-1830 | `FALTA_POSTERGABLE` | Necesita telemetría/facturas y normalización por clima. |
| 184. Administración de residuos | CU-1831–CU-1840 | `FALTA_POSTERGABLE` | Requiere pesaje, gestores y evidencia de destino real. |
| 185. Sistemas de reutilización | CU-1841–CU-1850 | `FALTA_POSTERGABLE` | Depende de red de envases, depósitos, lavado y balance de inventario. |
| 186. Donación de alimentos | CU-1851–CU-1860 | `FALTA_POSTERGABLE` | Debe implementarse con seguridad, socio real, temperatura y responsabilidad legal. |
| 187. Abastecimiento ético | CU-1861–CU-1870 | `FALTA_POSTERGABLE` | Requiere evidencia/auditoría de proveedores; una simple casilla sería engañosa. |
| 188. Impacto comunitario | CU-1871–CU-1880 | `FALTA_POSTERGABLE` | Sólo debe medirse cuando haya programas y socios reales. |
| 189. Gobierno de accesibilidad | CU-1881–CU-1890 | `EXISTE_PARCIAL` | Controles con responsable, frecuencia, vencimiento y evidencia ya existen y las vistas responsive fueron verificadas. Auditoría con tecnologías asistivas y usuarios reales permanece como evidencia operativa. |
| 190. Derechos de privacidad | CU-1891–CU-1900 | `EXISTE_PARCIAL` | Exportación, corrección y baja existen; portal de solicitudes, plazos y propagación a terceros faltan. |
| 191. Ciberseguridad | CU-1901–CU-1910 | `EXISTE_PARCIAL` | CSP, HSTS, proxy explícito, firma binaria, S3, rate limit persistente, MFA, auditoría, métricas protegidas, backup cifrado y npm audit están implementados. Recolector externo y simulacro formal pertenecen al ambiente objetivo. |
| 192. Operaciones antifraude | CU-1911–CU-1920 | `FALTA_POSTERGABLE` | Límites e idempotencia reducen abuso, pero un motor antifraude necesita volumen, señales y revisión humana. |
| 193. Cumplimiento regulatorio | CU-1921–CU-1930 | `EXISTE_PARCIAL` | El registro vivo modela obligaciones, responsable, frecuencia, vencimiento, evidencia, capacitación e inspección. Jurisdicción, permisos, impuestos y aprobación legal sólo pueden definirlos el comprador y sus asesores. |
| 194. Sistema de gestión alimentaria | CU-1931–CU-1940 | `FALTA_POSTERGABLE` | Es necesario para operación certificada, pero exige plan HACCP real, instrumentos y responsables. |
| 195. Gobierno corporativo | CU-1941–CU-1950 | `NO_APLICA` | Consejo, comité y partes relacionadas pertenecen a una organización mayor; controles de permisos ya cubren lo básico. |
| 196. Analítica empresarial | CU-1951–CU-1960 | `EXISTE_PARCIAL` | KPIs, periodos y exportación existen; presupuesto, cohortes, linaje y calidad formal faltan. |
| 197. Ingeniería y calidad de datos | CU-1961–CU-1970 | `FALTA_POSTERGABLE` + `DEUDA_TECNICA` | Una sola MySQL simplifica hoy; al integrar terceros hará falta contrato, linaje, conciliación y reproceso. |
| 198. Experimentación | CU-1971–CU-1980 | `FALTA_POSTERGABLE` | No debe agregarse A/B testing sin métricas, muestra, privacidad y guardas de daño. |
| 199. IA y automatización responsable | CU-1981–CU-1990 | `NO_APLICA` | No existe modelo de IA en el producto; añadirlo sin necesidad demostrada aumentaría riesgo y costo. |
| 200. Portafolio, cierre y salida | CU-1991–CU-2000 | `FALTA_POSTERGABLE` | Multi-sucursal futura necesitará cierre y migración; hoy archivado y retención cubren parcialmente la salida básica. |

## Regla de uso

- `EXISTE_VALIDADO`: conservar y proteger con regresión.
- `EXISTE_PARCIAL`: ampliar el motor existente, no reconstruirlo.
- `FALTA_PRIORITARIO`: entra al roadmap después de cerrar las fuentes de verdad y dependencias externas.
- `FALTA_POSTERGABLE`: conservar como opción comercial futura; no implementarlo sin decidir el modelo de negocio.
- `NO_APLICA`: excluir del alcance actual y reevaluar sólo si aparece el actor, hardware, contrato o canal correspondiente.
- `BLOQUEADO_EXTERNO`: separar código terminado de activación/validación del proveedor.
- `DEPENDENCIA_OPERATIVA`: el flujo de software está probado, pero la acción física, legal o humana debe ejecutarse y documentarse en un negocio real.
