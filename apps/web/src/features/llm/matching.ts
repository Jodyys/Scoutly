import { z } from "zod";
import type { SessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import type { Job } from "@/features/jobs/data";
import { getCandidateProfileForUser } from "@/features/profile/data";
import type { ProfileInput } from "@/features/profile/schema";
import { getJobPreferencesForUser } from "@/features/matching/data";
import { scoreJob } from "@/features/matching/score";
import { callChatCompletion, extractJsonObject, getLlmGatewayConfig, recordLlmRequest } from "./gateway";

export type RuleMatchResult = ReturnType<typeof scoreJob>;

export const PROMPT_VERSION = "v1";

export const aiMatchOutputSchema = z.object({
  ai_score: z.coerce.number().int().min(0).max(100),
  verdict: z.enum(["strong_match", "good_match", "partial_match", "weak_match"]),
  summary: z.string().trim().min(10).max(2000),
  strengths: z.array(z.string().trim().min(1).max(240)).max(6).default([]),
  gaps: z.array(z.string().trim().min(1).max(240)).max(6).default([]),
  recommended_actions: z.array(z.string().trim().min(1).max(240)).max(5).default([]),
});

export type AiMatchOutput = z.infer<typeof aiMatchOutputSchema>;

export type MatchEvaluationRow = {
  id: string;
  user_id: string;
  job_id: string;
  rule_score: number | null;
  ai_score: number;
  verdict: "strong_match" | "good_match" | "partial_match" | "weak_match";
  summary: string;
  strengths: string[];
  gaps: string[];
  recommended_actions: string[];
  model_used: string;
  prompt_version: string;
  fallback_used: boolean;
  created_at: string;
  updated_at: string;
};

export type LlmRequestRow = {
  id: string;
  task_type: string;
  model: string;
  provider_url: string;
  status: "ok" | "error" | "fallback";
  latency_ms: number;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  error_message: string | null;
  created_at: string;
};

export function scoreToVerdict(score: number): AiMatchOutput["verdict"] {
  if (score >= 80) return "strong_match";
  if (score >= 65) return "good_match";
  if (score >= 45) return "partial_match";
  return "weak_match";
}

export function buildDeterministicFallback(rule: RuleMatchResult, job: Pick<Job, "title" | "company">): AiMatchOutput {
  const baseScore = rule.score ?? 50;
  const verdict = scoreToVerdict(baseScore);
  const strengths: string[] = [];
  const gaps: string[] = [];

  for (const factor of rule.factors) {
    for (const check of factor.checks) {
      if (check.met) strengths.push(`${factor.key}: ${check.label}`);
      else gaps.push(`${factor.key}: ${check.label}`);
    }
  }

  const recommended_actions: string[] = [];
  if (gaps.length > 0) {
    recommended_actions.push("Tonjolkan pengalaman relevan pada CV dan surat lamaran untuk menutup celah persyaratan utama.");
  }
  if (baseScore >= 65) {
    recommended_actions.push("Lowongan cukup sesuai — segera siapkan lamaran dan catat di Application Tracker.");
  } else {
    recommended_actions.push("Tinjau ulang persyaratan inti sebelum melamar atau perbarui skill/profil Anda jika sudah dikuasai.");
  }

  return {
    ai_score: baseScore,
    verdict,
    summary: `Evaluasi deterministik (fallback) untuk ${job.title ?? "lowongan ini"}${job.company ? ` di ${job.company}` : ""}: skor dasar ${baseScore}% berdasarkan kecocokan profil dan preferensi Anda.`,
    strengths: strengths.slice(0, 5),
    gaps: gaps.slice(0, 5),
    recommended_actions,
  };
}

function buildMatchPrompt(profile: ProfileInput | null, job: Job, rule: RuleMatchResult) {
  const exps = (profile?.experiences ?? [])
    .slice(0, 5)
    .map((e) => `${e.jobTitle} @ ${e.company} (${e.startDate} - ${e.isCurrent ? "Sekarang" : e.endDate || "Sekarang"})`)
    .join("; ");
  const edus = (profile?.educations ?? [])
    .slice(0, 3)
    .map((e) => `${e.degree} ${e.major || ""} - ${e.institution}`.trim())
    .join("; ");

  return [
    {
      role: "system" as const,
      content:
        "You are Scoutly, a strict, truthful career matching analyst. Evaluate candidate-job fit ONLY from the provided verified profile facts. Never invent skills or experience. Respond ONLY with a valid JSON object matching: {\"ai_score\":0-100,\"verdict\":\"strong_match|good_match|partial_match|weak_match\",\"summary\":\"concise Indonesian summary\",\"strengths\":[\"...\"],\"gaps\":[\"...\"],\"recommended_actions\":[\"...\"]}.",
    },
    {
      role: "user" as const,
      content: JSON.stringify({
        candidate: profile
          ? {
              fullName: profile.fullName,
              summary: profile.summary,
              location: [profile.city, profile.province].filter(Boolean).join(", "),
              experienceLevel: profile.experienceLevel,
              skills: profile.skills,
              languages: profile.languages,
              certifications: profile.certifications,
              experiences: exps,
              educations: edus,
            }
          : null,
        job: {
          title: job.title,
          company: job.company,
          location: job.location,
          work_mode: job.work_mode,
          employment_type: job.employment_type,
          experience_requirement: job.experience_requirement,
          description: (job.description ?? "").slice(0, 4000),
        },
        rule_baseline: {
          score: rule.score,
          factors: rule.factors.map((f) => ({ key: f.key, score: f.score, checks: f.checks })),
        },
      }),
    },
  ];
}

export async function getJobEvaluation(userId: string, jobId: string): Promise<MatchEvaluationRow | null> {
  const { rows } = await query<MatchEvaluationRow>(
    `select * from public.match_evaluations where user_id = $1 and job_id = $2 limit 1`,
    [userId, jobId],
  );
  return rows[0] ?? null;
}

export async function listRecentLlmRequests(userId: string, limit = 15): Promise<LlmRequestRow[]> {
  const { rows } = await query<LlmRequestRow>(
    `select id, task_type, model, provider_url, status, latency_ms, prompt_tokens, completion_tokens, error_message, created_at
     from public.llm_requests
     where user_id = $1
     order by created_at desc
     limit $2`,
    [userId, limit],
  );
  return rows;
}

export async function evaluateJobWithAI(user: SessionUser, job: Job): Promise<MatchEvaluationRow> {
  const [profileRes, prefRes] = await Promise.all([
    getCandidateProfileForUser(user.id),
    getJobPreferencesForUser(user.id),
  ]);
  if ("error" in profileRes || !prefRes) {
    throw new Error("Profil kandidat atau preferensi belum dapat dimuat.");
  }

  const rule = scoreJob(job, prefRes.preferences, profileRes.profile);
  const cfg = getLlmGatewayConfig();

  let output: AiMatchOutput;
  let modelUsed = "rule-fallback";
  let fallbackUsed = false;

  if (!cfg.configured) {
    output = buildDeterministicFallback(rule, job);
    fallbackUsed = true;
    await recordLlmRequest({
      userId: user.id,
      taskType: "match_evaluation",
      model: modelUsed,
      providerUrl: "unconfigured",
      status: "fallback",
      latencyMs: 0,
      errorMessage: "LLM_BASE_URL belum dikonfigurasi; menggunakan evaluasi deterministik.",
    });
  } else {
    const started = Date.now();
    try {
      const res = await callChatCompletion(buildMatchPrompt(profileRes.profile, job, rule), {
        model: cfg.matchingModel,
        temperature: 0.15,
        maxTokens: 700,
        config: cfg,
      });
      const parsed = aiMatchOutputSchema.parse(extractJsonObject(res.content));
      output = parsed;
      modelUsed = res.model;
      await recordLlmRequest({
        userId: user.id,
        taskType: "match_evaluation",
        model: `${res.providerId}:${res.model}`,
        providerUrl: res.providerUrl,
        status: "ok",
        latencyMs: res.latencyMs,
        promptTokens: res.promptTokens,
        completionTokens: res.completionTokens,
      });
    } catch (error) {
      output = buildDeterministicFallback(rule, job);
      fallbackUsed = true;
      await recordLlmRequest({
        userId: user.id,
        taskType: "match_evaluation",
        model: cfg.matchingModel,
        providerUrl: cfg.baseUrl,
        status: "error",
        latencyMs: Date.now() - started,
        errorMessage: error instanceof Error ? error.message : "LLM gagal merespons.",
      });
    }
  }

  const { rows } = await query<MatchEvaluationRow>(
    `insert into public.match_evaluations (
      user_id, job_id, rule_score, ai_score, verdict, summary, strengths, gaps, recommended_actions,
      model_used, prompt_version, fallback_used
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
    on conflict (user_id, job_id) do update set
      rule_score = excluded.rule_score,
      ai_score = excluded.ai_score,
      verdict = excluded.verdict,
      summary = excluded.summary,
      strengths = excluded.strengths,
      gaps = excluded.gaps,
      recommended_actions = excluded.recommended_actions,
      model_used = excluded.model_used,
      prompt_version = excluded.prompt_version,
      fallback_used = excluded.fallback_used,
      updated_at = clock_timestamp()
    returning *`,
    [
      user.id,
      job.id,
      rule.score,
      output.ai_score,
      output.verdict,
      output.summary,
      output.strengths,
      output.gaps,
      output.recommended_actions,
      modelUsed,
      PROMPT_VERSION,
      fallbackUsed,
    ],
  );

  return rows[0];
}
