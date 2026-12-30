"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { telegramDestination } from "./notifications";

export async function saveTelegramPreferences(form: FormData) {
  const session = await getSessionUser();
  if (!session) return { error: "Sesi berakhir. Masuk kembali ke Scoutly." };
  const enabled = form.get("enabled") === "on";
  if (enabled && !telegramDestination(session.user)) return { error: "Bot Telegram belum dikonfigurasi untuk akun ini." };
  const threshold = z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(1).max(100)).safeParse(form.get("minimum_score"));
  if (!threshold.success) return { error: "Masukkan skor minimum antara 1 dan 100." };
  try {
    await query(
      `insert into public.telegram_preferences (user_id, enabled, minimum_score)
       values ($1, $2, $3)
       on conflict (user_id) do update set enabled = excluded.enabled, minimum_score = excluded.minimum_score`,
      [session.user.id, enabled, threshold.data],
    );
    revalidatePath("/pengaturan");
    return { success: true };
  } catch {
    return { error: "Pengaturan Telegram belum bisa disimpan." };
  }
}
