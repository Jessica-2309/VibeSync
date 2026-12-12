import { getDatabaseClient } from "@/lib/db";
import type { DatabaseHealth } from "@/types/database";

export async function inspectDatabaseHealth(): Promise<DatabaseHealth> {
  const [result] = await getDatabaseClient().$queryRaw<
    { databaseName: string; pgvectorVersion: string | null }[]
  >`
    SELECT
      current_database() AS "databaseName",
      (
        SELECT extversion
        FROM pg_extension
        WHERE extname = 'vector'
      ) AS "pgvectorVersion"
  `;

  if (!result) {
    throw new Error("Database health query returned no result.");
  }

  return result;
}

export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  const { databaseName, pgvectorVersion } = await inspectDatabaseHealth();
  if (!pgvectorVersion) {
    throw new Error("The pgvector extension is not installed in this database.");
  }

  return { databaseName, pgvectorVersion };
}
