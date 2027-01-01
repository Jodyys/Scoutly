import { cache } from "react";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { savedProfileSchema } from "./schema";

export async function getCandidateProfileForUser(userId: string) {
  try {
    const { rows } = await query<{ profile: unknown }>("select public.get_candidate_profile($1) as profile", [userId]);
    const data = rows[0]?.profile ?? null;
    if (data === null) return { profile: null } as const;
    const parsed = savedProfileSchema.safeParse(data);
    return parsed.success ? { profile: parsed.data } as const : { error: true } as const;
  } catch {
    return { error: true } as const;
  }
}

export const getCandidateProfile = cache(async () => {
  const { user } = await requireUser();
  return getCandidateProfileForUser(user.id);
});
