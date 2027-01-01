import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getCandidateProfile } from "@/features/profile/data";
import { versionSchema } from "@/features/profile/schema";
import { defaultPreferences, preferencesSchema } from "./preferences";
import { scoreJob, strongMatchThreshold, type MatchJob } from "./score";

export async function getJobPreferencesForUser(userId: string) {
  try {
    const { rows } = await query<Record<string, unknown>>(
      "select * from public.job_preferences where user_id = $1 limit 1",
      [userId],
    );
    const data = rows[0];
    if (!data) return { preferences: defaultPreferences, revision: null };
    const parsed = preferencesSchema.safeParse(data);
    const revision = versionSchema.safeParse(data.updated_at);
    return parsed.success && revision.success ? { preferences: parsed.data, revision: revision.data } : null;
  } catch {
    return null;
  }
}

export const getJobPreferences = cache(async () => {
  const { user } = await requireUser();
  return getJobPreferencesForUser(user.id);
});

export async function matchDashboardCount() {
  const { user } = await requireUser();
  const [profile, options] = await Promise.all([getCandidateProfile(), getJobPreferences()]);
  if ("error" in profile || !options) return null;
  let count = 0;
  let after: string | null = null;

  try {
    for (;;) {
      const result: { rows: (MatchJob & { id: string })[] } = await query<MatchJob & { id: string }>(
        `select id, title, description, location, work_mode, employment_type, experience_requirement, salary_min, salary_max
         from public.jobs
         where user_id = $1 and description is not null and ($2::uuid is null or id > $2::uuid)
         order by id
         limit 200`,
        [user.id, after],
      );
      const jobs = result.rows;
      for (const job of jobs) {
        const { score } = scoreJob(job, options.preferences, profile.profile);
        if (score !== null && score >= strongMatchThreshold) count++;
      }
      if (jobs.length < 200) return count;
      after = jobs[jobs.length - 1].id;
    }
  } catch {
    return null;
  }
}
