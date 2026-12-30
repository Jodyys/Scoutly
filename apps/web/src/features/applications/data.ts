import { jobId, todayInIndonesia } from "@/features/jobs/schema";
import { requireUser } from "@/lib/supabase/server";
import type { ApplicationFilters, Status } from "./schema";

export const applicationPageSize = 12;
export type ApplicationRow = { id: string; job_id: string; title: string | null; company: string | null; status: Status; applied_at: string | null; follow_up_at: string | null };
export type TrackerRecord = Pick<ApplicationRow, "id" | "job_id" | "status" | "applied_at" | "follow_up_at"> & {
  resume_id: string | null; notes: string | null; updated_at: string;
  job: { title: string | null; company: string | null };
};
export type StatusEvent = { id: string; old_status: Status | null; new_status: Status; created_at: string };

export async function listApplications(filters: ApplicationFilters) {
  const { supabase } = await requireUser();
  const offset = (filters.halaman - 1) * applicationPageSize;
  const { data, error, count } = await supabase.rpc("search_applications", {
    p_query: filters.q || null, p_status: filters.status || null, p_from: filters.dari || null, p_to: filters.sampai || null,
  }, { count: "exact" }).order("updated_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + applicationPageSize - 1);
  return { rows: (data ?? []) as ApplicationRow[], error, count: count ?? 0 };
}

export async function existingApplication(id: string) {
  const { supabase, user } = await requireUser();
  return supabase.from("applications").select("id").eq("job_id", id).eq("user_id", user.id).maybeSingle();
}

export async function getTrackerRecord(id: string) {
  const { supabase, user } = await requireUser();
  if (!jobId.safeParse(id).success) return { record: null, error: false };
  const { data, error } = await supabase.from("applications").select("id, job_id, resume_id, status, applied_at, follow_up_at, notes, updated_at, job:jobs(title, company)")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  return { record: data as unknown as TrackerRecord | null, error: Boolean(error) };
}

export async function applicationEvents(id: string) {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("application_events").select("id, old_status, new_status, created_at")
    .eq("application_id", id).eq("user_id", user.id).order("created_at", { ascending: false }).order("id", { ascending: false });
  return error ? null : data as StatusEvent[];
}

export async function resumeOptions() {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("resumes").select("id, label, is_default").eq("user_id", user.id)
    .order("is_default", { ascending: false }).order("uploaded_at", { ascending: false });
  return error ? null : data;
}

export type TrackerDashboard = {
  ready: number; applied: number; interview: number; offers: number;
  followups: { id: string; title: string | null; company: string | null; follow_up_at: string }[];
  recent: { id: string; application_id: string; title: string | null; new_status: Status; created_at: string }[];
};

export async function applicationDashboard() {
  const { supabase } = await requireUser();
  const due = new Date(`${todayInIndonesia()}T00:00:00Z`);
  due.setUTCDate(due.getUTCDate() + 7);
  const { data, error } = await supabase.rpc("application_dashboard", { p_due: due.toISOString().slice(0, 10) });
  return error ? null : data as TrackerDashboard | null;
}

const activityDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
export const formatActivityDate = (iso: string) => activityDate.format(new Date(iso));
