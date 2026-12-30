import { requireUser } from "@/lib/supabase/server";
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
  const { supabase } = await requireUser();
  const offset = (filters.halaman - 1) * jobPageSize;
  const { data, error, count } = await supabase.rpc("search_job_inbox", {
    p_query: filters.q || null, p_location: filters.lokasi || null, p_work_mode: filters.mode || null,
    p_employment_type: filters.tipe || null, p_experience: filters.pengalaman || null,
    p_salary_min: filters.gajiMin ? Number(filters.gajiMin) : null,
    p_salary_max: filters.gajiMax ? Number(filters.gajiMax) : null,
    p_saved: filters.view === "saved",
  }, { count: "exact" }).select(summaryColumns)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + jobPageSize - 1);

  return { jobs: (data ?? []) as JobSummary[], error, count: count ?? 0 };
}

export async function getJob(id: string) {
  const { supabase, user } = await requireUser();
  if (!jobId.safeParse(id).success) return { job: null, error: null };
  const { data, error } = await supabase.from("jobs")
    .select(`${summaryColumns}, source_url, description, notes, salary_min, salary_max, experience_requirement, date_posted, updated_at`)
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  return { job: data as unknown as Job | null, error };
}

export async function jobDashboard() {
  const { supabase, user } = await requireUser();
  const [all, saved, recent] = await Promise.all([
    supabase.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("jobs").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_saved", true),
    supabase.from("jobs").select(summaryColumns).eq("user_id", user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(4),
  ]);
  if (all.error || saved.error || recent.error) return null;
  return { total: all.count ?? 0, saved: saved.count ?? 0, recent: recent.data as unknown as JobSummary[] };
}

export function draftFromJob(job: Job): JobDraft {
  return {
    title: job.title ?? "", company: job.company ?? "", location: job.location ?? "", source_url: job.source_url ?? "",
    description: job.description ?? "", employment_type: job.employment_type ?? "", work_mode: job.work_mode ?? "",
    salary_min: job.salary_min?.toString() ?? "", salary_max: job.salary_max?.toString() ?? "", experience_requirement: job.experience_requirement ?? "",
    date_posted: job.date_posted ?? "", date_found: job.date_found, notes: job.notes ?? "",
  };
}
