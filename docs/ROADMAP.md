# Roadmap funcional de Mokka Lab

El roadmap detallado, la comparación de los 45 casos de uso y el plan vigente de migración Supabase/PostgreSQL están en [MIGRACION_SUPABASE_POSTGRESQL.md](./MIGRACION_SUPABASE_POSTGRESQL.md).

## Estado actual

Mokka Lab ya funciona sobre PostgreSQL y ofrece catálogo, carrito, checkout, pedidos, efectivo, tarjeta simulada, cocina, inventario básico, ventas, favoritos, likes, reseñas y sugerencias. Esta es una base funcional, no la conclusión del producto completo.

## Secuencia aprobada

1. F0: normalización, modularización y pruebas.
2. F1: identidad, permisos, auditoría y configuración base.
3. F2: sucursales, catálogo, variantes, modificadores y disponibilidad.
4. F3: compra, pagos reales, pedidos, seguimiento y cancelación.
5. F4: operación, producción, POS y caja.
6. F5: ingredientes, recetas, inventario y compras.
7. F6: promociones, fidelización, repetición, reseñas y participación.
8. F7: entrega, soporte, reembolsos y notificaciones.
9. F8: analítica, privacidad, resiliencia y salida a producción.

Cada fase incluye migración PostgreSQL, seed, autorización, API, interfaz, validaciones, pruebas, auditoría y documentación. Una tabla o una pantalla aislada no constituye un caso de uso terminado.
