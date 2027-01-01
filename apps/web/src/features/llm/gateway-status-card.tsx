"use client";

import { useState, useTransition } from "react";
import { Activity } from "lucide-react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { ClearLogsButton } from "@/features/observability/clear-logs-button";
import { testLlmGatewayAction } from "./actions";
import type { LlmRequestRow } from "./matching";

const DAILY_QUOTA_BY_PROVIDER: Record<string, { rpd: number; label: string }> = {
  groq: { rpd: 14400, label: "14.400 req/hari" },
  gemini: { rpd: 1500, label: "1.500 req/hari" },
  cerebras: { rpd: 14400, label: "14.400 req/hari" },
  openrouter: { rpd: 200, label: "200 req/hari" },
  mistral: { rpd: 1000, label: "1.000 req/hari" },
};

export function GatewayStatusCard({
  configured,
  providers,
  recentRequests,
}: {
  configured: boolean;
  providers: Array<{ id: string; label: string; model: string; url: string }>;
  recentRequests: LlmRequestRow[];
}) {
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const handleTest = () => {
    setNotice(null);
    startTransition(async () => {
      const res = await testLlmGatewayAction();
      if (res.error) setNotice({ tone: "error", text: res.error });
      else setNotice({ tone: "success", text: `AI Gateway terhubung ke ${res.provider ?? "provider"} (${res.model}) dalam ${res.latencyMs} ms.` });
    });
  };

  const agentQuotaList = providers.slice(0, 3).map((provider, idx) => {
    const key = provider.id.toLowerCase();
    const quota = DAILY_QUOTA_BY_PROVIDER[key] ?? { rpd: 1000, label: "1.000 req/hari" };
    const used = recentRequests.filter((r) => {
      const modelMatch = r.model?.toLowerCase().includes(provider.model.toLowerCase()) || r.model?.toLowerCase().includes(key);
      return modelMatch;
    }).length;
    const errorCount = recentRequests.filter((r) => {
      const modelMatch = r.model?.toLowerCase().includes(provider.model.toLowerCase()) || r.model?.toLowerCase().includes(key);
      return modelMatch && r.status === "error";
    }).length;
    const remainingPct = Math.max(0, Math.round(((quota.rpd - used) / quota.rpd) * 100));
    return { provider, idx, quota, used, errorCount, remainingPct };
  });

  return (
    <div className="stack">
      <dl className="account-details">
        <div>
          <dt>Status Gateway</dt>
          <dd>{configured ? `Aktif (${providers.length} AI Agent)` : "Belum dikonfigurasi (Fallback deterministik aktif)"}</dd>
        </div>
      </dl>

      {configured && agentQuotaList.length > 0 && (
        <div className="stats-grid" aria-label="Kuota AI Agent">
          {agentQuotaList.map(({ provider, idx, quota, used, errorCount, remainingPct }) => (
            <div key={provider.id} className="panel" style={{ padding: "0.95rem 1.05rem", display: "grid", gap: "0.45rem" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                <strong style={{ fontSize: "0.88rem" }}>#{idx + 1} {provider.label}</strong>
                <span className={`badge ${errorCount > 0 ? "badge-err" : "badge-ok"}`}>
                  {errorCount > 0 ? "Limit/Error" : "Siap"}
                </span>
              </div>
              <code style={{ fontSize: "0.74rem", width: "fit-content" }}>{provider.model}</code>
              <progress className="dash-progress" value={Math.min(used, quota.rpd)} max={quota.rpd} aria-label={`Kuota ${provider.label}`} />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--muted-foreground)" }}>
                <span>Terpakai: {used}</span>
                <span>Sisa ~{remainingPct}% ({quota.label})</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
        <Button type="button" variant="outline" size="small" disabled={pending || !configured} onClick={handleTest}>
          <Activity size={15} /> {pending ? "Menguji koneksi…" : "Uji Koneksi"}
        </Button>
        {recentRequests.length > 0 && (
          <ClearLogsButton target="llm" label="Hapus Log LLM" />
        )}
      </div>

      {recentRequests.length > 0 && (
        <div className="stack" style={{ marginTop: "4px" }}>
          <strong style={{ fontSize: "0.85rem" }}>Permintaan Terbaru ({recentRequests.length})</strong>
          <ul className="dash-list">
            {recentRequests.slice(0, 8).map((r) => (
              <li key={r.id}>
                <div className="dash-list-main">
                  <div className="log-row-title">
                    <span className={`badge ${r.status === "error" ? "badge-err" : "badge-ok"}`}>{r.status.toUpperCase()}</span>
                    <strong>{r.task_type}</strong>
                    <code>{r.model}</code>
                  </div>
                  <p>{r.latency_ms}ms{r.error_message ? ` · ${r.error_message}` : ""}</p>
                </div>
                <time dateTime={r.created_at}>{new Date(r.created_at).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}</time>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
