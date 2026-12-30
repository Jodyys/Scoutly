"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getJob } from "@/features/jobs/data";
import { callChatCompletion, getLlmGatewayConfig, recordLlmRequest } from "./gateway";
import { evaluateJobWithAI, type MatchEvaluationRow } from "./matching";

export async function runAiMatchAction(jobId: string): Promise<{ evaluation?: MatchEvaluationRow; error?: string }> {
  const { user } = await requireUser();
  const { job, error } = await getJob(jobId);
  if (error || !job) return { error: "Lowongan tidak ditemukan." };

  try {
    const evaluation = await evaluateJobWithAI(user, job);
    revalidatePath(`/lowongan/${jobId}`);
    revalidatePath("/pengaturan");
    return { evaluation };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Gagal menjalankan evaluasi AI." };
  }
}

export async function testLlmGatewayAction(): Promise<{ ok?: boolean; provider?: string; model?: string; latencyMs?: number; error?: string }> {
  const { user } = await requireUser();
  const cfg = getLlmGatewayConfig();
  if (!cfg.configured) {
    return { error: "Belum ada provider LLM yang dikonfigurasi di environment server." };
  }

  const started = Date.now();
  try {
    const res = await callChatCompletion(
      [
        { role: "system", content: "Reply with OK only." },
        { role: "user", content: "Health check" },
      ],
      { model: cfg.defaultModel, temperature: 0, maxTokens: 16, config: cfg },
    );
    await recordLlmRequest({
      userId: user.id,
      taskType: "health_check",
      model: `${res.providerId}:${res.model}`,
      providerUrl: res.providerUrl,
      status: "ok",
      latencyMs: res.latencyMs,
      promptTokens: res.promptTokens,
      completionTokens: res.completionTokens,
    });
    revalidatePath("/pengaturan");
    return { ok: true, provider: res.providerId, model: res.model, latencyMs: res.latencyMs };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Koneksi AI Gateway gagal.";
    await recordLlmRequest({
      userId: user.id,
      taskType: "health_check",
      model: cfg.defaultModel,
      providerUrl: cfg.baseUrl,
      status: "error",
      latencyMs: Date.now() - started,
      errorMessage: msg,
    });
    revalidatePath("/pengaturan");
    return { error: msg };
  }
}
