"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "@/lib/supabase/server";
import { telegramDestination } from "./notifications";

export async function saveTelegramPreferences(form: FormData) {
  const session = await getSessionUser();
  if (!session) return { error: "Sesi berakhir. Masuk kembali ke AutoApply." };
  const enabled = form.get("enabled") === "on";
  if (enabled && !telegramDestination(session.user)) return { error: "Bot Telegram belum dikonfigurasi untuk akun ini." };
  const threshold = z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(1).max(100)).safeParse(form.get("minimum_score"));
  if (!threshold.success) return { error: "Masukkan skor minimum antara 1 dan 100." };
  const { error } = await session.supabase.from("telegram_preferences").upsert({
    user_id: session.user.id, enabled, minimum_score: threshold.data,
  });
  if (error) return { error: "Pengaturan Telegram belum bisa disimpan." };
  revalidatePath("/pengaturan");
  return { success: true };
}
