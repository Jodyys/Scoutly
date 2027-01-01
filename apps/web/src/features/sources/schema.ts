import { z } from "zod";

export const SOURCE_KINDS = ["rss", "api", "career_page", "manual"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export const APPLY_POLICIES = ["AUTO_APPLY_ALLOWED", "ASSISTED_APPLY", "MANUAL_ONLY", "DISABLED"] as const;
export type ApplyPolicy = (typeof APPLY_POLICIES)[number];

export const SOURCE_PRESETS = [
  {
    id: "remotive-dev",
    name: "Remotive · Software Dev",
    kind: "api" as const,
    base_url: "https://remotive.com/api/remote-jobs?category=software-dev&limit=25",
    policy: "ASSISTED_APPLY" as const,
    scan_interval_minutes: 60,
    description: "API publik resmi lowongan remote Software Engineering dari Remotive.",
  },
  {
    id: "arbeitnow",
    name: "Arbeitnow · Tech Jobs",
    kind: "api" as const,
    base_url: "https://www.arbeitnow.com/api/job-board-api",
    policy: "ASSISTED_APPLY" as const,
    scan_interval_minutes: 60,
    description: "API publik lowongan teknologi & remote Eropa/Global dari Arbeitnow.",
  },
  {
    id: "wwr-programming",
    name: "We Work Remotely · Programming",
    kind: "rss" as const,
    base_url: "https://weworkremotely.com/categories/remote-programming-jobs.rss",
    policy: "MANUAL_ONLY" as const,
    scan_interval_minutes: 120,
    description: "RSS feed resmi kategori Programming dari We Work Remotely.",
  },
  {
    id: "remoteok",
    name: "RemoteOK · Tech API",
    kind: "api" as const,
    base_url: "https://remoteok.com/api",
    policy: "MANUAL_ONLY" as const,
    scan_interval_minutes: 120,
    description: "Feed JSON publik lowongan remote engineering dari RemoteOK.",
  },
  {
    id: "email-job-alerts",
    name: "Email Job Alert · LinkedIn/JobStreet/Glints/Dealls",
    kind: "api" as const,
    base_url: "https://imap.gmail.com/?mailbox=INBOX&days=7",
    policy: "MANUAL_ONLY" as const,
    scan_interval_minutes: 360,
    description: "Baca email Job Alert (read-only via IMAP) dari LinkedIn, JobStreet, Glints, Dealls, dan Kalibrr. Butuh IMAP_USER & IMAP_PASS di .env.",
  },
  {
    id: "jsearch-indonesia",
    name: "JSearch · Tech Indonesia (LinkedIn/JobStreet)",
    kind: "api" as const,
    base_url: "https://jsearch.p.rapidapi.com/search-v2?query=devops%20engineer%20indonesia&country=id&num_pages=1",
    policy: "MANUAL_ONLY" as const,
    scan_interval_minutes: 720,
    description: "Agregator resmi RapidAPI JSearch v5 (indeks LinkedIn, JobStreet, Indeed, Glassdoor Indonesia). Butuh JSEARCH_RAPIDAPI_KEY di .env.",
  },
  {
    id: "jooble-indonesia",
    name: "Jooble · Tech Indonesia",
    kind: "api" as const,
    base_url: "https://jooble.org/api/?keywords=devops+software+engineer&location=Indonesia",
    policy: "MANUAL_ONLY" as const,
    scan_interval_minutes: 360,
    description: "API resmi Jooble untuk lowongan Indonesia (Jakarta, Bandung, Remote). Butuh JOOBLE_API_KEY gratis di .env.",
  },
  {
    id: "greenhouse-xendit",
    name: "Greenhouse · Xendit",
    kind: "api" as const,
    base_url: "https://boards-api.greenhouse.io/v1/boards/xendit/jobs?content=true",
    policy: "ASSISTED_APPLY" as const,
    scan_interval_minutes: 720,
    description: "Board API publik resmi Greenhouse untuk lowongan Xendit (otomatis disaring sesuai profil & preferensi).",
  },
] as const;

const privateHostPatterns = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^\[?::1\]?$/,
  /^\[?fc/i,
  /^\[?fd/i,
  /^\[?fe80:/i,
  /\.local$/i,
  /\.internal$/i,
];

export function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes(".")) return false;
    return !privateHostPatterns.some((re) => re.test(host));
  } catch {
    return false;
  }
}

export const createSourceSchema = z.object({
  name: z.string().trim().min(2, "Nama sumber minimal 2 karakter.").max(120, "Nama sumber maksimal 120 karakter."),
  kind: z.enum(SOURCE_KINDS),
  base_url: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  policy: z.enum(APPLY_POLICIES).default("ASSISTED_APPLY"),
  scan_interval_minutes: z.coerce.number().int().min(5, "Minimal 5 menit.").max(1440, "Maksimal 1440 menit.").default(60),
  enabled: z.boolean().default(true),
}).superRefine((val, ctx) => {
  if (val.kind !== "manual") {
    if (!val.base_url) {
      ctx.addIssue({ code: "custom", path: ["base_url"], message: "URL sumber wajib diisi untuk RSS/API." });
      return;
    }
    if (!isSafeExternalUrl(val.base_url)) {
      ctx.addIssue({ code: "custom", path: ["base_url"], message: "URL harus berupa alamat publik http/https yang valid." });
    }
  }
});

export type JobSourceRow = {
  id: string;
  user_id: string;
  name: string;
  kind: SourceKind;
  base_url: string | null;
  policy: ApplyPolicy;
  enabled: boolean;
  scan_interval_minutes: number;
  last_scanned_at: string | null;
  last_status: "ok" | "error" | "rate_limited" | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
  job_count?: number;
};

export type CollectorEventRow = {
  id: string;
  level: "info" | "warn" | "error";
  event_type: string;
  message: string;
  metadata: Record<string, unknown>;
  created_at: string;
};
