"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { telegramDestination } from "@/features/telegram/notifications";

export type ClearLogTarget = "system" | "llm" | "telegram" | "all";

export async function clearLogsAction(target: ClearLogTarget): Promise<{ ok?: boolean; error?: string }> {
  const { user } = await requireUser();

  try {
    if (target === "system" || target === "all") {
      await query(`delete from public.system_events where user_id = $1`, [user.id]);
    }
    if (target === "llm" || target === "all") {
      await query(`delete from public.llm_requests where user_id = $1`, [user.id]);
    }
    if (target === "telegram" || target === "all") {
      const dest = telegramDestination(user);
      if (dest) {
        await query(`delete from public.telegram_events where chat_id = $1`, [dest.chatId]);
      }
    }

    revalidatePath("/logs");
    revalidatePath("/pengaturan");
    return { ok: true };
  } catch {
    return { error: "Gagal menghapus log. Coba lagi." };
  }
}
