import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";

export async function getWhatsAppPreferences() {
  const { user } = await requireUser();
  try {
    const { rows } = await query<{ enabled: boolean; phone: string | null }>(
      "select enabled, phone from public.whatsapp_preferences where user_id = $1 limit 1",
      [user.id],
    );
    return rows[0] ?? { enabled: false, phone: null };
  } catch {
    return null;
  }
}
