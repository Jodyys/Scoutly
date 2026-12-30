import type { SupabaseClient } from "@supabase/supabase-js";

export function findResume(supabase: SupabaseClient, userId: string, id: string) {
  return supabase.from("resumes").select("id, file_path, file_name").eq("id", id).eq("user_id", userId).maybeSingle();
}

export type Resume = { id: string; label: string; file_name: string; file_size: number; is_default: boolean; uploaded_at: string };
