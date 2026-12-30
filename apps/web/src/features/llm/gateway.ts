import { query } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { logEvent } from "@/lib/logger";

export type LlmGatewayConfig = {
  configured: boolean;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  matchingModel: string;
  timeoutMs: number;
  maxRetries: number;
};

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ChatCompletionResult = {
  content: string;
  model: string;
  latencyMs: number;
  promptTokens: number | null;
  completionTokens: number | null;
};

export function getLlmGatewayConfig(): LlmGatewayConfig {
  const env = getEnv();
  const baseUrl = (env.LLM_BASE_URL ?? "").trim().replace(/\/+$/, "");
  const apiKey = (env.LLM_API_KEY ?? "").trim();
  const defaultModel = env.LLM_DEFAULT_MODEL || "auto";
  const matchingModel = (process.env.LLM_MATCHING_MODEL?.trim() || defaultModel);
  return {
    configured: Boolean(baseUrl),
    baseUrl,
    apiKey,
    defaultModel,
    matchingModel,
    timeoutMs: env.LLM_TIMEOUT_SECONDS * 1000,
    maxRetries: env.LLM_MAX_RETRIES,
  };
}

export function sanitizeProviderUrl(raw: string): string {
  try {
    const parsed = new URL(raw);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`.slice(0, 255);
  } catch {
    return raw.slice(0, 255);
  }
}

export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("Respons LLM tidak mengandung objek JSON yang valid.");
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as unknown;
}

export async function recordLlmRequest(entry: {
  userId: string | null;
  taskType: string;
  model: string;
  providerUrl: string;
  status: "ok" | "error" | "fallback";
  latencyMs: number;
  promptTokens?: number | null;
  completionTokens?: number | null;
  errorMessage?: string | null;
}) {
  logEvent(entry.status === "error" ? "warn" : "info", "llm_request", {
    taskType: entry.taskType,
    model: entry.model,
    status: entry.status,
    latencyMs: entry.latencyMs,
  });
  await query(
    `insert into public.llm_requests (
      user_id, task_type, model, provider_url, status, latency_ms, prompt_tokens, completion_tokens, error_message
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      entry.userId,
      entry.taskType.slice(0, 60),
      entry.model.slice(0, 120),
      sanitizeProviderUrl(entry.providerUrl || "unconfigured"),
      entry.status,
      Math.max(0, Math.round(entry.latencyMs)),
      entry.promptTokens ?? null,
      entry.completionTokens ?? null,
      entry.errorMessage ? entry.errorMessage.slice(0, 500) : null,
    ],
  ).catch(() => {});
}

export async function callChatCompletion(
  messages: ChatMessage[],
  options: { model?: string; temperature?: number; maxTokens?: number; config?: LlmGatewayConfig } = {},
): Promise<ChatCompletionResult> {
  const cfg = options.config ?? getLlmGatewayConfig();
  if (!cfg.configured) {
    throw new Error("LLM_BASE_URL belum dikonfigurasi.");
  }

  const endpoint = cfg.baseUrl.endsWith("/chat/completions")
    ? cfg.baseUrl
    : cfg.baseUrl.endsWith("/v1")
      ? `${cfg.baseUrl}/chat/completions`
      : `${cfg.baseUrl}/v1/chat/completions`;

  const model = options.model || cfg.defaultModel;
  const started = Date.now();
  let lastError: Error = new Error("Permintaan LLM gagal.");

  for (let attempt = 0; attempt <= cfg.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: options.temperature ?? 0.2,
          max_tokens: options.maxTokens ?? 700,
        }),
      });

      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`LLM gateway HTTP ${res.status}`);
        if (attempt < cfg.maxRetries) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          continue;
        }
        throw lastError;
      }

      if (!res.ok) {
        const body = (await res.text()).slice(0, 240);
        throw new Error(`LLM gateway HTTP ${res.status}: ${body || res.statusText}`);
      }

      const data = (await res.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) throw new Error("LLM mengembalikan respons kosong.");

      return {
        content,
        model: data.model || model,
        latencyMs: Date.now() - started,
        promptTokens: typeof data.usage?.prompt_tokens === "number" ? data.usage.prompt_tokens : null,
        completionTokens: typeof data.usage?.completion_tokens === "number" ? data.usage.completion_tokens : null,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Permintaan LLM gagal.");
      if (attempt < cfg.maxRetries && (lastError.name === "AbortError" || /HTTP (429|5\d\d)|fetch failed/i.test(lastError.message))) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}
