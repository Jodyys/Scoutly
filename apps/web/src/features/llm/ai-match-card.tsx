"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { runAiMatchAction } from "./actions";
import type { MatchEvaluationRow } from "./matching";

const VERDICT_LABELS: Record<MatchEvaluationRow["verdict"], string> = {
  strong_match: "Strong Match",
  good_match: "Good Match",
  partial_match: "Partial Match",
  weak_match: "Weak Match",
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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <div className="section-heading" style={{ margin: 0 }}>
          <span className="section-icon"><Sparkles size={19} /></span>
          <div>
            <h2>Evaluasi Kecocokan AI</h2>
            <p>Analisis mendalam kekuatan, celah persyaratan, dan saran aksi berbasis profil terverifikasi Anda.</p>
          </div>
        </div>
        <Button type="button" disabled={pending} onClick={handleRun}>
          <Sparkles size={15} /> {pending ? "Menganalisis…" : evaluation ? "Evaluasi Ulang" : "Evaluasi dengan AI"}
        </Button>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {!evaluation ? (
        <p className="field-hint">Belum ada evaluasi AI untuk lowongan ini. Klik tombol di atas untuk menghasilkan analisis terstruktur.</p>
      ) : (
        <div className="stack">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <strong style={{ fontSize: "1.4rem" }}>{evaluation.ai_score}%</strong>
            <span className="badge">{VERDICT_LABELS[evaluation.verdict]}</span>
            <span className="badge">Model: {evaluation.model_used}</span>
            {evaluation.fallback_used && <span className="badge">Mode Fallback Deterministik</span>}
          </div>
          <p style={{ margin: 0, lineHeight: 1.55 }}>{evaluation.summary}</p>

          {evaluation.strengths.length > 0 && (
            <div>
              <h3 style={{ margin: "0 0 6px", fontSize: "0.95rem" }}>Kekuatan Utama</h3>
              <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "4px" }}>
                {evaluation.strengths.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </div>
          )}

          {evaluation.gaps.length > 0 && (
            <div>
              <h3 style={{ margin: "0 0 6px", fontSize: "0.95rem" }}>Celah / Risiko</h3>
              <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "4px" }}>
                {evaluation.gaps.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </div>
          )}

          {evaluation.recommended_actions.length > 0 && (
            <div>
              <h3 style={{ margin: "0 0 6px", fontSize: "0.95rem" }}>Saran Aksi</h3>
              <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "4px" }}>
                {evaluation.recommended_actions.map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
