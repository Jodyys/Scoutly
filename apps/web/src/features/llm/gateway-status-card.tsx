"use client";

import { useState, useTransition } from "react";
import { Activity } from "lucide-react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { testLlmGatewayAction } from "./actions";
import type { LlmRequestRow } from "./matching";

export function GatewayStatusCard({
  configured,
  providerUrl,
  defaultModel,
  matchingModel,
  recentRequests,
}: {
  configured: boolean;
  providerUrl: string;
  defaultModel: string;
  matchingModel: string;
  recentRequests: LlmRequestRow[];
}) {
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const handleTest = () => {
    setNotice(null);
    startTransition(async () => {
      const res = await testLlmGatewayAction();
      if (res.error) setNotice({ tone: "error", text: res.error });
      else setNotice({ tone: "success", text: `AI Gateway terhubung (${res.model}) dalam ${res.latencyMs} ms.` });
    });
  };

  return (
    <div className="stack">
      <dl className="account-details">
        <div><dt>Status Gateway</dt><dd>{configured ? "Terkonfigurasi" : "Belum dikonfigurasi (Fallback deterministik aktif)"}</dd></div>
        <div><dt>Endpoint</dt><dd>{configured ? providerUrl : "Set LLM_BASE_URL di .env"}</dd></div>
        <div><dt>Model Default / Matching</dt><dd>{defaultModel} / {matchingModel}</dd></div>
      </dl>

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      <div>
        <Button type="button" variant="outline" disabled={pending || !configured} onClick={handleTest}>
          <Activity size={15} /> {pending ? "Menguji koneksi…" : "Uji Koneksi AI Gateway"}
        </Button>
      </div>

      {recentRequests.length > 0 && (
        <div className="stack" style={{ marginTop: "8px" }}>
          <strong style={{ fontSize: "0.9rem" }}>Log Permintaan LLM Terbaru ({recentRequests.length})</strong>
          {recentRequests.slice(0, 8).map((r) => (
            <div key={r.id} style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "0.82rem", borderBottom: "1px solid var(--border, rgba(255,255,255,0.08))", paddingBottom: "6px" }}>
              <span>
                <strong>[{r.status.toUpperCase()}]</strong> {r.task_type} · <code>{r.model}</code> · {r.latency_ms}ms
                {r.error_message ? ` — ${r.error_message}` : ""}
              </span>
              <span style={{ opacity: 0.65, whiteSpace: "nowrap" }}>{new Date(r.created_at).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" })}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
