import crypto from "node:crypto";
import type { SessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { logEvent } from "@/lib/logger";
import { getLlmGatewayConfig } from "@/features/llm/gateway";
import type { Job } from "@/features/jobs/data";
import { generateApplicationDocument } from "@/features/prep/generator";

export type TelegramCommand = "start" | "help" | "status" | "jobs" | "matches" | "applications" | "pause" | "resume";
export type TelegramCallbackAction = { action: "save" | "skip" | "prep" | "applied"; jobId: string };

export type TelegramUpdate = {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number | string };
    text?: string;
  };
  callback_query?: {
    id: string;
    message?: { chat: { id: number | string } };
    data?: string;
  };
};

const VALID_COMMANDS = new Set<TelegramCommand>([
  "start",
  "help",
  "status",
  "jobs",
  "matches",
  "applications",
  "pause",
  "resume",
]);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function verifyTelegramWebhookSecret(headerValue: string | null, expectedSecret: string | undefined): boolean {
  const expected = expectedSecret?.trim();
  const provided = headerValue?.trim();
  if (!expected || !provided) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isAuthorizedTelegramChat(chatId: number | string | undefined): boolean {
  const configured = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!configured || chatId === undefined || chatId === null) return false;
  return String(chatId).trim() === configured;
}

export function parseBotCommand(text: string | undefined): TelegramCommand | null {
  if (!text) return null;
  const token = text.trim().split(/\s+/)[0];
  if (!token || !token.startsWith("/")) return null;
  const cmd = token.slice(1).split("@")[0].toLowerCase() as TelegramCommand;
  return VALID_COMMANDS.has(cmd) ? cmd : null;
}

export function parseCallbackAction(data: string | undefined): TelegramCallbackAction | null {
  if (!data) return null;
  const [action, jobId] = data.trim().split(":");
  if (!jobId || !UUID_RE.test(jobId)) return null;
  if (action === "save" || action === "skip" || action === "prep" || action === "applied") {
    return { action, jobId };
  }
  return null;
}

type InlineButton = { text: string; callback_data?: string; url?: string };

export function buildAutopilotInlineKeyboard(
  jobId: string,
  urls: { applyUrl?: string | null; detailUrl?: string | null },
) {
  const targetUrl =
    (urls.applyUrl && /^https?:\/\//i.test(urls.applyUrl) ? urls.applyUrl : null) ??
    (urls.detailUrl && /^https?:\/\//i.test(urls.detailUrl) ? urls.detailUrl : null);

  const row2: InlineButton[] = [
    { text: "📄 Draft Cover Letter", callback_data: `prep:${jobId}` },
  ];
  if (targetUrl) {
    row2.push({ text: "🌐 Buka Link", url: targetUrl });
  } else {
    row2.push({ text: "💾 Simpan", callback_data: `save:${jobId}` });
  }

  return {
    inline_keyboard: [
      [
        { text: "✅ Apply", callback_data: `applied:${jobId}` },
        { text: "⏭️ Skip", callback_data: `skip:${jobId}` },
      ],
      row2,
    ],
  };
}

export function buildJobInlineKeyboard(
  jobId: string,
  urls?: { applyUrl?: string | null; detailUrl?: string | null },
) {
  const rows: InlineButton[][] = [];
  const linkRow: InlineButton[] = [];
  if (urls?.applyUrl && /^https?:\/\//i.test(urls.applyUrl)) {
    linkRow.push({ text: "🚀 Lamar Sekarang", url: urls.applyUrl });
  }
  if (urls?.detailUrl && /^https?:\/\//i.test(urls.detailUrl)) {
    linkRow.push({ text: "📄 Detail & PDF", url: urls.detailUrl });
  }
  if (linkRow.length > 0) rows.push(linkRow);

  rows.push([
    { text: "Simpan", callback_data: `save:${jobId}` },
    { text: "Siapkan Dokumen", callback_data: `prep:${jobId}` },
  ]);
  rows.push([
    { text: "Tandai Dilamar", callback_data: `applied:${jobId}` },
    { text: "Lewati", callback_data: `skip:${jobId}` },
  ]);

  return { inline_keyboard: rows };
}

export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  options: { replyMarkup?: unknown; token?: string; parseMode?: "HTML" } = {},
): Promise<boolean> {
  const token = options.token ?? process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: String(chatId),
        text: text.slice(0, 4000),
        link_preview_options: { is_disabled: true },
        ...(options.parseMode ? { parse_mode: options.parseMode } : {}),
        ...(options.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      logEvent("warn", "telegram_send_failed", { status: res.status, body: errBody.slice(0, 300) });
      return false;
    }
    const data = (await res.json()) as { ok?: boolean };
    return data.ok === true;
  } catch (err) {
    logEvent("warn", "telegram_send_error", { error: err instanceof Error ? err.message : "unknown" });
    return false;
  }
}

export async function answerTelegramCallback(callbackQueryId: string, text: string, token?: string): Promise<void> {
  const botToken = token ?? process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!botToken) return;
  await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ callback_query_id: callbackQueryId, text: text.slice(0, 180) }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {});
}

async function resolveOwnerUser(): Promise<SessionUser | null> {
  const email = process.env.TELEGRAM_ACCOUNT_EMAIL?.trim().toLowerCase();
  if (!email) return null;
  const { rows } = await query<{ id: string; email: string; email_verified_at: string | null }>(
    `select id, email, email_verified_at from public.users where lower(email) = $1 limit 1`,
    [email],
  );
  return rows[0] ?? null;
}

async function claimUpdateId(
  updateId: number,
  chatId: string,
  eventType: "command" | "callback" | "ignored",
  commandOrAction: string,
  status: "ok" | "unauthorized" | "error" = "ok",
  callbackQueryId?: string,
): Promise<boolean> {
  const { rows } = await query<{ id: string }>(
    `insert into public.telegram_events (update_id, callback_query_id, chat_id, event_type, command_or_action, status)
     values ($1, $2, $3, $4, $5, $6)
     on conflict (update_id) do nothing
     returning id`,
    [updateId, callbackQueryId ?? null, chatId.slice(0, 64), eventType, commandOrAction.slice(0, 120), status],
  );
  return rows.length > 0;
}

export async function handleTelegramUpdate(update: TelegramUpdate): Promise<{ handled: boolean; reason?: string }> {
  const updateId = update.update_id;
  const chatId = update.callback_query?.message?.chat?.id ?? update.message?.chat?.id;
  if (!chatId) return { handled: false, reason: "no_chat_id" };

  if (!isAuthorizedTelegramChat(chatId)) {
    await claimUpdateId(updateId, String(chatId), "ignored", "unauthorized", "unauthorized").catch(() => {});
    return { handled: false, reason: "unauthorized_chat" };
  }

  const owner = await resolveOwnerUser();
  if (!owner) {
    await sendTelegramMessage(chatId, "Akun Scoutly untuk TELEGRAM_ACCOUNT_EMAIL belum ditemukan.");
    return { handled: false, reason: "owner_not_found" };
  }

  // Handle inline callback buttons
  if (update.callback_query) {
    const parsed = parseCallbackAction(update.callback_query.data);
    const claimed = await claimUpdateId(
      updateId,
      String(chatId),
      "callback",
      update.callback_query.data ?? "invalid",
      "ok",
      update.callback_query.id,
    );
    if (!claimed) return { handled: false, reason: "duplicate_update" };

    if (!parsed) {
      await answerTelegramCallback(update.callback_query.id, "Aksi tidak dikenali.");
      return { handled: false, reason: "invalid_callback" };
    }

    const { rows: jobRows } = await query<Job>(
      `select * from public.jobs where id = $1 and user_id = $2 limit 1`,
      [parsed.jobId, owner.id],
    );
    const job = jobRows[0];
    if (!job) {
      await answerTelegramCallback(update.callback_query.id, "Lowongan tidak ditemukan.");
      return { handled: true };
    }

    if (parsed.action === "save") {
      await query(`update public.jobs set is_saved = true where id = $1 and user_id = $2`, [job.id, owner.id]);
      await answerTelegramCallback(update.callback_query.id, "Lowongan disimpan!");
      await sendTelegramMessage(chatId, `Disimpan: ${job.title ?? "Lowongan"}${job.company ? ` — ${job.company}` : ""}`);
      return { handled: true };
    }

    if (parsed.action === "skip") {
      await query(`update public.jobs set is_saved = false where id = $1 and user_id = $2`, [job.id, owner.id]);
      await answerTelegramCallback(update.callback_query.id, "Lowongan dilewati.");
      return { handled: true };
    }

    if (parsed.action === "applied") {
      await query(
        `insert into public.applications (user_id, job_id, status, applied_at)
         values ($1, $2, 'applied', current_date)
         on conflict (user_id, job_id) do update set status = 'applied', applied_at = coalesce(public.applications.applied_at, current_date)`,
        [owner.id, job.id],
      );
      await answerTelegramCallback(update.callback_query.id, "Dicatat sebagai Dilamar!");
      await sendTelegramMessage(chatId, `Application Tracker diperbarui → Dilamar: ${job.title ?? "Lowongan"}${job.company ? ` (${job.company})` : ""}`);
      return { handled: true };
    }

    if (parsed.action === "prep") {
      await answerTelegramCallback(update.callback_query.id, "Menyusun Tailored CV & Cover Letter…");
      try {
        const [, letter] = await Promise.all([
          generateApplicationDocument(owner, job, "tailored_cv"),
          generateApplicationDocument(owner, job, "cover_letter"),
        ]);
        const rawAppUrl = process.env.SCOUTLY_PUBLIC_URL?.trim() || "https://scoutly.jodyys.web.id";
        let appUrl = rawAppUrl;
        while (appUrl.endsWith("/")) appUrl = appUrl.slice(0, -1);
        const excerpt = (letter.content_markdown ?? "").trim().slice(0, 3200);
        await sendTelegramMessage(
          chatId,
          [
            `📄 Draft Cover Letter — ${job.title ?? "Lowongan"}${job.company ? ` (${job.company})` : ""}`,
            "",
            excerpt || "Cover letter berhasil disusun. Buka Detail & PDF di Scoutly untuk menyalin.",
          ].join("\n"),
          {
            replyMarkup: {
              inline_keyboard: [[{ text: "📄 Buka Detail & Unduh PDF", url: `${appUrl}/lowongan/${job.id}` }]],
            },
          },
        );
      } catch (err) {
        logEvent("warn", "telegram_prep_failed", { jobId: job.id, error: err instanceof Error ? err.message : "unknown" });
        await sendTelegramMessage(chatId, "Gagal menyusun dokumen otomatis. Coba lagi dari web Scoutly.");
      }
      return { handled: true };
    }
  }

  // Handle text commands
  const cmd = parseBotCommand(update.message?.text);
  const claimed = await claimUpdateId(updateId, String(chatId), cmd ? "command" : "ignored", cmd ?? "text");
  if (!claimed) return { handled: false, reason: "duplicate_update" };

  if (!cmd || cmd === "start" || cmd === "help") {
    await sendTelegramMessage(
      chatId,
      [
        "Scoutly Bot — Perintah yang tersedia:",
        "/status — Ringkasan Job Inbox, AI Gateway & notifikasi",
        "/jobs — 5 lowongan terbaru + tombol aksi cepat",
        "/matches — 5 kecocokan AI terbaik",
        "/applications — 5 lamaran terbaru di Tracker",
        "/pause — Jeda notifikasi lowongan otomatis",
        "/resume — Aktifkan kembali notifikasi lowongan",
      ].join("\n"),
    );
    return { handled: true };
  }

  if (cmd === "pause" || cmd === "resume") {
    const enabled = cmd === "resume";
    await query(
      `insert into public.telegram_preferences (user_id, enabled, minimum_score)
       values ($1, $2, 75)
       on conflict (user_id) do update set enabled = excluded.enabled`,
      [owner.id, enabled],
    );
    await sendTelegramMessage(chatId, enabled ? "Notifikasi Scoutly diaktifkan kembali." : "Notifikasi Scoutly dijeda (/resume untuk menyalakan lagi).");
    return { handled: true };
  }

  if (cmd === "status") {
    const [jobsCount, savedCount, appsCount, sourcesCount, pref] = await Promise.all([
      query<{ c: string }>(`select count(*)::text as c from public.jobs where user_id = $1`, [owner.id]),
      query<{ c: string }>(`select count(*)::text as c from public.jobs where user_id = $1 and is_saved = true`, [owner.id]),
      query<{ c: string }>(`select count(*)::text as c from public.applications where user_id = $1`, [owner.id]),
      query<{ c: string }>(`select count(*)::text as c from public.job_sources where user_id = $1 and enabled = true`, [owner.id]).catch(() => ({ rows: [{ c: "0" }] })),
      query<{ enabled: boolean; minimum_score: number }>(`select enabled, minimum_score from public.telegram_preferences where user_id = $1 limit 1`, [owner.id]),
    ]);
    const llm = getLlmGatewayConfig();
    const providers = (llm.providers ?? []).map((p) => p.label).join(" → ") || "Fallback deterministik";
    const notif = pref.rows[0]?.enabled ? `Aktif (min ${pref.rows[0].minimum_score}%)` : "Dijeda / Nonaktif";

    await sendTelegramMessage(
      chatId,
      [
        "Status Scoutly",
        `• Job Inbox: ${jobsCount.rows[0]?.c ?? 0} lowongan (${savedCount.rows[0]?.c ?? 0} disimpan)`,
        `• Sumber aktif: ${sourcesCount.rows[0]?.c ?? 0}`,
        `• Application Tracker: ${appsCount.rows[0]?.c ?? 0} lamaran`,
        `• Notifikasi Telegram: ${notif}`,
        `• AI Gateway: ${providers}`,
      ].join("\n"),
    );
    return { handled: true };
  }

  if (cmd === "jobs") {
    const { rows } = await query<{ id: string; title: string | null; company: string | null; location: string | null; source_url: string | null }>(
      `select id, title, company, location, source_url from public.jobs where user_id = $1 order by created_at desc limit 5`,
      [owner.id],
    );
    if (rows.length === 0) {
      await sendTelegramMessage(chatId, "Job Inbox masih kosong.");
      return { handled: true };
    }
    for (const j of rows) {
      const line = [j.title || "Lowongan", [j.company, j.location].filter(Boolean).join(" · "), j.source_url].filter(Boolean).join("\n");
      await sendTelegramMessage(chatId, line, { replyMarkup: buildJobInlineKeyboard(j.id) });
    }
    return { handled: true };
  }

  if (cmd === "matches") {
    const { rows } = await query<{ job_id: string; ai_score: number; verdict: string; title: string | null; company: string | null }>(
      `select m.job_id, m.ai_score, m.verdict, j.title, j.company
       from public.match_evaluations m
       join public.jobs j on j.id = m.job_id
       where m.user_id = $1
       order by m.ai_score desc, m.updated_at desc
       limit 5`,
      [owner.id],
    );
    if (rows.length === 0) {
      await sendTelegramMessage(chatId, "Belum ada evaluasi AI. Jalankan evaluasi di halaman Detail Lowongan.");
      return { handled: true };
    }
    const text = [
      "Top Kecocokan AI:",
      ...rows.map((r, i) => `${i + 1}. [${r.ai_score}%] ${r.title ?? "Lowongan"}${r.company ? ` — ${r.company}` : ""} (${r.verdict})`),
    ].join("\n");
    await sendTelegramMessage(chatId, text);
    return { handled: true };
  }

  if (cmd === "applications") {
    const { rows } = await query<{ status: string; title: string | null; company: string | null; applied_at: string | null }>(
      `select a.status, j.title, j.company, a.applied_at::text as applied_at
       from public.applications a
       join public.jobs j on j.id = a.job_id
       where a.user_id = $1
       order by a.updated_at desc
       limit 5`,
      [owner.id],
    );
    if (rows.length === 0) {
      await sendTelegramMessage(chatId, "Belum ada lamaran di Application Tracker.");
      return { handled: true };
    }
    const text = [
      "Lamaran Terbaru:",
      ...rows.map((r, i) => `${i + 1}. [${r.status.toUpperCase()}] ${r.title ?? "Lowongan"}${r.company ? ` — ${r.company}` : ""}`),
    ].join("\n");
    await sendTelegramMessage(chatId, text);
    return { handled: true };
  }

  return { handled: true };
}
