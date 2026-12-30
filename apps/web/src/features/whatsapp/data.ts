import { requireUser } from "@/lib/supabase/server";

export async function getWhatsAppPreferences() {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("whatsapp_preferences").select("enabled, phone").eq("user_id", user.id).maybeSingle();
  return error ? null : data ?? { enabled: false, phone: null };
}
