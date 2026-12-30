"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { pgErrorCode, query } from "@/lib/db";
import { emptyJob, jobId, jobSchema, jobValues, type JobDraft } from "./schema";
import { createJob, refreshJob } from "./write";

export type JobFormState = { error?: string; field?: string; draft?: JobDraft; marked?: boolean };
type JobMutation = { error: string } | { success: string };
const expired = { error: "Sesi berakhir. Masuk kembali ke Scoutly." };
const unavailable = { error: "Lowongan sudah berubah atau tidak tersedia. Muat ulang halaman." };
const duplicate = "Lowongan dengan tautan atau kombinasi judul, perusahaan, dan lokasi yang sama sudah ada di Job Pipeline.";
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

  const { user } = session;
  const values = jobValues(parsed.data);
  const version = revision.safeParse(form.get("revision"));
  if (id && !version.success) return { ...unavailable, draft, marked };

  let savedId: string | null = null;
  let errorCode: string | undefined;
  let telegram: string | undefined;

  if (id) {
    try {
      const { rows } = await query<{ id: string }>(
        `update public.jobs set
          title = $1, company = $2, location = $3, source_name = $4, source_url = $5,
          description = $6, employment_type = $7, work_mode = $8, salary_min = $9, salary_max = $10,
          experience_requirement = $11, date_posted = $12, date_found = $13, notes = $14
         where id = $15 and user_id = $16 and updated_at = $17::timestamptz
         returning id`,
        [
          values.title, values.company, values.location, values.source_name, values.source_url,
          values.description, values.employment_type, values.work_mode, values.salary_min, values.salary_max,
          values.experience_requirement, values.date_posted, values.date_found, values.notes,
          id, user.id, version.data,
        ],
      );
      savedId = rows[0]?.id ?? null;
    } catch (error) {
      errorCode = pgErrorCode(error) ?? "unknown";
    }
  } else {
    const created = await createJob(user, values, marked);
    savedId = created.data?.id ?? null;
    errorCode = created.errorCode;
    telegram = created.telegram;
  }

  if (errorCode) return { error: errorCode === "23505" ? duplicate : "Lowongan belum bisa disimpan. Coba lagi.", draft, marked };
  if (!savedId) return { ...unavailable, draft, marked };

  refreshJob(savedId);
  const result = new URLSearchParams({ hasil: id ? "diubah" : "ditambah" });
  if (telegram) result.set("telegram", telegram);
  redirect(`/lowongan/${savedId}?${result}`);
}

export async function bookmarkJob(id: string, saved: boolean): Promise<JobMutation> {
  const session = await getSessionUser();
  if (!session) return expired;
  if (!jobId.safeParse(id).success || typeof saved !== "boolean") return unavailable;

  try {
    const { rows } = await query<{ id: string }>(
      "update public.jobs set is_saved = $1 where id = $2 and user_id = $3 returning id",
      [saved, id, session.user.id],
    );
    if (!rows[0]) return unavailable;
    refreshJob(id);
    return { success: saved ? "Lowongan ditandai." : "Tanda lowongan dihapus." };
  } catch {
    return { error: "Penanda lowongan belum bisa diubah." };
  }
}

export async function deleteJob(id: string, updatedAt: string): Promise<JobMutation> {
  const session = await getSessionUser();
  if (!session) return expired;
  if (!jobId.safeParse(id).success || !revision.safeParse(updatedAt).success) return unavailable;

  try {
    const { rows } = await query<{ id: string }>(
      "delete from public.jobs where id = $1 and user_id = $2 and updated_at = $3::timestamptz returning id",
      [id, session.user.id, updatedAt],
    );
    if (!rows[0]) return unavailable;
    refreshJob(id);
    return { success: "Lowongan dihapus." };
  } catch (error) {
    if (pgErrorCode(error) === "23503") return { error: "Hapus catatan lamaran yang tertaut dari tracker sebelum menghapus lowongan ini." };
    return { error: "Lowongan belum bisa dihapus." };
  }
}
