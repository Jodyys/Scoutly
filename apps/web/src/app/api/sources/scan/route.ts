import { timingSafeEqual } from "node:crypto";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import type { JobSourceRow } from "@/features/sources/schema";
import { runDueScansForAllUsers, runSourceScan } from "@/features/sources/service";

export const dynamic = "force-dynamic";

function isValidCronBearer(request: Request): boolean {
  const secret = process.env.SCOUTLY_CRON_SECRET?.trim();
  if (!secret || secret.length < 16) return false;
  const auth = request.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return false;
  const token = auth.slice(7).trim();
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (isValidCronBearer(request)) {
    const summaries = await runDueScansForAllUsers();
    return Response.json(
      { ok: true, mode: "scheduled", scanned: summaries.length, summaries },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  }

  const session = await getSessionUser();
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const { rows } = await query<JobSourceRow>(
    `select * from public.job_sources where user_id = $1 and enabled = true and kind in ('rss', 'api') order by name asc`,
    [session.user.id],
  );

  const summaries = [];
  for (const source of rows) {
    summaries.push(await runSourceScan(session.user, source));
  }

  return Response.json(
    { ok: true, mode: "manual", scanned: summaries.length, summaries },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
