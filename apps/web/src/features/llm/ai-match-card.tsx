"use client";

import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { runAiMatchAction } from "./actions";
import type { MatchEvaluationRow } from "./matching";

const VERDICT_LABELS: Record<MatchEvaluationRow["verdict"], string> = {
  strong_match: "Sangat Cocok",
  good_match: "Cocok",
  partial_match: "Cukup Cocok",
  weak_match: "Kurang Cocok",
};

export function AiMatchCard({ jobId, initial }: { jobId: string; initial: MatchEvaluationRow | null }) {
  const [evaluation, setEvaluation] = useState<MatchEvaluationRow | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleRun = () => {
    setError(null);
    startTransition(async () => {
      try {
        const res = await runAiMatchAction(jobId);
        if (res.error) setError(res.error);
        else if (res.evaluation) setEvaluation(res.evaluation);
      } catch {
        setError("Gagal mengevaluasi lowongan.");
      }
    });
  };

  return (
    <section className="panel form-section stack" style={{ gap: "0.9rem" }}>
      <div className="clean-card-bar">
        <h2>Kecocokan</h2>
        <Button type="button" size="small" variant="outline" disabled={pending} onClick={handleRun}>
          <RefreshCw size={13} /> {pending ? "Memproses…" : evaluation ? "Cek Ulang" : "Cek Skor"}
        </Button>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {!evaluation ? (
        <p className="field-hint" style={{ margin: 0 }}>Belum dievaluasi.</p>
      ) : (
        <div className="stack" style={{ gap: "0.75rem" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "0.65rem" }}>
            <strong style={{ fontSize: "1.85rem", lineHeight: 1, color: "#1C1917" }}>{evaluation.ai_score}%</strong>
            <span className="warm-coral-badge">{VERDICT_LABELS[evaluation.verdict]}</span>
          </div>
          <p style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.6, color: "#44403C" }}>{evaluation.summary}</p>

          {(evaluation.strengths.length > 0 || evaluation.gaps.length > 0) && (
            <details className="job-advanced">
              <summary style={{ color: "#1C1917" }}>Rincian kecocokan</summary>
              <div className="stack" style={{ marginTop: "0.65rem", gap: "0.6rem" }}>
                {evaluation.strengths.length > 0 && (
                  <div className="repeat-block" style={{ margin: 0, padding: "0.8rem" }}>
                    <strong style={{ fontSize: "0.8rem", color: "#1C1917" }}>Cocok</strong>
                    <ul style={{ margin: "0.35rem 0 0", paddingLeft: "1.05rem", display: "grid", gap: "0.2rem", fontSize: "0.84rem" }}>
                      {evaluation.strengths.slice(0, 3).map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                  </div>
                )}
                {evaluation.gaps.length > 0 && (
                  <div className="repeat-block" style={{ margin: 0, padding: "0.8rem" }}>
                    <strong style={{ fontSize: "0.8rem", color: "#1C1917" }}>Catatan</strong>
                    <ul style={{ margin: "0.35rem 0 0", paddingLeft: "1.05rem", display: "grid", gap: "0.2rem", fontSize: "0.84rem" }}>
                      {evaluation.gaps.slice(0, 3).map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
