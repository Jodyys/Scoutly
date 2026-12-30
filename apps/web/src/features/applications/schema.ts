import { z } from "zod";
import { calendarDate, jobId } from "@/features/jobs/schema";

export const statuses = {
  saved: "Disimpan", ready: "Siap melamar", applied: "Terkirim", interview: "Wawancara",
  rejected: "Ditolak", offer: "Penawaran", accepted: "Diterima", withdrawn: "Ditarik",
} as const;
export const statusSchema = z.enum(["saved", "ready", "applied", "interview", "rejected", "offer", "accepted", "withdrawn"]);
const optionalDate = calendarDate.or(z.literal(""));
export const applicationSchema = z.object({
  status: statusSchema, resume_id: jobId.or(z.literal("")), applied_at: optionalDate, follow_up_at: optionalDate,
  notes: z.string().trim().max(5000, "Catatan maksimal 5.000 karakter."),
});

const filterSchema = z.object({
  q: z.string().trim().max(150).catch(""), status: statusSchema.or(z.literal("")).catch(""),
  dari: optionalDate.catch(""), sampai: optionalDate.catch(""), halaman: z.coerce.number().int().min(1).max(5000).catch(1),
});
export type Status = z.infer<typeof statusSchema>;
export type ApplicationInput = z.infer<typeof applicationSchema>;
export type ApplicationFilters = z.infer<typeof filterSchema>;
export const readApplicationFilters = (value: Record<string, string | string[] | undefined>) => filterSchema.parse(value);

export function trackerHref(filters: Partial<ApplicationFilters> = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value && !(key === "halaman" && value === 1)) query.set(key, String(value));
  return `/lamaran${query.size ? `?${query}` : ""}`;
}
