import { requireUser } from "@/lib/auth";
import { pgErrorCode, query } from "@/lib/db";
import { experienceLevel, employmentType, jobId, workMode, type JobDraft, type JobFilters } from "./schema";
import type { z } from "zod";

const summaryColumns = "id, title, company, location, source_name, employment_type, work_mode, is_saved, date_found, created_at";
export const jobPageSize = 12;

export type JobSummary = {
  id: string; title: string | null; company: string | null; location: string | null; source_name: string;
  employment_type: z.infer<typeof employmentType> | null; work_mode: z.infer<typeof workMode> | null;
  is_saved: boolean; date_found: string;
};

export type Job = JobSummary & {
  source_url: string | null; description: string | null; notes: string | null;
  salary_min: number | null; salary_max: number | null;
  experience_requirement: z.infer<typeof experienceLevel> | null;
  date_posted: string | null; updated_at: string;
};

export async function listJobs(filters: JobFilters) {
  const { user } = await requireUser();
  const offset = (filters.halaman - 1) * jobPageSize;
  const params = [
    user.id,
    filters.q || null,
    filters.lokasi || null,
    filters.mode || null,
    filters.tipe || null,
    filters.pengalaman || null,
    filters.gajiMin ? Number(filters.gajiMin) : null,
    filters.gajiMax ? Number(filters.gajiMax) : null,
    filters.view === "saved",
  ];

  try {
    const [rowsRes, countRes] = await Promise.all([
      query<JobSummary>(
        `select ${summaryColumns}
         from public.search_job_inbox($1, $2, $3, $4, $5, $6, $7, $8, $9)
         order by created_at desc, id desc
         limit $10 offset $11`,
        [...params, jobPageSize, offset],
      ),
      query<{ total: number }>(
        "select count(*)::bigint as total from public.search_job_inbox($1, $2, $3, $4, $5, $6, $7, $8, $9)",
        params,
      ),
    ]);
    return { jobs: rowsRes.rows, error: null, count: countRes.rows[0]?.total ?? 0 };
  } catch (error) {
    return { jobs: [] as JobSummary[], error: { code: pgErrorCode(error) }, count: 0 };
  }
}

export async function getJob(id: string) {
  const { user } = await requireUser();
  if (!jobId.safeParse(id).success) return { job: null, error: null };
  try {
    const { rows } = await query<Job>(
      `select ${summaryColumns}, source_url, description, notes, salary_min, salary_max, experience_requirement, date_posted, updated_at
       from public.jobs where id = $1 and user_id = $2 limit 1`,
      [id, user.id],
    );
    return { job: rows[0] ?? null, error: null };
  } catch (error) {
    return { job: null, error };
  }
}

export async function jobDashboard() {
  const { user } = await requireUser();
  try {
    const [counts, recent] = await Promise.all([
      query<{ total: number; saved: number }>(
        "select count(*)::bigint as total, count(*) filter (where is_saved)::bigint as saved from public.jobs where user_id = $1",
        [user.id],
      ),
      query<JobSummary>(
        `select ${summaryColumns} from public.jobs where user_id = $1 order by created_at desc, id desc limit 4`,
        [user.id],
      ),
    ]);
    return { total: counts.rows[0]?.total ?? 0, saved: counts.rows[0]?.saved ?? 0, recent: recent.rows };
  } catch {
    return null;
  }
}

export function draftFromJob(job: Job): JobDraft {
  return {
    title: job.title ?? "", company: job.company ?? "", location: job.location ?? "", source_url: job.source_url ?? "",
    description: job.description ?? "", employment_type: job.employment_type ?? "", work_mode: job.work_mode ?? "",
    salary_min: job.salary_min?.toString() ?? "", salary_max: job.salary_max?.toString() ?? "", experience_requirement: job.experience_requirement ?? "",
    date_posted: job.date_posted ?? "", date_found: job.date_found, notes: job.notes ?? "",
  };
}
