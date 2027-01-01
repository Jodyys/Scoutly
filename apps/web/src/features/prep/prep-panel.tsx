"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Download, FileText, Printer, Save, ShieldAlert, Sparkles } from "lucide-react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { generateDocumentAction, saveDocumentAction } from "./actions";
import type { ApplicationDocumentRow, PrepDocType } from "./generator";
import type { ResolvedPlatformPolicy } from "./policies";

const POLICY_COLORS: Record<ResolvedPlatformPolicy["policy"], string> = {
  AUTO_APPLY_ALLOWED: "#22c55e",
  ASSISTED_APPLY: "#38bdf8",
  MANUAL_ONLY: "#f59e0b",
  DISABLED: "#ef4444",
};

export function PrepPanel({
  jobId,
  jobTitle,
  policy,
  initialDocuments,
}: {
  jobId: string;
  jobTitle: string;
  policy: ResolvedPlatformPolicy;
  initialDocuments: ApplicationDocumentRow[];
}) {
  const [activeTab, setActiveTab] = useState<PrepDocType>("tailored_cv");
  const [docs, setDocs] = useState<Record<PrepDocType, ApplicationDocumentRow | null>>({
    tailored_cv: initialDocuments.find((d) => d.doc_type === "tailored_cv") ?? null,
    cover_letter: initialDocuments.find((d) => d.doc_type === "cover_letter") ?? null,
  });
  const [drafts, setDrafts] = useState<Record<PrepDocType, string>>({
    tailored_cv: initialDocuments.find((d) => d.doc_type === "tailored_cv")?.content_markdown ?? "",
    cover_letter: initialDocuments.find((d) => d.doc_type === "cover_letter")?.content_markdown ?? "",
  });
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  const currentDoc = docs[activeTab];
  const currentDraft = drafts[activeTab];
  const isDirty = Boolean(currentDoc && currentDraft.trim() !== currentDoc.content_markdown.trim());

  const handleGenerate = () => {
    setNotice(null);
    startTransition(async () => {
      const res = await generateDocumentAction(jobId, activeTab);
      if (res.error) {
        setNotice({ tone: "error", text: res.error });
        return;
      }
      if (res.document) {
        setDocs((prev) => ({ ...prev, [activeTab]: res.document! }));
        setDrafts((prev) => ({ ...prev, [activeTab]: res.document!.content_markdown }));
        setNotice({
          tone: "success",
          text: res.document.fallback_used
            ? "Dokumen disusun dengan template deterministik (tambahkan API key LLM untuk penyusunan AI penuh)."
            : `Dokumen selesai disusun (${res.document.model_used}).`,
        });
      }
    });
  };

  const handleSave = () => {
    if (!currentDoc) return;
    setNotice(null);
    startTransition(async () => {
      const res = await saveDocumentAction(jobId, currentDoc.id, currentDraft);
      if (res.error) {
        setNotice({ tone: "error", text: res.error });
        return;
      }
      if (res.document) {
        setDocs((prev) => ({ ...prev, [activeTab]: res.document! }));
        setDrafts((prev) => ({ ...prev, [activeTab]: res.document!.content_markdown }));
        setNotice({ tone: "success", text: "Perubahan dokumen disimpan." });
      }
    });
  };

  const handleCopy = async () => {
    if (!currentDraft) return;
    try {
      await navigator.clipboard.writeText(currentDraft);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice({ tone: "error", text: "Gagal menyalin ke clipboard." });
    }
  };

  const handleDownload = () => {
    if (!currentDraft) return;
    const slug = (jobTitle || "scoutly-doc")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50);
    const filename = `${activeTab === "tailored_cv" ? "cv" : "cover-letter"}-${slug || "lamaran"}.md`;
    const blob = new Blob([currentDraft], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    if (!currentDraft) return;
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const inline = (s: string) =>
      esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>");

    const htmlLines: string[] = [];
    let inList = false;
    for (const rawLine of currentDraft.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) {
        if (inList) { htmlLines.push("</ul>"); inList = false; }
        continue;
      }
      if (line.startsWith("### ")) {
        if (inList) { htmlLines.push("</ul>"); inList = false; }
        htmlLines.push(`<h3>${inline(line.slice(4))}</h3>`);
      } else if (line.startsWith("## ")) {
        if (inList) { htmlLines.push("</ul>"); inList = false; }
        htmlLines.push(`<h2>${inline(line.slice(3))}</h2>`);
      } else if (line.startsWith("# ")) {
        if (inList) { htmlLines.push("</ul>"); inList = false; }
        htmlLines.push(`<h1>${inline(line.slice(2))}</h1>`);
      } else if (/^[-*•]\s+/.test(line)) {
        if (!inList) { htmlLines.push("<ul>"); inList = true; }
        htmlLines.push(`<li>${inline(line.replace(/^[-*•]\s+/, ""))}</li>`);
      } else {
        if (inList) { htmlLines.push("</ul>"); inList = false; }
        htmlLines.push(`<p>${inline(line)}</p>`);
      }
    }
    if (inList) htmlLines.push("</ul>");

    const win = window.open("", "_blank", "width=860,height=1050");
    if (!win) {
      setNotice({ tone: "error", text: "Popup diblokir browser. Izinkan popup untuk cetak/unduh PDF." });
      return;
    }
    const docTitle = `${activeTab === "tailored_cv" ? "CV" : "Cover Letter"} - ${jobTitle}`;
    win.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"/><title>${esc(docTitle)}</title><style>
      @page { size: A4; margin: 14mm 16mm; }
      body { font-family: Inter, "Segoe UI", Arial, sans-serif; color: #111827; font-size: 10.5pt; line-height: 1.5; max-width: 740px; margin: 0 auto; padding: 16px; }
      h1 { font-size: 18pt; margin: 0 0 4px; letter-spacing: -0.02em; }
      h2 { font-size: 11.5pt; margin: 14px 0 6px; padding-bottom: 3px; border-bottom: 1px solid #d1d5db; text-transform: uppercase; letter-spacing: 0.04em; color: #111827; }
      h3 { font-size: 10.5pt; margin: 8px 0 2px; color: #1f2937; }
      p { margin: 4px 0; }
      ul { margin: 4px 0 8px; padding-left: 18px; }
      li { margin: 2px 0; }
      @media print { body { padding: 0; } }
    </style></head><body>${htmlLines.join("\n")}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  return (
    <section className="panel form-section stack">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <h2 style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <FileText size={18} /> Persiapan Lamaran (Tailored CV &amp; Cover Letter)
          </h2>
          <p className="field-hint">
            Disusun khusus dari profil terverifikasi Anda — tanpa mengarang pengalaman atau skill.
          </p>
        </div>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "4px 10px",
            borderRadius: "999px",
            fontSize: "0.78rem",
            fontWeight: 600,
            border: `1px solid ${POLICY_COLORS[policy.policy]}`,
            color: POLICY_COLORS[policy.policy],
          }}
        >
          <ShieldAlert size={13} /> {policy.label} ({policy.domain})
        </span>
      </div>

      <p className="field-hint" style={{ marginTop: "-4px" }}>{policy.notes}</p>

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
        <Button
          type="button"
          variant={activeTab === "tailored_cv" ? "default" : "outline"}
          onClick={() => { setActiveTab("tailored_cv"); setNotice(null); }}
        >
          Tailored CV (Markdown)
        </Button>
        <Button
          type="button"
          variant={activeTab === "cover_letter" ? "default" : "outline"}
          onClick={() => { setActiveTab("cover_letter"); setNotice(null); }}
        >
          Cover Letter
        </Button>
        <Button type="button" variant="outline" disabled={pending || policy.policy === "DISABLED"} onClick={handleGenerate}>
          <Sparkles size={15} /> {pending ? "Menyusun…" : currentDoc ? "Susun Ulang" : "Susun Dokumen"}
        </Button>
      </div>

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      {!currentDoc ? (
        <p className="field-hint">
          Belum ada {activeTab === "tailored_cv" ? "Tailored CV" : "Cover Letter"} untuk lowongan ini. Klik <strong>Susun Dokumen</strong> untuk membuat draf siap pakai.
        </p>
      ) : (
        <div className="stack">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <strong style={{ fontSize: "0.95rem" }}>{currentDoc.title}</strong>
            <span className="field-hint">
              Model: <code>{currentDoc.model_used}</code>
              {currentDoc.fallback_used ? " · Template fallback" : ""}
            </span>
          </div>

          {currentDoc.highlights.length > 0 && (
            <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.86rem", opacity: 0.9 }}>
              {currentDoc.highlights.map((h, i) => <li key={i}>{h}</li>)}
            </ul>
          )}

          <textarea
            value={currentDraft}
            onChange={(e) => setDrafts((prev) => ({ ...prev, [activeTab]: e.target.value }))}
            rows={14}
            style={{
              width: "100%",
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: "0.85rem",
              lineHeight: 1.55,
              padding: "12px",
              borderRadius: "8px",
            }}
          />

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <Button type="button" disabled={pending || !isDirty} onClick={handleSave}>
              <Save size={15} /> Simpan Perubahan
            </Button>
            <Button type="button" variant="outline" onClick={handleCopy}>
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Tersalin" : "Salin Teks"}
            </Button>
            <Button type="button" variant="outline" onClick={handleExportPdf}>
              <Printer size={15} /> Unduh PDF (ATS)
            </Button>
            <Button type="button" variant="outline" onClick={handleDownload}>
              <Download size={15} /> Unduh .md
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
