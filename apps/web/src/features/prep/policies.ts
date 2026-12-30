import { query } from "@/lib/db";

export type PlatformPolicyLevel = "AUTO_APPLY_ALLOWED" | "ASSISTED_APPLY" | "MANUAL_ONLY" | "DISABLED";

export type PlatformPolicyRow = {
  id: string;
  domain: string;
  policy: PlatformPolicyLevel;
  requires_user_review: boolean;
  notes: string;
};

export type ResolvedPlatformPolicy = {
  domain: string;
  policy: PlatformPolicyLevel;
  requiresUserReview: boolean;
  notes: string;
  label: string;
};

const POLICY_LABELS: Record<PlatformPolicyLevel, string> = {
  AUTO_APPLY_ALLOWED: "Auto-Apply Diizinkan",
  ASSISTED_APPLY: "Assisted Apply (Review Manual)",
  MANUAL_ONLY: "Manual Only (Human-in-the-Loop)",
  DISABLED: "Dinonaktifkan",
};

const DEFAULT_POLICIES: Record<string, { policy: PlatformPolicyLevel; requiresUserReview: boolean; notes: string }> = {
  "linkedin.com": {
    policy: "MANUAL_ONLY",
    requiresUserReview: true,
    notes: "Gunakan dokumen yang disiapkan Scoutly lalu kirim lamaran secara manual di LinkedIn.",
  },
  "glints.com": {
    policy: "MANUAL_ONLY",
    requiresUserReview: true,
    notes: "Siapkan CV & surat lamaran di Scoutly, lalu ajukan secara manual di Glints.",
  },
  "jobstreet.com": {
    policy: "MANUAL_ONLY",
    requiresUserReview: true,
    notes: "Kirim lamaran secara manual di JobStreet menggunakan dokumen hasil persiapan Scoutly.",
  },
  "kalibrr.com": {
    policy: "MANUAL_ONLY",
    requiresUserReview: true,
    notes: "Kirim lamaran secara manual di Kalibrr.",
  },
  "remotive.com": {
    policy: "ASSISTED_APPLY",
    requiresUserReview: true,
    notes: "Buka tautan sumber untuk mengisi lamaran dengan bantuan dokumen terarah.",
  },
  "arbeitnow.com": {
    policy: "ASSISTED_APPLY",
    requiresUserReview: true,
    notes: "Buka tautan sumber untuk mengajukan lamaran dengan review manual.",
  },
  "remoteok.com": {
    policy: "ASSISTED_APPLY",
    requiresUserReview: true,
    notes: "Buka tautan sumber untuk mengajukan lamaran dengan review manual.",
  },
};

export function extractPlatformHost(rawUrl: string | null | undefined): string {
  if (!rawUrl) return "manual";
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "manual";
  }
}

export function matchPlatformPolicy(
  host: string,
  dbPolicies: PlatformPolicyRow[] = [],
): ResolvedPlatformPolicy {
  const normalized = host.toLowerCase().replace(/^www\./, "");

  // Match exact domain or parent domain from DB policies first
  const dbMatch = dbPolicies.find(
    (p) => normalized === p.domain.toLowerCase() || normalized.endsWith(`.${p.domain.toLowerCase()}`),
  );
  if (dbMatch) {
    return {
      domain: dbMatch.domain,
      policy: dbMatch.policy,
      requiresUserReview: dbMatch.requires_user_review,
      notes: dbMatch.notes,
      label: POLICY_LABELS[dbMatch.policy],
    };
  }

  for (const [domain, rule] of Object.entries(DEFAULT_POLICIES)) {
    if (normalized === domain || normalized.endsWith(`.${domain}`)) {
      return {
        domain,
        policy: rule.policy,
        requiresUserReview: rule.requiresUserReview,
        notes: rule.notes,
        label: POLICY_LABELS[rule.policy],
      };
    }
  }

  return {
    domain: normalized || "manual",
    policy: "MANUAL_ONLY",
    requiresUserReview: true,
    notes: "Domain belum memiliki kebijakan khusus — gunakan mode Manual Only (review & kirim lamaran sendiri).",
    label: POLICY_LABELS.MANUAL_ONLY,
  };
}

export async function resolvePlatformPolicy(sourceUrl: string | null | undefined): Promise<ResolvedPlatformPolicy> {
  const host = extractPlatformHost(sourceUrl);
  const dbPolicies = await query<PlatformPolicyRow>(
    `select id, domain, policy, requires_user_review, notes from public.platform_policies order by domain asc`,
  )
    .then((r) => r.rows)
    .catch(() => [] as PlatformPolicyRow[]);

  return matchPlatformPolicy(host, dbPolicies);
}
