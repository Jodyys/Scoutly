"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/supabase/server";
import { normalizeWhatsAppNumber } from "./links";

export async function saveWhatsAppPreferences(form: FormData) {
  const session = await getSessionUser();
  if (!session) return { error: "Sesi berakhir. Masuk kembali ke AutoApply." };
  const raw = form.get("phone");
  const enabled = form.get("enabled") === "on";
  const text = typeof raw === "string" ? raw.trim() : "";
  const phone = text.length <= 32 ? normalizeWhatsAppNumber(text) : null;
  if (enabled && !phone) return { error: "Masukkan nomor WhatsApp yang valid dengan format 08… atau +62…" };
  const { error } = await session.supabase.from("whatsapp_preferences").upsert({ user_id: session.user.id, enabled, phone });
  if (error) return { error: "Pengaturan WhatsApp belum bisa disimpan." };
  revalidatePath("/pengaturan");
  revalidatePath("/dashboard");
  revalidatePath("/lamaran/[id]", "page");
  return { success: true };
}
