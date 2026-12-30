import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildJobInlineKeyboard,
  handleTelegramUpdate,
  parseBotCommand,
  parseCallbackAction,
  verifyTelegramWebhookSecret,
} from "@/features/telegram/bot";

const queryMock = vi.fn();
vi.mock("@/lib/db", () => ({
  query: (...args: unknown[]) => queryMock(...args),
}));

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:test-token");
  vi.stubEnv("TELEGRAM_CHAT_ID", "999888");
  vi.stubEnv("TELEGRAM_ACCOUNT_EMAIL", "owner@example.com");
  fetchMock.mockReset().mockResolvedValue(Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetchMock);
  queryMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Telegram Bot Helpers", () => {
  it("verifies webhook secret with timing-safe equality", () => {
    expect(verifyTelegramWebhookSecret("super-secret", "super-secret")).toBe(true);
    expect(verifyTelegramWebhookSecret("wrong-secret", "super-secret")).toBe(false);
    expect(verifyTelegramWebhookSecret(null, "super-secret")).toBe(false);
    expect(verifyTelegramWebhookSecret("super-secret", "")).toBe(false);
  });

  it("parses commands with optional @BotName suffix", () => {
    expect(parseBotCommand("/status")).toBe("status");
    expect(parseBotCommand("/jobs@ScoutlyBot extra")).toBe("jobs");
    expect(parseBotCommand("/PAUSE")).toBe("pause");
    expect(parseBotCommand("/unknown")).toBeNull();
    expect(parseBotCommand("halo")).toBeNull();
  });

  it("parses valid UUID callback payloads and builds inline keyboard", () => {
    const jobId = "11111111-2222-3333-4444-555555555555";
    expect(parseCallbackAction(`save:${jobId}`)).toEqual({ action: "save", jobId });
    expect(parseCallbackAction(`prep:${jobId}`)).toEqual({ action: "prep", jobId });
    expect(parseCallbackAction(`applied:${jobId}`)).toEqual({ action: "applied", jobId });
    expect(parseCallbackAction("save:not-a-uuid")).toBeNull();
    expect(parseCallbackAction("delete:11111111-2222-3333-4444-555555555555")).toBeNull();

    const kb = buildJobInlineKeyboard(jobId);
    expect(kb.inline_keyboard).toHaveLength(2);
    expect(kb.inline_keyboard[0][0].callback_data).toBe(`save:${jobId}`);
  });
});

describe("Two-Way Telegram Update Handler", () => {
  it("rejects unauthorized chat IDs without calling Telegram API", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ id: "evt-1" }] });
    const res = await handleTelegramUpdate({
      update_id: 1001,
      message: { message_id: 1, chat: { id: 123456 }, text: "/status" },
    });
    expect(res).toEqual({ handled: false, reason: "unauthorized_chat" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles /pause command and skips duplicate update_id", async () => {
    // 1st call: resolveOwnerUser -> claimUpdateId (claimed) -> upsert telegram_preferences
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: "user-1", email: "owner@example.com", email_verified_at: "2026-12-01T00:00:00Z" }] })
      .mockResolvedValueOnce({ rows: [{ id: "evt-2" }] })
      .mockResolvedValueOnce({ rows: [] });

    const first = await handleTelegramUpdate({
      update_id: 2002,
      message: { message_id: 2, chat: { id: 999888 }, text: "/pause" },
    });
    expect(first).toEqual({ handled: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).text).toContain("dijeda");

    // 2nd call with same update_id: resolveOwnerUser -> claimUpdateId returns empty (duplicate)
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: "user-1", email: "owner@example.com", email_verified_at: "2026-12-01T00:00:00Z" }] })
      .mockResolvedValueOnce({ rows: [] });

    const dup = await handleTelegramUpdate({
      update_id: 2002,
      message: { message_id: 2, chat: { id: 999888 }, text: "/pause" },
    });
    expect(dup).toEqual({ handled: false, reason: "duplicate_update" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("handles inline save callback_query", async () => {
    const jobId = "11111111-2222-3333-4444-555555555555";
    queryMock
      .mockResolvedValueOnce({ rows: [{ id: "user-1", email: "owner@example.com", email_verified_at: "2026-12-01T00:00:00Z" }] })
      .mockResolvedValueOnce({ rows: [{ id: "evt-3" }] })
      .mockResolvedValueOnce({ rows: [{ id: jobId, title: "Go Engineer", company: "Scoutly" }] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await handleTelegramUpdate({
      update_id: 3003,
      callback_query: {
        id: "cb-1",
        message: { chat: { id: 999888 } },
        data: `save:${jobId}`,
      },
    });

    expect(res).toEqual({ handled: true });
    expect(fetchMock).toHaveBeenCalledTimes(2); // answerCallbackQuery + sendMessage
    expect(fetchMock.mock.calls[0][0]).toContain("/answerCallbackQuery");
    expect(fetchMock.mock.calls[1][0]).toContain("/sendMessage");
  });
});
