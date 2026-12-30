import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/auth";
import { emptyJob, jobSchema, jobValues } from "@/features/jobs/schema";
import { defaultPreferences } from "@/features/matching/preferences";
import { notifyNewJob } from "@/features/telegram/notifications";

const queryMock = vi.fn();
vi.mock("@/lib/db", () => ({
  query: (...args: unknown[]) => queryMock(...args),
}));
vi.mock("@/features/matching/data", () => ({
  getJobPreferences: async () => ({ preferences: { ...defaultPreferences, keywords: ["DevOps"] } }),
}));
vi.mock("@/features/profile/data", () => ({ getCandidateProfile: async () => ({ profile: null }) }));

const owner: SessionUser = { id: "owner", email: "owner@example.com", email_verified_at: "2026-11-27T00:00:00.000Z" };
const job = jobValues(jobSchema.parse({
  ...emptyJob(), title: "DevOps Engineer", source_url: "https://example.com/jobs/devops", notes: "Catatan privat",
  description: "Mengelola infrastruktur cloud dan meningkatkan keandalan pipeline rilis tim.",
}));
const fetchMock = vi.fn();

function setTelegramEnabled(enabled: boolean) {
  queryMock.mockResolvedValue({ rows: [{ enabled, minimum_score: 80 }] });
}

beforeEach(() => {
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:test");
  vi.stubEnv("TELEGRAM_CHAT_ID", "456");
  vi.stubEnv("TELEGRAM_ACCOUNT_EMAIL", owner.email);
  fetchMock.mockReset().mockResolvedValue(Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetchMock);
  setTelegramEnabled(true);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  queryMock.mockReset();
});

it("mengirim lowongan cocok tanpa catatan pribadi", async () => {
  expect(await notifyNewJob(owner, job)).toBe("terkirim");
  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe("https://api.telegram.org/bot123:test/sendMessage");
  expect(JSON.parse(request.body)).toMatchObject({ chat_id: "456", text: "Lowongan cocok 100%\nDevOps Engineer\nhttps://example.com/jobs/devops" });
});

it("melewati akun lain, notifikasi mati, dan lowongan di bawah ambang", async () => {
  await notifyNewJob({ ...owner, email: "other@example.com" }, job);
  setTelegramEnabled(false);
  await notifyNewJob(owner, job);
  setTelegramEnabled(true);
  await notifyNewJob(owner, { ...job, title: "Sales Manager" });
  await notifyNewJob(owner, { ...job, description: null });
  expect(fetchMock).not.toHaveBeenCalled();
});

it("mengembalikan status gagal jika API Telegram menolak pesan", async () => {
  fetchMock.mockResolvedValue(Response.json({ ok: false }, { status: 403 }));
  expect(await notifyNewJob(owner, job)).toBe("gagal");
});
