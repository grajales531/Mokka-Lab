import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Supabase directo se reserva para migraciones, pg_dump y mantenimiento.
    url: env("DIRECT_DATABASE_URL"),
  },
});
