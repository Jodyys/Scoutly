import { z } from "zod";

export const resumeBucket = "resumes";
export const maxResumeSize = 3 * 1024 * 1024;
export const resumeId = z.uuid();

export async function readPdf(value: File | string | null) {
  if (!(value instanceof File) || !/\.pdf$/i.test(value.name) || !["", "application/pdf"].includes(value.type)) {
    return { error: "Pilih file dengan format PDF." } as const;
  }
  if (value.size > maxResumeSize) return { error: "Ukuran PDF maksimal 3 MB." } as const;
  if (new TextDecoder().decode(await value.slice(0, 5).arrayBuffer()) !== "%PDF-" || value.size < 6) {
    return { error: "Isi file tidak sesuai dengan format PDF." } as const;
  }

  const basename = value.name.slice(0, -4).normalize("NFC").replace(/[^\p{L}\p{N} ._-]/gu, "_").trim();
  const fileName = `${Array.from(basename).slice(0, 176).join("") || "CV"}.pdf`;
  return { file: value, fileName } as const;
}

export function contactSuggestions(text: string) {
  const linkedin = text.match(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[\w%-]+/i)?.[0] ?? "";
  const phoneCandidate = text.match(/(?:\+62[ .-]?8|08)\d(?:[ .-]?\d){6,11}(?!\d)/)?.[0] ?? "";
  return {
    linkedinUrl: linkedin && (/^https?:\/\//i.test(linkedin) ? linkedin : `https://${linkedin}`),
    phone: phoneCandidate.replace(/[ .-]/g, ""),
  };
}
