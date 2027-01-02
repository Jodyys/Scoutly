"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Download, FileText, Printer, Save, Sparkles } from "lucide-react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { generateDocumentAction, saveDocumentAction } from "./actions";
import type { ApplicationDocumentRow, PrepDocType } from "./generator";
import type { ResolvedPlatformPolicy } from "./policies";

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
      <div className="section-heading" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
          <span className="section-icon"><FileText size={18} /></span>
          <div>
            <h2>Persiapan Lamaran</h2>
            <p>Buat CV & Cover Letter khusus lowongan ini.</p>
          </div>
        </div>
        <Button type="button" size="small" disabled={pending || policy.policy === "DISABLED"} onClick={handleGenerate}>
          <Sparkles size={14} /> {pending ? "Menyusun…" : currentDoc ? "Susun Ulang" : "Buat Draf"}
        </Button>
      </div>

      <div className="warm-chips-row">
        <button
          type="button"
          className={`warm-chip${activeTab === "tailored_cv" ? " active" : ""}`}
          onClick={() => { setActiveTab("tailored_cv"); setNotice(null); }}
        >
          CV Khusus
        </button>
        <button
          type="button"
          className={`warm-chip${activeTab === "cover_letter" ? " active" : ""}`}
          onClick={() => { setActiveTab("cover_letter"); setNotice(null); }}
        >
          Cover Letter
        </button>
      </div>

      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}

      {!currentDoc ? (
        <p className="field-hint" style={{ margin: 0 }}>
          Klik <strong>Buat Draf</strong> untuk menyusun {activeTab === "tailored_cv" ? "CV" : "Cover Letter"} siap pakai.
        </p>
      ) : (
        <div className="stack" style={{ gap: "0.75rem" }}>
          <textarea
            value={currentDraft}
            onChange={(e) => setDrafts((prev) => ({ ...prev, [activeTab]: e.target.value }))}
            rows={10}
            style={{
              width: "100%",
              fontFamily: "var(--font-sans)",
              fontSize: "0.88rem",
              lineHeight: 1.6,
              padding: "0.9rem",
              borderRadius: "0.9rem",
              border: "1px solid #DFD8CF",
              background: "#FAF8F5",
              color: "#1C1917",
            }}
          />

          <div className="resume-actions">
            <Button type="button" size="small" disabled={pending || !isDirty} onClick={handleSave}>
              <Save size={14} /> Simpan
            </Button>
            <Button type="button" size="small" variant="outline" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Tersalin" : "Salin"}
            </Button>
            <Button type="button" size="small" variant="outline" onClick={handleExportPdf}>
              <Printer size={14} /> PDF
            </Button>
            <Button type="button" size="small" variant="outline" onClick={handleDownload}>
              <Download size={14} /> .md
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
