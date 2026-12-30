"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/supabase/server";
import { jobId } from "@/features/jobs/schema";
import { versionSchema } from "@/features/profile/schema";
import { applicationSchema } from "./schema";

const expired = { error: "Sesi berakhir. Masuk kembali ke AutoApply." };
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
  const values = { status, resume_id: resume_id || null, applied_at: applied_at || null, follow_up_at: follow_up_at || null, notes: notes || null };
  const { supabase, user } = session;

  const query = id ? supabase.from("applications").update(values).eq("user_id", user.id).eq("id", id).eq("job_id", job).eq("updated_at", revision.data)
    : supabase.from("applications").insert({ ...values, user_id: user.id, job_id: job });
  const { data, error } = await query.select("id, updated_at").maybeSingle();
  if (error?.code === "23503") return { error: "Lowongan atau CV yang dipilih sudah tidak tersedia." };
  if (error?.code === "23505") return { error: "Lowongan ini sudah dicatat. Buka lamaran yang ada dari tracker." };
  if (error) return { error: "Lamaran belum dapat disimpan." };
  if (!data) return stale;
  refresh(data.id, job);
  return { id: data.id, revision: data.updated_at };
}

export async function deleteApplication(id: string, revision: string) {
  const session = await getSessionUser();
  if (!session) return expired;
  if (!jobId.safeParse(id).success || !versionSchema.safeParse(revision).success) return stale;
  const { data, error } = await session.supabase.from("applications").delete()
    .eq("user_id", session.user.id).eq("id", id).eq("updated_at", revision).select("job_id").maybeSingle();
  if (error) return { error: "Lamaran belum dapat dihapus." };
  if (!data) return stale;
  refresh(id, data.job_id);
  return { success: true };
}
