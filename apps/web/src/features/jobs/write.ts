import type { SupabaseClient, User } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { notifyNewJob } from "@/features/telegram/notifications";
import type { jobValues } from "./schema";

export async function createJob(supabase: SupabaseClient, user: User, values: ReturnType<typeof jobValues>, marked: boolean) {
  const { data, error } = await supabase.from("jobs").insert({ ...values, user_id: user.id, is_saved: marked }).select("id").single();
  const telegram = data && !error ? await notifyNewJob(supabase, user, values) : undefined;
  return { data, error, telegram };
}

export function refreshJob(id: string) {
  revalidatePath("/lowongan");
  revalidatePath(`/lowongan/${id}`);
  revalidatePath("/dashboard");
}
