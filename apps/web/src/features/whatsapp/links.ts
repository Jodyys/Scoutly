import { formatJobDate, jobTitle } from "@/features/jobs/format";

export function normalizeWhatsAppNumber(value: string) {
  if (!/^\+?[\d\s().-]+$/.test(value.trim())) return null;
  const digits = value.replace(/\D/g, "");
  if (value.trim().startsWith("+") && digits.startsWith("0")) return null;
  const international = digits.startsWith("08") ? `62${digits.slice(1)}` : digits;
  return /^[1-9]\d{7,14}$/.test(international) ? international : null;
}

export function followupWhatsAppLink(phone: string, title: string | null, company: string | null, date: string) {
  const url = new URL(`https://wa.me/${phone}`);
  const position = [jobTitle(title), company].filter(Boolean).join(" · ");
  url.searchParams.set("text", `Pengingat follow-up AutoApply\n${position}\nTanggal follow-up ${formatJobDate(date)}.`);
  return url.href;
}
