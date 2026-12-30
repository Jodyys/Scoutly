import { Pool, types, type QueryResultRow } from "pg";
import { isDatabaseConfigured } from "./env";

// Preserve DATE as YYYY-MM-DD, TIMESTAMPTZ as ISO string, and BIGINT as JS number.
types.setTypeParser(1082, (val) => val);
types.setTypeParser(1184, (val) => new Date(val).toISOString());
types.setTypeParser(20, (val) => Number(val));

const globalForPg = globalThis as unknown as { __scoutlyPool?: Pool };

export function getPool(): Pool | null {
  if (!isDatabaseConfigured()) return null;
  if (!globalForPg.__scoutlyPool) {
    globalForPg.__scoutlyPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return globalForPg.__scoutlyPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]) {
  const pool = getPool();
  if (!pool) throw new Error("DATABASE_URL is not configured");
  return pool.query<T>(text, params);
}

export function pgErrorCode(error: unknown): string | undefined {
  return typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
    ? error.code
    : undefined;
}
