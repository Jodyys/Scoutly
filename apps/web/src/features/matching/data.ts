import { cache } from "react";
import { requireUser } from "@/lib/supabase/server";
import { getCandidateProfile } from "@/features/profile/data";
import { versionSchema } from "@/features/profile/schema";
import { defaultPreferences, preferencesSchema } from "./preferences";
import { scoreJob, strongMatchThreshold, type MatchJob } from "./score";

export const getJobPreferences = cache(async () => {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("job_preferences").select("*").eq("user_id", user.id).maybeSingle();
  if (error) return null;
  if (!data) return { preferences: defaultPreferences, revision: null };
  const parsed = preferencesSchema.safeParse(data);
  const revision = versionSchema.safeParse(data.updated_at);
  return parsed.success && revision.success ? { preferences: parsed.data, revision: revision.data } : null;
});

export async function matchDashboardCount() {
  const { supabase, user } = await requireUser();
  const [profile, options] = await Promise.all([getCandidateProfile(), getJobPreferences()]);
  if ("error" in profile || !options) return null;
  let count = 0;
  let after = "";
  // Keys are immutable and pages bound the private description payload.
  for (;;) {
    const query = supabase.from("jobs").select("id, title, description, location, work_mode, employment_type, experience_requirement, salary_min, salary_max")
      .eq("user_id", user.id).not("description", "is", null).order("id").limit(200);
    if (after) query.gt("id", after);
    const { data, error } = await query;
    if (error) return null;
    const jobs = data as (MatchJob & { id: string })[];
    for (const job of jobs) {
      const { score } = scoreJob(job, options.preferences, profile.profile);
      if (score !== null && score >= strongMatchThreshold) count++;
    }
    if (jobs.length < 200) return count;
    after = jobs[jobs.length - 1].id;
  }
}
