import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";

const connectionString = String(process.env.DATABASE_URL || "").trim();
if (!connectionString) throw new Error("DATABASE_URL debe contener la conexión PostgreSQL de Supabase.");

// DATABASE_URL usa el pooler de sesión de Supabase para la aplicación. Las
// migraciones usan DIRECT_DATABASE_URL desde prisma.config.ts.
const adapter = new PrismaPg({ connectionString });

export const prisma = new PrismaClient({
  adapter,
  transactionOptions: {
    maxWait: 15000,
    timeout: 30000,
  },
});

export async function disconnectDatabase() {
  await prisma.$disconnect();
}
