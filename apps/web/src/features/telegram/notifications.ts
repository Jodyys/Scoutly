import type { SessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import type { jobValues } from "@/features/jobs/schema";
import { getJobPreferences } from "@/features/matching/data";
import { scoreJob, strongMatchThreshold } from "@/features/matching/score";
import { getCandidateProfile } from "@/features/profile/data";

export function telegramDestination(user: SessionUser) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  const owner = process.env.TELEGRAM_ACCOUNT_EMAIL?.trim().toLowerCase();
  if (!token || !/^\d+:[\w-]+$/.test(token) || !chatId || !/^[1-9]\d{0,15}$/.test(chatId)
    || !owner || !user.email_verified_at || user.email.toLowerCase() !== owner) return null;
  return { token, chatId };
}

export async function getTelegramPreferences(userId: string) {
  try {
    const { rows } = await query<{ enabled: boolean; minimum_score: number }>(
      "select enabled, minimum_score from public.telegram_preferences where user_id = $1 limit 1",
      [userId],
    );
    return rows[0] ?? { enabled: false, minimum_score: strongMatchThreshold };
  } catch {
    return null;
  }
}

export async function notifyNewJob(user: SessionUser, job: ReturnType<typeof jobValues>) {
  const destination = telegramDestination(user);
  if (!destination) return;
  try {
    const telegram = await getTelegramPreferences(user.id);
    if (!telegram) return "gagal";
    if (!telegram.enabled) return;

    const [options, profile] = await Promise.all([getJobPreferences(), getCandidateProfile()]);
    if (!options || "error" in profile) return "gagal";
    const { score } = scoreJob(job, options.preferences, profile.profile);
    if (score === null || score < telegram.minimum_score) return;

    const text = [
      `Lowongan cocok ${score}%`,
      job.title || "Lowongan baru",
      [job.company, job.location].filter(Boolean).join(" · "),
      job.source_url,
    ].filter(Boolean).join("\n");
    const response = await fetch(`https://api.telegram.org/bot${destination.token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: destination.chatId, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(5000),
    });
    return response.ok && (await response.json()).ok === true ? "terkirim" : "gagal";
  } catch {
    return "gagal";
  }
}
