import { z } from "zod";

export const demoPath = "/demo-lowongan.html";
const localOrigins = new Set(["http://localhost:3000", "http://127.0.0.1:3000"]);
const maxBodyBytes = 32 * 1024;
const windowMs = 60_000;
const maxSaves = 15;
const requestWindows = new Map<string, { until: number; saves: number }>();
let nextCleanup = 0;

export const extensionDraft = z.strictObject({
  title: z.string().trim().min(1).max(160),
  company: z.string().max(160),
  location: z.string().max(140),
  description: z.string().max(4000),
});

export function demoRequestOrigin(request: Request) {
  const url = new URL(request.url);
  const origin = `${url.protocol}//${request.headers.get("host") ?? url.host}`;
  if (!localOrigins.has(origin) || request.headers.get("x-autoapply-extension") !== "1" || request.headers.get("sec-fetch-site") !== "same-origin") return null;
  const referer = URL.parse(request.headers.get("referer") ?? "");
  if (referer?.origin !== origin || referer.pathname !== demoPath) return null;
  if (request.method === "POST" && request.headers.get("origin") !== origin) return null;
  return origin;
}

export async function readDemoJson(request: Request): Promise<{ body: unknown } | { error: 400 | 413 | 415 }> {
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") return { error: 415 };
  if (Number(request.headers.get("content-length")) > maxBodyBytes) return { error: 413 };
  const body = request.body?.getReader();
  if (!body) return { error: 400 };
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let json = "";
  try {
    for (;;) {
      const chunk = await body.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBodyBytes) {
        await body.cancel();
        return { error: 413 };
      }
      json += decoder.decode(chunk.value, { stream: true });
    }
    return { body: JSON.parse(json + decoder.decode()) as unknown };
  } catch { return { error: 400 }; }
  finally { body.releaseLock(); }
}

export function takeSaveSlot(userId: string, now = Date.now()) {
  if (now >= nextCleanup) {
    for (const [id, entry] of requestWindows) if (entry.until <= now) requestWindows.delete(id);
    nextCleanup = now + windowMs;
  }
  let entry = requestWindows.get(userId);
  if (!entry || entry.until <= now) {
    entry = { until: now + windowMs, saves: 0 };
    requestWindows.set(userId, entry);
  }
  if (entry.saves >= maxSaves) return false;
  entry.saves++;
  return true;
}
