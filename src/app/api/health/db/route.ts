import { connection, NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/services/database-health-service";

export async function GET() {
  await connection();

  try {
    const database = await checkDatabaseHealth();
    return NextResponse.json({ status: "ok", database });
  } catch (error) {
    console.error("Database health check failed:", error);
    return NextResponse.json(
      { status: "unhealthy", error: "Database or pgvector unavailable." },
      { status: 503 },
    );
  }
}
