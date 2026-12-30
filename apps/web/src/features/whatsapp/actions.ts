"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { normalizeWhatsAppNumber } from "./links";

export async function saveWhatsAppPreferences(form: FormData) {
  const session = await getSessionUser();
  if (!session) return { error: "Sesi berakhir. Masuk kembali ke Scoutly." };
  const raw = form.get("phone");
  const enabled = form.get("enabled") === "on";
  const text = typeof raw === "string" ? raw.trim() : "";
  const phone = text.length <= 32 ? normalizeWhatsAppNumber(text) : null;
  if (enabled && !phone) return { error: "Masukkan nomor WhatsApp yang valid dengan format 08… atau +62…" };
  try {
    await query(
      `insert into public.whatsapp_preferences (user_id, enabled, phone)
       values ($1, $2, $3)
       on conflict (user_id) do update set enabled = excluded.enabled, phone = excluded.phone`,
      [session.user.id, enabled, phone],
    );
    revalidatePath("/pengaturan");
    revalidatePath("/dashboard");
    revalidatePath("/lamaran/[id]", "page");
    return { success: true };
  } catch {
    return { error: "Pengaturan WhatsApp belum bisa disimpan." };
  }
}
