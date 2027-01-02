import { query } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { logEvent } from "@/lib/logger";

export type LlmProviderTarget = {
  id: string;
  label: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  extraHeaders?: Record<string, string>;
};

export type LlmGatewayConfig = {
  configured: boolean;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  matchingModel: string;
  timeoutMs: number;
  maxRetries: number;
  providers?: LlmProviderTarget[];
};

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ChatCompletionResult = {
  content: string;
  model: string;
  providerId: string;
  providerUrl: string;
  latencyMs: number;
  promptTokens: number | null;
  completionTokens: number | null;
};

function stripTrailingSlashes(url: string): string {
  let out = url.trim();
  while (out.endsWith("/")) out = out.slice(0, -1);
  return out;
}

export function getLlmGatewayConfig(): LlmGatewayConfig {
  const env = getEnv();
  const baseUrl = stripTrailingSlashes(env.LLM_BASE_URL ?? "");
  const apiKey = (env.LLM_API_KEY ?? "").trim();
  const defaultModel = env.LLM_DEFAULT_MODEL || "auto";
  const matchingModel = process.env.LLM_MATCHING_MODEL?.trim() || defaultModel;

  const available = new Map<string, LlmProviderTarget>();
  if (baseUrl) {
    available.set("custom", {
      id: "custom",
      label: "Custom Gateway",
      baseUrl,
      apiKey,
      model: matchingModel,
    });
  }
  if (env.GROQ_API_KEY) {
    available.set("groq", {
      id: "groq",
      label: "Groq",
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: env.GROQ_API_KEY,
      model: env.GROQ_MODEL,
    });
  }
  if (env.CEREBRAS_API_KEY) {
    available.set("cerebras", {
      id: "cerebras",
      label: "Cerebras",
      baseUrl: "https://api.cerebras.ai/v1",
      apiKey: env.CEREBRAS_API_KEY,
      model: env.CEREBRAS_MODEL,
    });
  }
  if (env.GEMINI_API_KEY) {
    available.set("gemini", {
      id: "gemini",
      label: "Google Gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL,
    });
  }
  if (env.OPENROUTER_API_KEY) {
    available.set("openrouter", {
      id: "openrouter",
      label: "OpenRouter",
      baseUrl: "https://openrouter.ai/api/v1",
      apiKey: env.OPENROUTER_API_KEY,
      model: env.OPENROUTER_MODEL,
      extraHeaders: { "X-Title": "Scoutly" },
    });
  }
  if (env.MISTRAL_API_KEY) {
    available.set("mistral", {
      id: "mistral",
      label: "Mistral",
      baseUrl: "https://api.mistral.ai/v1",
      apiKey: env.MISTRAL_API_KEY,
      model: env.MISTRAL_MODEL,
    });
  }

  const order = env.LLM_PROVIDER_ORDER.split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const providers: LlmProviderTarget[] = [];
  for (const key of order) {
    const target = available.get(key);
    if (target) {
      providers.push(target);
      available.delete(key);
    }
  }
  for (const remaining of available.values()) {
    providers.push(remaining);
  }

  const primary = providers[0];
  return {
    configured: providers.length > 0,
    baseUrl: primary?.baseUrl ?? "",
    apiKey: primary?.apiKey ?? "",
    defaultModel: primary?.model ?? defaultModel,
    matchingModel: primary?.model ?? matchingModel,
    timeoutMs: env.LLM_TIMEOUT_SECONDS * 1000,
    maxRetries: env.LLM_MAX_RETRIES,
    providers,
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
  let candidate = trimmed;
  const fenceStart = trimmed.indexOf("```");
  if (fenceStart !== -1) {
    const afterFence = trimmed.slice(fenceStart + 3);
    const newlineIdx = afterFence.indexOf("\n");
    const fenceEnd = afterFence.indexOf("```", newlineIdx === -1 ? 0 : newlineIdx);
    if (fenceEnd !== -1) {
      candidate = afterFence.slice(newlineIdx === -1 ? 0 : newlineIdx + 1, fenceEnd).trim();
    }
  }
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

function buildChatEndpoint(baseUrl: string): string {
  const clean = stripTrailingSlashes(baseUrl);
  if (clean.endsWith("/chat/completions")) return clean;
  if (clean.endsWith("/v1") || clean.endsWith("/openai")) return `${clean}/chat/completions`;
  return `${clean}/v1/chat/completions`;
}

async function callSingleProvider(
  target: LlmProviderTarget,
  messages: ChatMessage[],
  options: { temperature: number; maxTokens: number; timeoutMs: number; maxRetries: number; hasFallback: boolean },
): Promise<ChatCompletionResult> {
  const endpoint = buildChatEndpoint(target.baseUrl);
  const started = Date.now();
  let lastError: Error = new Error(`Permintaan ke ${target.label} gagal.`);

  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(target.apiKey ? { Authorization: `Bearer ${target.apiKey}` } : {}),
          ...(target.extraHeaders ?? {}),
        },
        body: JSON.stringify({
          model: target.model,
          messages,
          temperature: options.temperature,
          max_tokens: options.maxTokens,
        }),
      });

      // On rate limit (429), failover immediately if another provider is available.
      if (res.status === 429 && options.hasFallback) {
        throw new Error(`${target.label} rate limit (HTTP 429)`);
      }

      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`${target.label} HTTP ${res.status}`);
        if (attempt < options.maxRetries) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          continue;
        }
        throw lastError;
      }

      if (!res.ok) {
        const body = (await res.text()).slice(0, 200);
        throw new Error(`${target.label} HTTP ${res.status}: ${body || res.statusText}`);
      }

      const data = (await res.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) throw new Error(`${target.label} mengembalikan respons kosong.`);

      return {
        content,
        model: data.model || target.model,
        providerId: target.id,
        providerUrl: target.baseUrl,
        latencyMs: Date.now() - started,
        promptTokens: typeof data.usage?.prompt_tokens === "number" ? data.usage.prompt_tokens : null,
        completionTokens: typeof data.usage?.completion_tokens === "number" ? data.usage.completion_tokens : null,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(`Permintaan ke ${target.label} gagal.`);
      if (
        attempt < options.maxRetries &&
        !(options.hasFallback && /HTTP 429/i.test(lastError.message)) &&
        (lastError.name === "AbortError" || /HTTP (429|5\d\d)|fetch failed/i.test(lastError.message))
      ) {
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

export async function callChatCompletion(
  messages: ChatMessage[],
  options: { model?: string; temperature?: number; maxTokens?: number; config?: LlmGatewayConfig } = {},
): Promise<ChatCompletionResult> {
  const cfg = options.config ?? getLlmGatewayConfig();
  const targets: LlmProviderTarget[] =
    cfg.providers && cfg.providers.length > 0
      ? cfg.providers.map((p) => ({
          ...p,
          model: p.id === "custom" && options.model ? options.model : p.model,
        }))
      : cfg.configured && cfg.baseUrl
        ? [
            {
              id: "custom",
              label: "Custom Gateway",
              baseUrl: cfg.baseUrl,
              apiKey: cfg.apiKey,
              model: options.model || cfg.defaultModel,
            },
          ]
        : [];

  if (targets.length === 0) {
    throw new Error("Belum ada provider LLM yang dikonfigurasi.");
  }

  const failures: string[] = [];
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const hasFallback = i < targets.length - 1;
    try {
      return await callSingleProvider(target, messages, {
        temperature: options.temperature ?? 0.2,
        maxTokens: options.maxTokens ?? 700,
        timeoutMs: cfg.timeoutMs,
        maxRetries: cfg.maxRetries,
        hasFallback,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : `${target.label} gagal`;
      failures.push(msg);
      if (hasFallback) {
        logEvent("warn", "llm_failover", { failedProvider: target.id, nextProvider: targets[i + 1].id, error: msg });
      }
    }
  }

  throw new Error(failures.length === 1 ? failures[0] : `Semua provider LLM gagal: ${failures.join(" | ")}`);
}
