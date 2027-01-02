"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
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
        setError("Gagal menghubungi layanan evaluasi AI.");
      }
    });
  };

  return (
    <section className="panel form-section stack">
      <div className="section-heading" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
          <span className="section-icon"><Sparkles size={18} /></span>
          <div>
            <h2>Evaluasi AI</h2>
            <p>Cek kecocokan profil dengan lowongan ini.</p>
          </div>
        </div>
        <Button type="button" size="small" disabled={pending} onClick={handleRun}>
          <Sparkles size={14} /> {pending ? "Menganalisis…" : evaluation ? "Ulangi" : "Analisis AI"}
        </Button>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {!evaluation ? (
        <p className="field-hint" style={{ margin: 0 }}>Klik <strong>Analisis AI</strong> untuk melihat skor dan saran singkat.</p>
      ) : (
        <div className="stack" style={{ gap: "0.8rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
            <strong style={{ fontSize: "1.55rem", color: "#1C1917" }}>{evaluation.ai_score}%</strong>
            <span className="warm-coral-badge">{VERDICT_LABELS[evaluation.verdict]}</span>
          </div>
          <p style={{ margin: 0, fontSize: "0.9rem", lineHeight: 1.6, color: "#44403C" }}>{evaluation.summary}</p>

          {(evaluation.strengths.length > 0 || evaluation.gaps.length > 0 || evaluation.recommended_actions.length > 0) && (
            <details className="job-advanced">
              <summary style={{ color: "#E85D3F" }}>Lihat detail analisis</summary>
              <div className="stack" style={{ marginTop: "0.7rem", gap: "0.7rem" }}>
                {evaluation.strengths.length > 0 && (
                  <div className="repeat-block" style={{ margin: 0 }}>
                    <strong style={{ fontSize: "0.84rem", color: "#1C1917" }}>Kekuatan</strong>
                    <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.1rem", display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
                      {evaluation.strengths.map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                  </div>
                )}
                {evaluation.gaps.length > 0 && (
                  <div className="repeat-block" style={{ margin: 0 }}>
                    <strong style={{ fontSize: "0.84rem", color: "#1C1917" }}>Perlu Diperhatikan</strong>
                    <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.1rem", display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
                      {evaluation.gaps.map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                  </div>
                )}
                {evaluation.recommended_actions.length > 0 && (
                  <div className="repeat-block" style={{ margin: 0 }}>
                    <strong style={{ fontSize: "0.84rem", color: "#1C1917" }}>Saran Aksi</strong>
                    <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.1rem", display: "grid", gap: "0.25rem", fontSize: "0.85rem" }}>
                      {evaluation.recommended_actions.map((item, i) => <li key={i}>{item}</li>)}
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
