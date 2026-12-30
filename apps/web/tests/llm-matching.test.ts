import { afterEach, describe, expect, it, vi } from "vitest";
import { callChatCompletion, extractJsonObject, sanitizeProviderUrl } from "@/features/llm/gateway";
import { aiMatchOutputSchema, buildDeterministicFallback, scoreToVerdict } from "@/features/llm/matching";

describe("LLM Gateway helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("extracts JSON from plain text and markdown fences", () => {
    expect(extractJsonObject('{"ai_score":88,"verdict":"strong_match"}')).toEqual({
      ai_score: 88,
      verdict: "strong_match",
    });

    const fenced = 'Here is the analysis:\n```json\n{"ai_score": 72, "verdict": "good_match"}\n```';
    expect(extractJsonObject(fenced)).toEqual({ ai_score: 72, verdict: "good_match" });

    expect(() => extractJsonObject("no json here")).toThrow();
  });

  it("sanitizes provider URLs by stripping query params and credentials", () => {
    expect(sanitizeProviderUrl("https://user:secret@llm.example.com/v1?api_key=123")).toBe("https://llm.example.com/v1");
  });

  it("retries transient 503 errors and returns parsed completion", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Service Unavailable", { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: "gemini-2.5-flash",
            choices: [{ message: { content: '{"ai_score":85,"verdict":"strong_match"}' } }],
            usage: { prompt_tokens: 120, completion_tokens: 45 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await callChatCompletion([{ role: "user", content: "hi" }], {
      config: {
        configured: true,
        baseUrl: "https://llm.example.com",
        apiKey: "test-key",
        defaultModel: "auto",
        matchingModel: "auto",
        timeoutMs: 5000,
        maxRetries: 1,
      },
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.model).toBe("gemini-2.5-flash");
    expect(res.promptTokens).toBe(120);
    expect(res.completionTokens).toBe(45);
  });

  it("fails over immediately to next provider on 429 rate limit", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Rate limit exceeded", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: "gemini-2.5-flash",
            choices: [{ message: { content: "OK" } }],
            usage: { prompt_tokens: 10, completion_tokens: 2 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await callChatCompletion([{ role: "user", content: "ping" }], {
      config: {
        configured: true,
        baseUrl: "https://api.groq.com/openai/v1",
        apiKey: "groq-key",
        defaultModel: "llama-3.3-70b-versatile",
        matchingModel: "llama-3.3-70b-versatile",
        timeoutMs: 5000,
        maxRetries: 2,
        providers: [
          {
            id: "groq",
            label: "Groq",
            baseUrl: "https://api.groq.com/openai/v1",
            apiKey: "groq-key",
            model: "llama-3.3-70b-versatile",
          },
          {
            id: "gemini",
            label: "Google Gemini",
            baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
            apiKey: "gemini-key",
            model: "gemini-2.5-flash",
          },
        ],
      },
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(fetchMock.mock.calls[1]?.[0]).toBe("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
    expect(res.providerId).toBe("gemini");
    expect(res.model).toBe("gemini-2.5-flash");
  });

  it("aggregates errors when all failover providers fail", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("Rate limit", { status: 429 }))
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      callChatCompletion([{ role: "user", content: "ping" }], {
        config: {
          configured: true,
          baseUrl: "https://api.groq.com/openai/v1",
          apiKey: "groq-key",
          defaultModel: "llama-3.3-70b-versatile",
          matchingModel: "llama-3.3-70b-versatile",
          timeoutMs: 5000,
          maxRetries: 0,
          providers: [
            { id: "groq", label: "Groq", baseUrl: "https://api.groq.com/openai/v1", apiKey: "k1", model: "m1" },
            { id: "cerebras", label: "Cerebras", baseUrl: "https://api.cerebras.ai/v1", apiKey: "k2", model: "m2" },
          ],
        },
      }),
    ).rejects.toThrow(/Groq.*Cerebras/);
  });
});

describe("AI match schema & deterministic fallback", () => {
  it("maps scores to verdicts accurately", () => {
    expect(scoreToVerdict(85)).toBe("strong_match");
    expect(scoreToVerdict(70)).toBe("good_match");
    expect(scoreToVerdict(50)).toBe("partial_match");
    expect(scoreToVerdict(30)).toBe("weak_match");
  });

  it("validates structured AI output and builds deterministic fallback", () => {
    const parsed = aiMatchOutputSchema.parse({
      ai_score: 82,
      verdict: "strong_match",
      summary: "Kandidat sangat cocok pada stack TypeScript dan PostgreSQL.",
      strengths: ["TypeScript & Next.js cocok"],
      gaps: ["Belum ada pengalaman Kubernetes"],
      recommended_actions: ["Tonjolkan proyek Docker & Postgres di CV"],
    });
    expect(parsed.ai_score).toBe(82);

    const fallback = buildDeterministicFallback(
      {
        score: 72,
        activeWeight: 50,
        configuredWeight: 100,
        reason: "",
        salary: null,
        factors: [
          { key: "weight_skills", weight: 30, score: 100, checks: [{ label: "TypeScript", met: true }] },
          { key: "weight_location", weight: 20, score: 0, checks: [{ label: "Jakarta", met: false }] },
        ],
      },
      { title: "Backend Engineer", company: "Scoutly Labs" },
    );

    expect(fallback.ai_score).toBe(72);
    expect(fallback.verdict).toBe("good_match");
    expect(fallback.strengths).toHaveLength(1);
    expect(fallback.gaps).toHaveLength(1);
    expect(fallback.recommended_actions.length).toBeGreaterThan(0);
  });
});
