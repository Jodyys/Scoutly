import { query } from "@/lib/db";

export type SystemEventRow = {
  id: string;
  level: "info" | "warn" | "error";
  source: string;
  event_type: string;
  message: string;
  created_at: string;
};

export type LlmRequestRow = {
  id: string;
  task_type: string;
  model: string;
  status: "ok" | "error" | "fallback";
  latency_ms: number;
  error_message: string | null;
  created_at: string;
};

export type TelegramEventRow = {
  id: string;
  event_type: "command" | "callback" | "ignored";
  command_or_action: string;
  status: "ok" | "unauthorized" | "error";
  created_at: string;
};

export type HunterSummary = {
  state: "running" | "paused" | "error";
  enabledSources: number;
  totalSources: number;
  errorSources: number;
  lastScanAt: string | null;
  jobsToday: number;
  bestAiScore: number | null;
  aiEvaluatedCount: number;
  telegramEnabled: boolean;
  llmCalls24h: number;
};

export async function getObservabilityLogs(userId: string) {
  const [systemRes, llmRes, telegramRes] = await Promise.all([
    query<SystemEventRow>(
      `select id, level, coalesce(source, category, 'system') as source, coalesce(event_type, category, 'event') as event_type, message, created_at
       from public.system_events
       where user_id = $1 or user_id is null
       order by created_at desc
       limit 25`,
      [userId],
    ).catch(() => ({ rows: [] as SystemEventRow[] })),
    query<LlmRequestRow>(
      `select id, task_type, model, status, latency_ms, error_message, created_at
       from public.llm_requests
       where user_id = $1
       order by created_at desc
       limit 25`,
      [userId],
    ).catch(() => ({ rows: [] as LlmRequestRow[] })),
    query<TelegramEventRow>(
      `select id, event_type, command_or_action, status, created_at
       from public.telegram_events
       order by created_at desc
       limit 25`,
    ).catch(() => ({ rows: [] as TelegramEventRow[] })),
  ]);

  return {
    systemEvents: systemRes.rows,
    llmRequests: llmRes.rows,
    telegramEvents: telegramRes.rows,
  };
}

export async function getHunterDashboardSummary(userId: string): Promise<HunterSummary | null> {
  try {
    const [sourcesRes, jobsTodayRes, aiRes, tgRes, llmRes] = await Promise.all([
      query<{ total: number; enabled: number; errored: number; last_scan: string | null }>(
        `select
          count(*)::int as total,
          count(*) filter (where enabled)::int as enabled,
          count(*) filter (where enabled and last_status in ('error', 'rate_limited'))::int as errored,
          max(last_scanned_at) as last_scan
         from public.job_sources
         where user_id = $1`,
        [userId],
      ),
      query<{ today: number }>(
        "select count(*)::int as today from public.jobs where user_id = $1 and date_found = current_date",
        [userId],
      ),
      query<{ best: number | null; evaluated: number }>(
        "select max(ai_score)::int as best, count(*)::int as evaluated from public.match_evaluations where user_id = $1",
        [userId],
      ),
      query<{ enabled: boolean }>(
        "select enabled from public.telegram_preferences where user_id = $1 limit 1",
        [userId],
      ),
      query<{ calls: number }>(
        "select count(*)::int as calls from public.llm_requests where user_id = $1 and created_at >= now() - interval '24 hours'",
        [userId],
      ),
    ]);

    const src = sourcesRes.rows[0] ?? { total: 0, enabled: 0, errored: 0, last_scan: null };
    const state: HunterSummary["state"] = src.enabled === 0 ? "paused" : src.errored > 0 ? "error" : "running";

    return {
      state,
      enabledSources: src.enabled,
      totalSources: src.total,
      errorSources: src.errored,
      lastScanAt: src.last_scan,
      jobsToday: jobsTodayRes.rows[0]?.today ?? 0,
      bestAiScore: aiRes.rows[0]?.best ?? null,
      aiEvaluatedCount: aiRes.rows[0]?.evaluated ?? 0,
      telegramEnabled: tgRes.rows[0]?.enabled ?? false,
      llmCalls24h: llmRes.rows[0]?.calls ?? 0,
    };
  } catch {
    return null;
  }
}
