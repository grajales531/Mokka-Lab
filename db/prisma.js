import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client.ts";

export const databaseOptions = {
  host: process.env.DATABASE_HOST || "127.0.0.1",
  port: Number(process.env.DATABASE_PORT || 3306),
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
  connectionLimit: Number(process.env.DATABASE_CONNECTION_LIMIT || 10),
};

const adapter = new PrismaMariaDb(databaseOptions);

export const prisma = new PrismaClient({ adapter });

export async function disconnectDatabase() {
  await prisma.$disconnect();
}
