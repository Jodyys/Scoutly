import { getSessionUser } from "@/lib/supabase/server";
import { demoPath, demoRequestOrigin, extensionDraft, readDemoJson, takeSaveSlot } from "@/features/extension/demo-request";
import { emptyJob, jobSchema, jobValues } from "@/features/jobs/schema";
import { createJob, refreshJob } from "@/features/jobs/write";

const noStore = { "Cache-Control": "private, no-store" };
function fail(status: number) {
  return Response.json({ ok: false }, { status, headers: status === 429 ? { ...noStore, "Retry-After": "60" } : noStore });
}

export async function GET(request: Request) {
  if (!demoRequestOrigin(request)) return fail(403);
  if (!await getSessionUser()) return fail(401);
  return Response.json({ ok: true }, { headers: noStore });
}

export async function POST(request: Request) {
  const origin = demoRequestOrigin(request);
  if (!origin) return fail(403);
  const session = await getSessionUser();
  if (!session) return fail(401);
  if (!takeSaveSlot(session.user.id)) return fail(429);
  const payload = await readDemoJson(request);
  if ("error" in payload) return fail(payload.error);
  const preview = extensionDraft.safeParse(payload.body);
  if (!preview.success) return fail(400);

  const job = jobSchema.safeParse({ ...emptyJob(), ...preview.data, source_url: origin + demoPath });
  if (!job.success) return fail(400);
  const { data, error, telegram } = await createJob(session.supabase, session.user, jobValues(job.data), false);
  if (error?.code === "23505") return fail(409);
  if (error || !data) return fail(503);
  refreshJob(data.id);
  return Response.json({ id: data.id, telegram }, { status: 201, headers: noStore });
}
