import path from "node:path";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().trim().min(1).optional(),
  STORAGE_DIR: z.string().trim().min(1).optional(),
  TELEGRAM_BOT_TOKEN: z.string().trim().optional(),
  TELEGRAM_CHAT_ID: z.string().trim().optional(),
  TELEGRAM_ACCOUNT_EMAIL: z.string().trim().optional(),
  TELEGRAM_WEBHOOK_SECRET: z.string().trim().optional(),
  JSEARCH_RAPIDAPI_KEY: z.string().trim().optional(),
  JOOBLE_API_KEY: z.string().trim().optional(),
  LLM_BASE_URL: z.string().trim().optional(),
  LLM_API_KEY: z.string().trim().optional(),
  LLM_DEFAULT_MODEL: z.string().trim().default("auto"),
  LLM_TIMEOUT_SECONDS: z.coerce.number().int().min(5).max(300).default(45),
  LLM_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  LLM_PROVIDER_ORDER: z.string().trim().default("custom,groq,cerebras,gemini,openrouter,mistral"),
  GROQ_API_KEY: z.string().trim().optional(),
  GROQ_MODEL: z.string().trim().default("qwen/qwen3.8-27b"),
  CEREBRAS_API_KEY: z.string().trim().optional(),
  CEREBRAS_MODEL: z.string().trim().default("llama3.1-8b"),
  GEMINI_API_KEY: z.string().trim().optional(),
  GEMINI_MODEL: z.string().trim().default("gemini-3.5-flash-lite"),
  OPENROUTER_API_KEY: z.string().trim().optional(),
  OPENROUTER_MODEL: z.string().trim().default("openrouter/free"),
  MISTRAL_API_KEY: z.string().trim().optional(),
  MISTRAL_MODEL: z.string().trim().default("mistral-small-latest"),
});

export function getEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
  }
  return parsed.data;
}

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getStorageDir() {
  const configured = process.env.STORAGE_DIR?.trim();
  return path.resolve(/*turbopackIgnore: true*/ configured || path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "documents"));
}
