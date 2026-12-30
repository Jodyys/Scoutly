import { getPool } from "@/lib/db";
import { getStorageDir } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const pool = getPool();
  if (!pool) {
    return Response.json(
      { status: "degraded", database: "unconfigured", storage: getStorageDir(), timestamp: new Date().toISOString() },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  try {
    await pool.query("select 1");
    return Response.json(
      { status: "ok", database: "connected", timestamp: new Date().toISOString() },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { status: "degraded", database: "unreachable", timestamp: new Date().toISOString() },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
