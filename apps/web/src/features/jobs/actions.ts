"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/lib/supabase/server";
import { emptyJob, jobId, jobSchema, jobValues, type JobDraft } from "./schema";
import { createJob, refreshJob } from "./write";

export type JobFormState = { error?: string; field?: string; draft?: JobDraft; marked?: boolean };
type JobMutation = { error: string } | { success: string };
const expired = { error: "Sesi berakhir. Masuk kembali ke AutoApply." };
const unavailable = { error: "Lowongan sudah berubah atau tidak tersedia. Muat ulang halaman." };
const duplicate = "Lowongan dengan tautan atau kombinasi judul, perusahaan, dan lokasi yang sama sudah ada di Job Inbox.";
const revision = z.iso.datetime({ offset: true });

export async function saveJob(id: string | null, _state: JobFormState, form: FormData): Promise<JobFormState> {
  const session = await getSessionUser();
  if (!session) return expired;
  if (id !== null && !jobId.safeParse(id).success) return unavailable;

  const draft = emptyJob();
  for (const field of Object.keys(draft) as (keyof JobDraft)[]) {
    const value = form.get(field);
    draft[field] = typeof value === "string" ? value : "";
  }
  const marked = form.get("is_saved") === "on";
  const parsed = jobSchema.safeParse(draft);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.message, field: issue.path[0]?.toString(), draft, marked };
  }

  const { supabase, user } = session;
  const values = jobValues(parsed.data);
  const version = revision.safeParse(form.get("revision"));
  if (id && !version.success) return { ...unavailable, draft, marked };

  const { data, error, telegram } = id
    ? { ...await supabase.from("jobs").update(values).eq("id", id).eq("user_id", user.id).eq("updated_at", version.data).select("id").maybeSingle(), telegram: undefined }
    : await createJob(supabase, user, values, marked);
  if (error) return { error: error.code === "23505" ? duplicate : "Lowongan belum bisa disimpan. Coba lagi.", draft, marked };
  if (!data) return { ...unavailable, draft, marked };

  refreshJob(data.id);
  const result = new URLSearchParams({ hasil: id ? "diubah" : "ditambah" });
  if (telegram) result.set("telegram", telegram);
  redirect(`/lowongan/${data.id}?${result}`);
}

export async function bookmarkJob(id: string, saved: boolean): Promise<JobMutation> {
  const session = await getSessionUser();
  if (!session) return expired;
  if (!jobId.safeParse(id).success || typeof saved !== "boolean") return unavailable;

  const { data, error } = await session.supabase.from("jobs").update({ is_saved: saved })
    .eq("id", id).eq("user_id", session.user.id).select("id").maybeSingle();
  if (error) return { error: "Penanda lowongan belum bisa diubah." };
  if (!data) return unavailable;
  refreshJob(id);
  return { success: saved ? "Lowongan ditandai." : "Tanda lowongan dihapus." };
}

export async function deleteJob(id: string, updatedAt: string): Promise<JobMutation> {
  const session = await getSessionUser();
  if (!session) return expired;
  if (!jobId.safeParse(id).success || !revision.safeParse(updatedAt).success) return unavailable;

  const { data, error } = await session.supabase.from("jobs").delete()
    .eq("id", id).eq("user_id", session.user.id).eq("updated_at", updatedAt).select("id").maybeSingle();
  if (error?.code === "23503") return { error: "Hapus catatan lamaran yang tertaut dari tracker sebelum menghapus lowongan ini." };
  if (error) return { error: "Lowongan belum bisa dihapus." };
  if (!data) return unavailable;
  refreshJob(id);
  return { success: "Lowongan dihapus." };
}
