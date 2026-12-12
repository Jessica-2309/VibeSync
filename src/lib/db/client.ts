import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/config/env";

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
};

export class DatabaseConfigurationError extends Error {
  constructor() {
    super("DATABASE_URL must be set before accessing the database.");
    this.name = "DatabaseConfigurationError";
  }
}

export function getDatabaseClient(): PrismaClient {
  if (!env.DATABASE_URL) {
    throw new DatabaseConfigurationError();
  }

  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
    });
  }

  return globalForPrisma.prisma;
}
