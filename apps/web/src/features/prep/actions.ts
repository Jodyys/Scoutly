"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getJob } from "@/features/jobs/data";
import {
  generateApplicationDocument,
  updateApplicationDocument,
  type ApplicationDocumentRow,
  type PrepDocType,
} from "./generator";

export async function generateDocumentAction(
  jobId: string,
  docType: PrepDocType,
): Promise<{ document?: ApplicationDocumentRow; error?: string }> {
  if (docType !== "tailored_cv" && docType !== "cover_letter") {
    return { error: "Tipe dokumen tidak valid." };
  }
  const { user } = await requireUser();
  const { job, error } = await getJob(jobId);
  if (error || !job) return { error: "Lowongan tidak ditemukan." };

  try {
    const document = await generateApplicationDocument(user, job, docType);
    revalidatePath(`/lowongan/${jobId}`);
    revalidatePath("/pengaturan");
    return { document };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Gagal membuat dokumen lamaran." };
  }
}

export async function saveDocumentAction(
  jobId: string,
  docId: string,
  contentMarkdown: string,
): Promise<{ document?: ApplicationDocumentRow; error?: string }> {
  const { user } = await requireUser();
  try {
    const document = await updateApplicationDocument(user.id, docId, contentMarkdown);
    if (!document) return { error: "Dokumen tidak ditemukan." };
    revalidatePath(`/lowongan/${jobId}`);
    return { document };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Gagal menyimpan dokumen." };
  }
}
