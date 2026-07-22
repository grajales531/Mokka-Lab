# Migraciones MySQL archivadas

Estas migraciones aplicaron el modelo histórico de MokaLab sobre MySQL 8.4.
Prisma no permite reutilizar archivos de migración entre proveedores: su SQL es
específico de MySQL. Se conservan bajo `prisma/migrations-mysql-archive` para
trazabilidad y para apoyar una importación de datos existente.

La ruta activa `prisma/migrations` pertenece exclusivamente a PostgreSQL y se
inicia con una línea base equivalente al esquema validado antes del corte.
No se deben aplicar archivos de este archivo histórico a Supabase.
