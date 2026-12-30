"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { pgErrorCode, query } from "@/lib/db";
import { jobId } from "@/features/jobs/schema";
import { versionSchema } from "@/features/profile/schema";
import { applicationSchema } from "./schema";

const expired = { error: "Sesi berakhir. Masuk kembali ke Scoutly." };
const stale = { error: "Lamaran sudah berubah atau tidak tersedia. Muat ulang halaman." };

function refresh(id: string, job: string) {
  revalidatePath("/dashboard");
  revalidatePath("/lamaran");
  revalidatePath(`/lamaran/${id}`);
  revalidatePath(`/lowongan/${job}`);
}

export async function saveApplication(id: string | null, job: string, form: FormData) {
  const session = await getSessionUser();
  if (!session) return expired;
  const revision = versionSchema.safeParse(form.get("revision"));
  if (!jobId.safeParse(job).success || (id && (!jobId.safeParse(id).success || !revision.success))) return stale;
  const validated = applicationSchema.safeParse(Object.fromEntries(form));
  if (!validated.success) return { error: "Periksa pilihan status, tanggal, CV, dan panjang catatan." };
  const { status, resume_id, applied_at, follow_up_at, notes } = validated.data;
  const { user } = session;

  try {
    const res = id
      ? await query<{ id: string; updated_at: string }>(
          `update public.applications
           set status = $1, resume_id = $2, applied_at = $3, follow_up_at = $4, notes = $5
           where user_id = $6 and id = $7 and job_id = $8 and updated_at = $9::timestamptz
           returning id, updated_at`,
          [status, resume_id || null, applied_at || null, follow_up_at || null, notes || null, user.id, id, job, revision.data],
        )
      : await query<{ id: string; updated_at: string }>(
          `insert into public.applications (user_id, job_id, status, resume_id, applied_at, follow_up_at, notes)
           values ($1, $2, $3, $4, $5, $6, $7)
           returning id, updated_at`,
          [user.id, job, status, resume_id || null, applied_at || null, follow_up_at || null, notes || null],
        );
    const data = res.rows[0];
    if (!data) return stale;
    refresh(data.id, job);
    return { id: data.id, revision: data.updated_at };
  } catch (error) {
    const code = pgErrorCode(error);
    if (code === "23503") return { error: "Lowongan atau CV yang dipilih sudah tidak tersedia." };
    if (code === "23505") return { error: "Lowongan ini sudah dicatat. Buka lamaran yang ada dari tracker." };
    return { error: "Lamaran belum dapat disimpan." };
  }
}

export async function deleteApplication(id: string, revision: string) {
  const session = await getSessionUser();
  if (!session) return expired;
  if (!jobId.safeParse(id).success || !versionSchema.safeParse(revision).success) return stale;
  try {
    const { rows } = await query<{ job_id: string }>(
      "delete from public.applications where user_id = $1 and id = $2 and updated_at = $3::timestamptz returning job_id",
      [session.user.id, id, revision],
    );
    if (!rows[0]) return stale;
    refresh(id, rows[0].job_id);
    return { success: true };
  } catch {
    return { error: "Lamaran belum dapat dihapus." };
  }
}
