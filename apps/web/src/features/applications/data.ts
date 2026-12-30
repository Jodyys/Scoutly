import { jobId, todayInIndonesia } from "@/features/jobs/schema";
import { requireUser } from "@/lib/auth";
import { pgErrorCode, query } from "@/lib/db";
import type { ApplicationFilters, Status } from "./schema";

export const applicationPageSize = 12;
export type ApplicationRow = { id: string; job_id: string; title: string | null; company: string | null; status: Status; applied_at: string | null; follow_up_at: string | null };
export type TrackerRecord = Pick<ApplicationRow, "id" | "job_id" | "status" | "applied_at" | "follow_up_at"> & {
  resume_id: string | null; notes: string | null; updated_at: string;
  job: { title: string | null; company: string | null };
};
export type StatusEvent = { id: string; old_status: Status | null; new_status: Status; created_at: string };

export async function listApplications(filters: ApplicationFilters) {
  const { user } = await requireUser();
  const offset = (filters.halaman - 1) * applicationPageSize;
  const params = [user.id, filters.q || null, filters.status || null, filters.dari || null, filters.sampai || null];
  try {
    const [rowsRes, countRes] = await Promise.all([
      query<ApplicationRow>(
        `select id, job_id, title, company, status, applied_at, follow_up_at
         from public.search_applications($1, $2, $3::public.application_status, $4::date, $5::date)
         order by updated_at desc, id desc
         limit $6 offset $7`,
        [...params, applicationPageSize, offset],
      ),
      query<{ total: number }>(
        "select count(*)::bigint as total from public.search_applications($1, $2, $3::public.application_status, $4::date, $5::date)",
        params,
      ),
    ]);
    return { rows: rowsRes.rows, error: null, count: countRes.rows[0]?.total ?? 0 };
  } catch (error) {
    return { rows: [] as ApplicationRow[], error: { code: pgErrorCode(error) }, count: 0 };
  }
}

export async function existingApplication(id: string) {
  const { user } = await requireUser();
  try {
    const { rows } = await query<{ id: string }>(
      "select id from public.applications where job_id = $1 and user_id = $2 limit 1",
      [id, user.id],
    );
    return { data: rows[0] ?? null, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export async function getTrackerRecord(id: string) {
  const { user } = await requireUser();
  if (!jobId.safeParse(id).success) return { record: null, error: false };
  try {
    const { rows } = await query<{
      id: string; job_id: string; resume_id: string | null; status: Status;
      applied_at: string | null; follow_up_at: string | null; notes: string | null; updated_at: string;
      job_title: string | null; job_company: string | null;
    }>(
      `select a.id, a.job_id, a.resume_id, a.status, a.applied_at, a.follow_up_at, a.notes, a.updated_at,
              j.title as job_title, j.company as job_company
       from public.applications a
       join public.jobs j on (j.user_id, j.id) = (a.user_id, a.job_id)
       where a.id = $1 and a.user_id = $2
       limit 1`,
      [id, user.id],
    );
    const row = rows[0];
    if (!row) return { record: null, error: false };
    const record: TrackerRecord = {
      id: row.id, job_id: row.job_id, resume_id: row.resume_id, status: row.status,
      applied_at: row.applied_at, follow_up_at: row.follow_up_at, notes: row.notes, updated_at: row.updated_at,
      job: { title: row.job_title, company: row.job_company },
    };
    return { record, error: false };
  } catch {
    return { record: null, error: true };
  }
}

export async function applicationEvents(id: string) {
  const { user } = await requireUser();
  try {
    const { rows } = await query<StatusEvent>(
      `select id, old_status, new_status, created_at
       from public.application_events
       where application_id = $1 and user_id = $2
       order by created_at desc, id desc`,
      [id, user.id],
    );
    return rows;
  } catch {
    return null;
  }
}

export async function resumeOptions() {
  const { user } = await requireUser();
  try {
    const { rows } = await query<{ id: string; label: string; is_default: boolean }>(
      "select id, label, is_default from public.resumes where user_id = $1 order by is_default desc, uploaded_at desc",
      [user.id],
    );
    return rows;
  } catch {
    return null;
  }
}

export type TrackerDashboard = {
  ready: number; applied: number; interview: number; offers: number;
  followups: { id: string; title: string | null; company: string | null; follow_up_at: string }[];
  recent: { id: string; application_id: string; title: string | null; new_status: Status; created_at: string }[];
};

export async function applicationDashboard() {
  const { user } = await requireUser();
  const due = new Date(`${todayInIndonesia()}T00:00:00Z`);
  due.setUTCDate(due.getUTCDate() + 7);
  try {
    const { rows } = await query<{ dashboard: TrackerDashboard }>(
      "select public.application_dashboard($1, $2::date) as dashboard",
      [user.id, due.toISOString().slice(0, 10)],
    );
    return rows[0]?.dashboard ?? null;
  } catch {
    return null;
  }
}

const activityDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
export const formatActivityDate = (iso: string) => activityDate.format(new Date(iso));
