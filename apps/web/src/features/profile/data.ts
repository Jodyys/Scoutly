import { cache } from "react";
import { requireUser } from "@/lib/supabase/server";
import { savedProfileSchema } from "./schema";

export const getCandidateProfile = cache(async () => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("get_candidate_profile");
  if (error) return { error: true } as const;
  if (data === null) return { profile: null } as const;

  const parsed = savedProfileSchema.safeParse(data);
  return parsed.success ? { profile: parsed.data } as const : { error: true } as const;
});
