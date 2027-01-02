import { z } from "zod";

export const workModes = { remote: "Remote", hybrid: "Hybrid", "on-site": "On-site" } as const;
export const employmentTypes = { "full-time": "Penuh waktu", "part-time": "Paruh waktu", contract: "Kontrak", internship: "Magang" } as const;
export const experienceLevels = { "fresh-graduate": "Fresh graduate", "entry-level": "Pemula", "mid-level": "Menengah", senior: "Senior", any: "Semua tingkat" } as const;

export const workMode = z.enum(["remote", "hybrid", "on-site"]);
export const employmentType = z.enum(["full-time", "part-time", "contract", "internship"]);
export const experienceLevel = z.enum(["fresh-graduate", "entry-level", "mid-level", "senior", "any"]);
export const jobId = z.uuid();

const trackingKeys = new Set(["fbclid", "gclid", "dclid", "msclkid", "igshid"]);

export function normalizeJobUrl(value: string) {
  const input = value.trim();
  if (!/^https?:\/\//i.test(input)) return null;
  const url = URL.parse(input);
  if (!url || url.hostname.length > 253 || url.username || url.password) return null;

  url.hostname = url.hostname.endsWith(".") ? url.hostname.slice(0, -1) : url.hostname;
  let cleanPath = url.pathname;
  while (cleanPath.length > 1 && cleanPath.endsWith("/")) cleanPath = cleanPath.slice(0, -1);
  url.pathname = cleanPath || "/";
  if (!/^#(?:\/|!\/)/.test(url.hash)) url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    const normalized = key.toLowerCase();
    if (normalized.startsWith("utm_") || trackingKeys.has(normalized)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  const result = url.toString();
  return new TextEncoder().encode(result).length <= 2000 ? result : null;
}

export function sourceForJob(url: string | null) {
  if (!url) return "Manual";
  const hostname = new URL(url).hostname.replace(/^www\./, "");
  const domains = [
    ["JobStreet", "jobstreet.co.id", "jobstreet.com"],
    ["LinkedIn", "linkedin.com"],
    ["Glints", "glints.com"],
    ["Indeed", "indeed.com", "indeed.co.id"],
  ];
  for (const [label, ...sources] of domains) {
    if (sources.some((source) => hostname === source || hostname.endsWith(`.${source}`))) return label;
  }
  return hostname;
}

export const salaryInput = z.string().trim().regex(/^\d{0,12}$/, "Gaji harus berupa angka bulat Rupiah, maksimal 12 digit.");
export const calendarDate = z.iso.date("Masukkan tanggal yang valid.").refine((value) => value >= "1900-01-01" && value <= "2100-12-31", "Gunakan tahun antara 1900 dan 2100.");

export const jobSchema = z.object({
  title: z.string().trim().max(160, "Judul maksimal 160 karakter."),
  company: z.string().trim().max(160, "Nama perusahaan maksimal 160 karakter."),
  location: z.string().trim().max(140, "Lokasi maksimal 140 karakter."),
  source_url: z.string().trim().max(2000, "Tautan maksimal 2.000 karakter.").refine((value) => !value || normalizeJobUrl(value) !== null, "Gunakan tautan HTTP atau HTTPS yang valid."),
  description: z.string().trim().max(20_000, "Deskripsi maksimal 20.000 karakter."),
  employment_type: employmentType.or(z.literal("")),
  work_mode: workMode.or(z.literal("")),
  salary_min: salaryInput,
  salary_max: salaryInput,
  experience_requirement: experienceLevel.or(z.literal("")),
  date_posted: calendarDate.or(z.literal("")),
  date_found: calendarDate,
  notes: z.string().trim().max(5000, "Catatan maksimal 5.000 karakter."),
}).refine((values) => Boolean(values.title || values.source_url), "Isi judul lowongan atau tautan sumber.")
  .refine((values) => !values.salary_min || !values.salary_max || Number(values.salary_min) <= Number(values.salary_max), { path: ["salary_max"], message: "Gaji maksimum harus sama dengan atau di atas minimum." });

export type JobInput = z.infer<typeof jobSchema>;
export type JobDraft = Record<keyof JobInput, string>;

export function todayInIndonesia() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export const emptyJob = (): JobDraft => ({
  title: "", company: "", location: "", source_url: "", description: "", employment_type: "", work_mode: "",
  salary_min: "", salary_max: "", experience_requirement: "", date_posted: "", date_found: todayInIndonesia(), notes: "",
});

export function jobValues(input: JobInput) {
  const url = normalizeJobUrl(input.source_url);
  return {
    title: input.title || null, company: input.company || null, location: input.location || null,
    source_url: url, source_name: sourceForJob(url), description: input.description || null,
    employment_type: input.employment_type || null, work_mode: input.work_mode || null,
    salary_min: input.salary_min ? Number(input.salary_min) : null, salary_max: input.salary_max ? Number(input.salary_max) : null,
    experience_requirement: input.experience_requirement || null, date_posted: input.date_posted || null, date_found: input.date_found,
    notes: input.notes || null,
  };
}

const jobFilters = z.object({
  q: z.string().trim().max(150).catch(""),
  lokasi: z.string().trim().max(140).catch(""),
  mode: workMode.or(z.literal("")).catch(""),
  tipe: employmentType.or(z.literal("")).catch(""),
  pengalaman: experienceLevel.or(z.literal("")).catch(""),
  gajiMin: salaryInput.catch(""),
  gajiMax: salaryInput.catch(""),
  view: z.literal("saved").or(z.literal("")).catch(""),
  halaman: z.coerce.number().int().min(1).max(5000).catch(1),
});

export function readJobFilters(query: Record<string, string | string[] | undefined>) {
  return jobFilters.parse(query);
}

export type JobFilters = ReturnType<typeof readJobFilters>;
