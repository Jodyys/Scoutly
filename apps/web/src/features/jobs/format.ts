import type { JobFilters } from "./schema";

const dayFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const currency = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export const jobTitle = (title: string | null) => title ?? "Lowongan tanpa judul";
export const formatJobDate = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`));

export function formatSalary(min: number | null, max: number | null) {
  if (min !== null && max !== null) return min === max ? currency.format(min) : `${currency.format(min)} – ${currency.format(max)}`;
  if (min !== null) return `Mulai ${currency.format(min)}`;
  if (max !== null) return `Hingga ${currency.format(max)}`;
  return "";
}

export function inboxHref(filters: Partial<JobFilters> = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value && !(key === "halaman" && value === 1)) query.set(key, String(value));
  }
  return `/lowongan${query.size ? `?${query}` : ""}`;
}
