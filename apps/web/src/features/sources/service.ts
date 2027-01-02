import type { SessionUser } from "@/lib/auth";
import { pgErrorCode, query } from "@/lib/db";
import { logEvent } from "@/lib/logger";
import type { Job } from "@/features/jobs/data";
import { evaluateJobWithAI } from "@/features/llm/matching";
import { generateApplicationDocument } from "@/features/prep/generator";
import { buildAutopilotInlineKeyboard, sendTelegramMessage } from "@/features/telegram/bot";
import { getTelegramPreferences, telegramDestination } from "@/features/telegram/notifications";
import { CollectorRateLimitError, fetchSourceJobs, type CollectedJob } from "./collectors";
import type { CollectorEventRow, JobSourceRow } from "./schema";

export type ScanSummary = {
  sourceId: string;
  sourceName: string;
  status: "ok" | "error" | "rate_limited";
  fetched: number;
  inserted: number;
  duplicates: number;
  filtered?: number;
  prepared?: number;
  error?: string;
};

export type CandidateRelevanceTerms = {
  keywords: string[];
  skills: string[];
};

function matchesTerm(haystack: string, term: string): boolean {
  const clean = term.trim().toLowerCase();
  if (clean.length < 2) return false;
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, "i").test(haystack);
}

const GENERIC_ROLE_WORDS = new Set(["engineer", "developer", "specialist", "manager", "analyst", "senior", "junior", "lead", "staff", "intern"]);

function expandSkillTerms(skills: string[]): string[] {
  const out = new Set<string>();
  for (const raw of skills) {
    const clean = raw.trim();
    if (clean.length >= 2) out.add(clean);
    for (const part of clean.split(/\s+/)) {
      if (part.length >= 3 && !GENERIC_ROLE_WORDS.has(part.toLowerCase())) {
        out.add(part);
      }
    }
  }
  return Array.from(out);
}

export function isJobRelevantToCandidate(
  job: Pick<CollectedJob, "title" | "description" | "skills">,
  terms: CandidateRelevanceTerms,
): boolean {
  const keywords = terms.keywords.map((k) => k.trim()).filter((k) => k.length >= 2);
  const skills = expandSkillTerms(terms.skills);
  if (keywords.length === 0 && skills.length === 0) return true;

  const titleText = (job.title ?? "").toLowerCase();
  const descText = (job.description ?? "").toLowerCase();
  const fullText = `${titleText} ${(job.skills ?? []).join(" ")} ${descText}`.toLowerCase();

  // 1. Any explicit preference keyword in title or body
  if (keywords.some((kw) => matchesTerm(fullText, kw))) return true;

  // 2. Any candidate skill directly in job title
  if (skills.some((sk) => matchesTerm(titleText, sk))) return true;

  // 3. Short snippet feeds (e.g., Jooble < 400 chars) only need 1 skill hit; full JDs need 2
  const requiredHits = descText.length < 400 ? 1 : 2;
  let skillHits = 0;
  for (const sk of skills) {
    if (matchesTerm(fullText, sk)) {
      skillHits++;
      if (skillHits >= requiredHits) return true;
    }
  }

  return false;
}

async function loadCandidateRelevanceTerms(userId: string): Promise<CandidateRelevanceTerms> {
  const [prefRes, skillsRes] = await Promise.all([
    query<{ keywords: string[] | null }>(
      `select keywords from public.job_preferences where user_id = $1 limit 1`,
      [userId],
    ).catch(() => ({ rows: [] as Array<{ keywords: string[] | null }> })),
    query<{ name: string }>(
      `select name from public.skills where user_id = $1 limit 60`,
      [userId],
    ).catch(() => ({ rows: [] as Array<{ name: string }> })),
  ]);
  return {
    keywords: prefRes.rows[0]?.keywords ?? [],
    skills: skillsRes.rows.map((r) => r.name),
  };
}

export async function listJobSources(userId: string): Promise<JobSourceRow[]> {
  const { rows } = await query<JobSourceRow>(
    `select s.*, count(j.id)::int as job_count
     from public.job_sources s
     left join public.jobs j on j.source_id = s.id and j.user_id = s.user_id
     where s.user_id = $1
     group by s.id
     order by s.enabled desc, s.created_at desc`,
    [userId],
  );
  return rows;
}

export async function listCollectorEvents(userId: string, limit = 15): Promise<CollectorEventRow[]> {
  const { rows } = await query<CollectorEventRow>(
    `select id, level, event_type, message, metadata, created_at
     from public.system_events
     where user_id = $1 and source = 'collector'
     order by created_at desc
     limit $2`,
    [userId, limit],
  );
  return rows;
}

async function recordCollectorEvent(
  userId: string,
  level: "info" | "warn" | "error",
  eventType: string,
  message: string,
  metadata: Record<string, unknown>,
) {
  logEvent(level, eventType, { userId, ...metadata });
  await query(
    `insert into public.system_events (user_id, level, source, event_type, message, metadata)
     values ($1, $2, 'collector', $3, $4, $5::jsonb)`,
    [userId, level, eventType, message, JSON.stringify(metadata)],
  ).catch(() => {});
}

async function upsertCollectedJob(
  user: SessionUser,
  sourceId: string,
  job: CollectedJob,
): Promise<{ status: "inserted"; job: Job } | { status: "duplicate" }> {
  // 1. Check existing by external ID, URL, or normalized (company, title, location)
  const existing = await query<{ id: string }>(
    `select id from public.jobs
     where user_id = $1 and (
       ($2::uuid is not null and $3::text is not null and source_id = $2 and source_job_id = $3)
       or ($4::text is not null and source_url = $4)
       or (
         $5::text is not null and $6::text is not null
         and lower(btrim(regexp_replace(coalesce(company, ''), '[[:space:]]+', ' ', 'g'))) = lower(btrim(regexp_replace($5, '[[:space:]]+', ' ', 'g')))
         and lower(btrim(regexp_replace(coalesce(title, ''), '[[:space:]]+', ' ', 'g'))) = lower(btrim(regexp_replace($6, '[[:space:]]+', ' ', 'g')))
         and lower(btrim(regexp_replace(coalesce(location, ''), '[[:space:]]+', ' ', 'g'))) = lower(btrim(regexp_replace(coalesce($7, ''), '[[:space:]]+', ' ', 'g')))
       )
     )
     limit 1`,
    [user.id, sourceId, job.source_job_id, job.source_url, job.company, job.title, job.location],
  );

  if (existing.rows[0]) {
    await query(
      `update public.jobs set last_seen_at = now() where id = $1 and user_id = $2`,
      [existing.rows[0].id, user.id],
    );
    return { status: "duplicate" };
  }

  try {
    const { rows } = await query<Job>(
      `insert into public.jobs (
        user_id, source_id, source_job_id, title, company, location, source_name, source_url,
        description, skills, employment_type, work_mode, salary_min, salary_max, salary_currency,
        experience_requirement, date_posted, is_saved
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,false)
      returning *`,
      [
        user.id, sourceId, job.source_job_id, job.title, job.company, job.location, job.source_name,
        job.source_url, job.description, job.skills, job.employment_type, job.work_mode,
        job.salary_min, job.salary_max, job.salary_currency, job.experience_requirement, job.date_posted,
      ],
    );
    return { status: "inserted", job: rows[0] };
  } catch (error) {
    if (pgErrorCode(error) === "23505") return { status: "duplicate" };
    throw error;
  }
}

function escapeTelegramHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatWorkModeLabel(mode: Job["work_mode"]): string | null {
  if (mode === "remote") return "Remote";
  if (mode === "hybrid") return "Hybrid";
  if (mode === "on-site") return "On-site";
  return null;
}

function formatCompactSalary(job: Job): string | null {
  const min = job.salary_min;
  const max = job.salary_max;
  if (!min && !max) return null;
  const fmt = (n: number) => (n >= 1_000_000 ? `${Math.round(n / 1_000_000)}` : `${Math.round(n / 1_000)}rb`);
  if (min && max) return `Rp ${fmt(min)}–${fmt(max)} jt`;
  return `Rp ${fmt((min ?? max)!)} jt`;
}

function cleanSourceLabel(sourceName: string | null | undefined): string {
  if (!sourceName) return "Scoutly";
  return sourceName.replace(/^Email\s*·\s*/i, "").trim();
}

async function runAutopilotForNewJob(user: SessionUser, job: Job): Promise<boolean> {
  try {
    const evaluation = await evaluateJobWithAI(user, job);
    const isGoodMatch =
      evaluation.verdict === "strong_match" ||
      evaluation.verdict === "good_match" ||
      evaluation.ai_score >= 65;

    let docsPrepared = false;
    if (isGoodMatch) {
      await Promise.all([
        generateApplicationDocument(user, job, "tailored_cv").catch(() => null),
        generateApplicationDocument(user, job, "cover_letter").catch(() => null),
      ]);
      docsPrepared = true;
    }

    const dest = telegramDestination(user);
    if (dest) {
      const pref = await getTelegramPreferences(user.id);
      if (pref?.enabled && evaluation.ai_score >= pref.minimum_score) {
        let appUrl = process.env.SCOUTLY_PUBLIC_URL?.trim() || "https://scoutly.jodyys.web.id";
        while (appUrl.endsWith("/")) appUrl = appUrl.slice(0, -1);
        const detailUrl = `${appUrl}/lowongan/${job.id}`;

        const workMode = formatWorkModeLabel(job.work_mode);
        const locationWithMode = job.location
          ? `${job.location}${workMode ? ` (${workMode})` : ""}`
          : workMode ?? "";
        const salaryText = formatCompactSalary(job);
        const sourceLabel = cleanSourceLabel(job.source_name);
        const divider = "────────────────────";

        const strengths = (evaluation.strengths ?? []).slice(0, 3);
        const gaps = (evaluation.gaps ?? []).slice(0, 2);

        const lines: string[] = [
          `🎯 <b>SCOUTLY AUTOPILOT · ${evaluation.ai_score}% MATCH</b>`,
          "",
          `<b>${escapeTelegramHtml(job.title || "Lowongan Baru")}</b>`,
        ];
        if (job.company) lines.push(`💼 ${escapeTelegramHtml(job.company)}`);
        if (locationWithMode) lines.push(`📍 ${escapeTelegramHtml(locationWithMode)}`);
        if (salaryText) lines.push(`💰 ${escapeTelegramHtml(salaryText)}`);
        lines.push(`🔗 ${escapeTelegramHtml(sourceLabel)}`);
        lines.push(divider);

        if (strengths.length > 0) {
          lines.push("", "✅ <b>Match:</b>");
          for (const s of strengths) lines.push(`• ${escapeTelegramHtml(s)}`);
        } else if (evaluation.summary) {
          lines.push("", "✅ <b>Match:</b>", `• ${escapeTelegramHtml(evaluation.summary.slice(0, 220))}`);
        }

        if (gaps.length > 0) {
          lines.push(divider, "", "⚠️ <b>Gap:</b>");
          for (const g of gaps) lines.push(`• ${escapeTelegramHtml(g)}`);
        }

        if (docsPrepared) {
          lines.push(divider, "", "✅ <i>CV &amp; Cover Letter sudah otomatis disiapkan!</i>");
        }

        const sent = await sendTelegramMessage(dest.chatId, lines.join("\n"), {
          token: dest.token,
          parseMode: "HTML",
          replyMarkup: buildAutopilotInlineKeyboard(job.id, {
            applyUrl: job.source_url,
            detailUrl,
          }),
        });
        logEvent(sent ? "info" : "warn", "autopilot.telegram_result", {
          jobId: job.id,
          score: evaluation.ai_score,
          sent,
        });
      }
    }
    return docsPrepared;
  } catch (err) {
    logEvent("warn", "autopilot.job_failed", { jobId: job.id, error: err instanceof Error ? err.message : "unknown" });
    return false;
  }
}

export async function runSourceScan(user: SessionUser, source: JobSourceRow): Promise<ScanSummary> {
  if (source.kind === "manual") {
    return { sourceId: source.id, sourceName: source.name, status: "ok", fetched: 0, inserted: 0, duplicates: 0 };
  }

  try {
    const [collected, relevanceTerms] = await Promise.all([
      fetchSourceJobs(source),
      loadCandidateRelevanceTerms(user.id),
    ]);
    let inserted = 0;
    let duplicates = 0;
    let filtered = 0;
    let autopilotRuns = 0;
    let prepared = 0;

    for (const job of collected) {
      if (!isJobRelevantToCandidate(job, relevanceTerms)) {
        filtered++;
        continue;
      }
      const outcome = await upsertCollectedJob(user, source.id, job);
      if (outcome.status === "inserted") {
        inserted++;
        // Autopilot: evaluate with AI + auto-generate Tailored CV & Cover Letter + Telegram alert (up to 10/scan)
        if (autopilotRuns < 10) {
          autopilotRuns++;
          const didPrep = await runAutopilotForNewJob(user, outcome.job);
          if (didPrep) prepared++;
        }
      } else {
        duplicates++;
      }
    }

    // Backfill: evaluate any remaining unevaluated jobs from this source (e.g., from earlier scans)
    if (autopilotRuns < 10) {
      const remaining = 10 - autopilotRuns;
      const { rows: pendingJobs } = await query<Job>(
        `select j.* from public.jobs j
         where j.user_id = $1 and j.source_id = $2
           and not exists (select 1 from public.match_evaluations m where m.job_id = j.id and m.user_id = j.user_id)
         order by j.created_at desc
         limit $3`,
        [user.id, source.id, remaining],
      ).catch(() => ({ rows: [] as Job[] }));

      for (const pendingJob of pendingJobs) {
        autopilotRuns++;
        const didPrep = await runAutopilotForNewJob(user, pendingJob);
        if (didPrep) prepared++;
      }
    }

    await query(
      `update public.job_sources
       set last_scanned_at = now(), last_status = 'ok', last_error = null
       where id = $1 and user_id = $2`,
      [source.id, user.id],
    );

    await recordCollectorEvent(
      user.id,
      "info",
      "source_scan_ok",
      `${source.name}: ${inserted} baru${prepared ? ` (${prepared} siap apply Autopilot)` : ""}, ${duplicates} duplikat, ${filtered} disaring (${collected.length} dipindai).`,
      { sourceId: source.id, fetched: collected.length, inserted, prepared, duplicates, filtered },
    );

    return { sourceId: source.id, sourceName: source.name, status: "ok", fetched: collected.length, inserted, duplicates, filtered, prepared };
  } catch (error) {
    const isRateLimited = error instanceof CollectorRateLimitError;
    const status = isRateLimited ? "rate_limited" : "error";
    const errMsg = (error instanceof Error ? error.message : "Gagal memindai sumber.").slice(0, 500);

    await query(
      `update public.job_sources
       set last_scanned_at = now(), last_status = $1, last_error = $2
       where id = $3 and user_id = $4`,
      [status, errMsg, source.id, user.id],
    ).catch(() => {});

    await recordCollectorEvent(
      user.id,
      isRateLimited ? "warn" : "error",
      "source_scan_failed",
      `${source.name}: ${errMsg}`,
      { sourceId: source.id, status },
    );

    return { sourceId: source.id, sourceName: source.name, status, fetched: 0, inserted: 0, duplicates: 0, error: errMsg };
  }
}

export async function runDueScansForAllUsers(): Promise<ScanSummary[]> {
  const { rows } = await query<JobSourceRow & { user_email: string; email_verified_at: string | null }>(
    `select s.*, u.email as user_email, u.email_verified_at
     from public.job_sources s
     join public.users u on u.id = s.user_id
     where s.enabled = true
       and s.kind in ('rss', 'api')
       and (s.last_scanned_at is null or s.last_scanned_at <= now() - (s.scan_interval_minutes * interval '1 minute'))
     order by s.last_scanned_at asc nulls first
     limit 20`,
  );

  const results: ScanSummary[] = [];
  for (const row of rows) {
    const user: SessionUser = { id: row.user_id, email: row.user_email, email_verified_at: row.email_verified_at };
    results.push(await runSourceScan(user, row));
  }
  return results;
}
