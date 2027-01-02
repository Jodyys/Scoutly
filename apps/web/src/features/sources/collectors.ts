import { isSafeExternalUrl, type SourceKind } from "./schema";
import { fetchImapJobAlerts } from "./imap-collector";

export type CollectedJob = {
  source_job_id: string | null;
  title: string;
  company: string | null;
  location: string | null;
  source_name: string;
  source_url: string | null;
  description: string | null;
  skills: string[];
  employment_type: "full-time" | "part-time" | "contract" | "internship" | null;
  work_mode: "remote" | "hybrid" | "on-site" | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  experience_requirement: "fresh-graduate" | "entry-level" | "mid-level" | "senior" | "any" | null;
  date_posted: string | null;
};

const TRACKING_PARAMS = new Set([
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
  "ref", "source", "fbclid", "gclid", "trk", "mc_cid", "mc_eid",
  "trackingid", "refid", "lipi", "midtoken", "midsig", "trkemail", "eid", "otptoken",
]);

export function canonicalizeJobUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!isSafeExternalUrl(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    const liMatch = url.hostname.toLowerCase().includes("linkedin.com")
      ? url.pathname.match(/\/(?:comm\/)?jobs\/view\/(\d+)/i)
      : null;
    if (liMatch) {
      return `https://www.linkedin.com/jobs/view/${liMatch[1]}/`;
    }
    for (const key of Array.from(url.searchParams.keys())) {
      if (TRACKING_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith("utm_")) {
        url.searchParams.delete(key);
      }
    }
    url.hash = "";
    const out = url.toString();
    return out.length <= 2000 ? out : out.slice(0, 2000);
  } catch {
    return null;
  }
}

function decodeEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : "";
    });
}

export function stripBlockTag(html: string, tag: string): string {
  const openRe = new RegExp(`<${tag}\\b[^>]*>`, "i");
  const closeRe = new RegExp(`</${tag}>`, "i");
  let out = html;
  while (true) {
    const start = out.search(openRe);
    if (start === -1) break;
    const rest = out.slice(start);
    const endMatch = closeRe.exec(rest);
    if (!endMatch) {
      out = out.slice(0, start);
      break;
    }
    out = out.slice(0, start) + " " + rest.slice(endMatch.index + endMatch[0].length);
  }
  return out;
}

export function stripHtml(input: string | null | undefined): string | null {
  if (!input) return null;
  const decoded = decodeEntities(input);
  const withoutBlocks = stripBlockTag(stripBlockTag(decoded, "script"), "style");
  const text = withoutBlocks
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  if (!text) return null;
  return text.slice(0, 18000);
}

export function inferWorkMode(text: string): "remote" | "hybrid" | "on-site" | null {
  const lower = text.toLowerCase();
  if (/\b(remote|wfh|work from home|anywhere|distributed)\b/.test(lower)) return "remote";
  if (/\b(hybrid|hibrid)\b/.test(lower)) return "hybrid";
  if (/\b(on-?site|onsite|wfo|in-office)\b/.test(lower)) return "on-site";
  return null;
}

export function inferEmploymentType(text: string): "full-time" | "part-time" | "contract" | "internship" | null {
  const lower = text.toLowerCase();
  if (/\b(intern|internship|magang)\b/.test(lower)) return "internship";
  if (/\b(contract|freelance|kontrak)\b/.test(lower)) return "contract";
  if (/\b(part-?time|paruh waktu)\b/.test(lower)) return "part-time";
  if (/\b(full-?time|penuh waktu|permanent)\b/.test(lower)) return "full-time";
  return null;
}

export function inferExperience(text: string): "fresh-graduate" | "entry-level" | "mid-level" | "senior" | "any" {
  const lower = text.toLowerCase();
  if (/\b(senior|staff|principal|lead|architect|5\+\s*years|7\+\s*years)\b/.test(lower)) return "senior";
  if (/\b(mid-?level|middle|3\+\s*years|2-4\s*years)\b/.test(lower)) return "mid-level";
  if (/\b(fresh\s*graduate|new\s*grad)\b/.test(lower)) return "fresh-graduate";
  if (/\b(junior|entry-?level|associate)\b/.test(lower)) return "entry-level";
  return "any";
}

const KNOWN_SKILLS = [
  "TypeScript", "JavaScript", "React", "Next.js", "Node.js", "Python", "Go", "Golang",
  "Java", "Kotlin", "Swift", "Rust", "PHP", "Laravel", "PostgreSQL", "MySQL", "MongoDB",
  "Redis", "Docker", "Kubernetes", "AWS", "GCP", "Azure", "GraphQL", "REST", "Tailwind",
  "Vue", "Angular", "FastAPI", "Django", "Spring", "Flutter", "React Native", "SQL", "Git", "CI/CD",
];

export function extractSkills(text: string, tags: string[] = []): string[] {
  const out = new Map<string, string>();
  for (const tag of tags) {
    const clean = tag.trim().slice(0, 40);
    if (clean && clean.length >= 2) out.set(clean.toLowerCase(), clean);
  }
  const lower = text.toLowerCase();
  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, "i");
    if (re.test(lower) && !out.has(skill.toLowerCase())) {
      out.set(skill.toLowerCase(), skill);
    }
  }
  return Array.from(out.values()).slice(0, 20);
}

function toIsoDate(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const ms = raw < 1e12 ? raw * 1000 : raw;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  if (typeof raw === "string" && raw.trim()) {
    const d = new Date(raw.trim());
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  return null;
}

function clip(val: string | null | undefined, max: number): string | null {
  if (!val) return null;
  const clean = val.replace(/\s+/g, " ").trim();
  return clean ? clean.slice(0, max) : null;
}

function readTag(block: string, tag: string): string | null {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = block.match(re);
  return match ? decodeEntities(match[1]).trim() : null;
}

function readAllTags(block: string, tag: string): string[] {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "gi");
  const results: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(block)) !== null) {
    const val = decodeEntities(match[1]).trim();
    if (val) results.push(val);
  }
  return results;
}

export function parseRssOrAtom(xml: string, sourceName: string): CollectedJob[] {
  const items: CollectedJob[] = [];
  const rssBlocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  const atomBlocks = rssBlocks.length === 0 ? (xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? []) : [];
  const blocks = rssBlocks.length > 0 ? rssBlocks : atomBlocks;

  for (const block of blocks.slice(0, 50)) {
    const rawTitle = stripHtml(readTag(block, "title"));
    if (!rawTitle) continue;

    // Many RSS feeds (e.g. WeWorkRemotely) format titles as "Company: Role Title"
    let company = stripHtml(readTag(block, "dc:creator") ?? readTag(block, "author") ?? readTag(block, "company"));
    let title = rawTitle;
    if (!company && rawTitle.includes(": ")) {
      const idx = rawTitle.indexOf(": ");
      if (idx > 1 && idx < 60) {
        company = rawTitle.slice(0, idx).trim();
        title = rawTitle.slice(idx + 2).trim();
      }
    }

    let rawLink = readTag(block, "link");
    if (!rawLink) {
      const hrefMatch = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
      rawLink = hrefMatch ? decodeEntities(hrefMatch[1]) : null;
    }

    const guid = clip(readTag(block, "guid") ?? readTag(block, "id"), 200);
    const description = stripHtml(readTag(block, "content:encoded") ?? readTag(block, "description") ?? readTag(block, "content") ?? readTag(block, "summary"));
    const region = stripHtml(readTag(block, "region") ?? readTag(block, "location"));
    const categories = readAllTags(block, "category").map((c) => stripHtml(c) ?? "").filter(Boolean);
    const combinedText = `${title} ${region ?? ""} ${categories.join(" ")} ${description ?? ""}`;
    const datePosted = toIsoDate(readTag(block, "pubDate") ?? readTag(block, "updated") ?? readTag(block, "published"));

    items.push({
      source_job_id: guid,
      title: clip(title, 160) ?? rawTitle.slice(0, 160),
      company: clip(company, 160),
      location: clip(region, 140),
      source_name: sourceName.slice(0, 253),
      source_url: canonicalizeJobUrl(rawLink),
      description,
      skills: extractSkills(combinedText, categories),
      employment_type: inferEmploymentType(combinedText),
      work_mode: inferWorkMode(combinedText),
      salary_min: null,
      salary_max: null,
      salary_currency: null,
      experience_requirement: inferExperience(combinedText),
      date_posted: datePosted,
    });
  }
  return items;
}

export function parseJsonFeed(payload: unknown, sourceName: string): CollectedJob[] {
  let rawList: Record<string, unknown>[] = [];
  if (Array.isArray(payload)) {
    rawList = payload.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"));
  } else if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    const nestedData = obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)
      ? (obj.data as Record<string, unknown>).jobs
      : null;
    const candidate = obj.jobs ?? nestedData ?? obj.data ?? obj.items ?? obj.results;
    if (Array.isArray(candidate)) {
      rawList = candidate.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"));
    }
  }

  const out: CollectedJob[] = [];
  for (const row of rawList) {
    if (out.length >= 50) break;
    const rawTitle =
      typeof row.title === "string" ? row.title
      : typeof row.job_title === "string" ? row.job_title
      : typeof row.text === "string" ? row.text
      : typeof row.position === "string" ? row.position
      : null;
    if (!rawTitle || !rawTitle.trim()) continue; // Skips RemoteOK legal notice row[0]

    const categories = row.categories && typeof row.categories === "object" ? (row.categories as Record<string, unknown>) : null;
    const locationObj = row.location && typeof row.location === "object" ? (row.location as Record<string, unknown>) : null;

    const rawCompany =
      typeof row.company_name === "string" ? row.company_name
      : typeof row.employer_name === "string" ? row.employer_name
      : typeof row.company === "string" ? row.company
      : null;
    const jsearchLoc = [row.job_city, row.job_state, row.job_country]
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .join(", ");
    const rawLocation =
      typeof row.candidate_required_location === "string" ? row.candidate_required_location
      : typeof row.location === "string" ? row.location
      : typeof locationObj?.name === "string" ? locationObj.name
      : typeof categories?.location === "string" ? categories.location
      : jsearchLoc || (row.remote === true || row.job_is_remote === true ? "Remote" : null);
    const rawUrl =
      typeof row.url === "string" ? row.url
      : typeof row.absolute_url === "string" ? row.absolute_url
      : typeof row.hostedUrl === "string" ? row.hostedUrl
      : typeof row.job_apply_link === "string" ? row.job_apply_link
      : typeof row.apply_url === "string" ? row.apply_url
      : typeof row.link === "string" ? row.link
      : null;
    const rawDesc =
      typeof row.description === "string" ? row.description
      : typeof row.job_description === "string" ? row.job_description
      : typeof row.content === "string" ? row.content
      : typeof row.descriptionPlain === "string" ? row.descriptionPlain
      : typeof row.snippet === "string" ? row.snippet
      : typeof row.summary === "string" ? row.summary
      : null;
    const rawId = row.id ?? row.job_id ?? row.slug ?? row.guid;
    const rawTags = Array.isArray(row.tags)
      ? row.tags.filter((t): t is string => typeof t === "string")
      : Array.isArray(row.job_types)
        ? row.job_types.filter((t): t is string => typeof t === "string")
        : [categories?.team, categories?.department, categories?.commitment].filter((t): t is string => typeof t === "string");
    const jobTypeHint = [
      typeof row.job_type === "string" ? row.job_type : "",
      typeof row.job_employment_type === "string" ? row.job_employment_type : "",
      typeof row.type === "string" ? row.type : "",
      typeof row.workplaceType === "string" ? row.workplaceType : "",
      rawTags.join(" "),
    ]
      .filter(Boolean)
      .join(" ");
    const description = stripHtml(rawDesc);
    const combinedText = `${rawTitle} ${rawLocation ?? ""} ${jobTypeHint} ${rawTags.join(" ")} ${description ?? ""}`;

    const rawMin = typeof row.salary_min === "number" ? row.salary_min : typeof row.job_min_salary === "number" ? row.job_min_salary : null;
    const rawMax = typeof row.salary_max === "number" ? row.salary_max : typeof row.job_max_salary === "number" ? row.job_max_salary : null;
    const salMin = rawMin !== null && rawMin > 0 ? Math.round(rawMin) : null;
    const salMax = rawMax !== null && rawMax > 0 ? Math.round(rawMax) : null;
    const safeMin = salMin !== null && salMax !== null ? Math.min(salMin, salMax) : salMin;
    const safeMax = salMin !== null && salMax !== null ? Math.max(salMin, salMax) : salMax;
    const currency =
      typeof row.job_salary_currency === "string" && row.job_salary_currency.trim()
        ? row.job_salary_currency.trim().slice(0, 8)
        : safeMin || safeMax
          ? "USD"
          : null;

    out.push({
      source_job_id: rawId !== undefined && rawId !== null ? clip(String(rawId), 200) : null,
      title: clip(rawTitle, 160) ?? rawTitle.slice(0, 160),
      company: clip(rawCompany, 160),
      location: clip(rawLocation, 140),
      source_name: sourceName.slice(0, 253),
      source_url: canonicalizeJobUrl(rawUrl),
      description,
      skills: extractSkills(combinedText, rawTags),
      employment_type: inferEmploymentType(combinedText),
      work_mode: row.remote === true || row.job_is_remote === true ? "remote" : inferWorkMode(combinedText),
      salary_min: safeMin,
      salary_max: safeMax,
      salary_currency: currency,
      experience_requirement: inferExperience(combinedText),
      date_posted: toIsoDate(
        row.publication_date ??
          row.job_posted_at_datetime_utc ??
          row.updated_at ??
          row.updated ??
          row.createdAt ??
          row.created_at ??
          row.date ??
          row.epoch,
      ),
    });
  }
  return out;
}

export class CollectorRateLimitError extends Error {
  constructor(message = "Sumber membatasi permintaan (HTTP 429).") {
    super(message);
    this.name = "CollectorRateLimitError";
  }
}

export async function fetchSourceJobs(source: { name: string; kind: SourceKind; base_url: string | null }): Promise<CollectedJob[]> {
  if (source.kind === "manual" || !source.base_url) return [];
  if (!isSafeExternalUrl(source.base_url)) {
    throw new Error("URL sumber ditolak karena bukan alamat publik yang aman.");
  }

  const parsedCheck = new URL(source.base_url);
  if (parsedCheck.hostname.toLowerCase().startsWith("imap.")) {
    return fetchImapJobAlerts(source.base_url);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const parsedUrl = new URL(source.base_url);
    const host = parsedUrl.hostname.toLowerCase();
    let targetUrl = source.base_url;
    let method: "GET" | "POST" = "GET";
    let body: string | undefined;
    const headers: Record<string, string> = {
      "User-Agent": "ScoutlyBot/0.2 (+self-hosted personal job assistant)",
      Accept: source.kind === "rss"
        ? "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5"
        : "application/json, text/plain;q=0.8, */*;q=0.5",
    };

    if (host === "jsearch.p.rapidapi.com") {
      const apiKey = process.env.JSEARCH_RAPIDAPI_KEY?.trim();
      if (!apiKey) {
        throw new Error("JSEARCH_RAPIDAPI_KEY belum diisi di .env server.");
      }
      headers["X-RapidAPI-Key"] = apiKey;
      headers["X-RapidAPI-Host"] = "jsearch.p.rapidapi.com";
    } else if (host === "jooble.org" && parsedUrl.pathname.startsWith("/api")) {
      const apiKey = process.env.JOOBLE_API_KEY?.trim();
      if (!apiKey) {
        throw new Error("JOOBLE_API_KEY belum diisi di .env server.");
      }
      const keywords = parsedUrl.searchParams.get("keywords") ?? parsedUrl.searchParams.get("q") ?? "software engineer";
      const location = parsedUrl.searchParams.get("location") ?? "Indonesia";
      targetUrl = `https://jooble.org/api/${encodeURIComponent(apiKey)}`;
      method = "POST";
      headers["Content-Type"] = "application/json";
      body = JSON.stringify({ keywords, location, page: 1 });
    }

    let res: Response | null = null;
    let currentUrl = targetUrl;
    for (let hop = 0; hop <= 3; hop++) {
      res = await fetch(currentUrl, {
        method: hop === 0 ? method : "GET",
        body: hop === 0 ? body : undefined,
        redirect: "manual",
        signal: controller.signal,
        headers: hop === 0 ? headers : { "User-Agent": headers["User-Agent"], Accept: headers.Accept },
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) break;
        const nextUrl = new URL(loc, currentUrl).toString();
        if (!isSafeExternalUrl(nextUrl)) {
          throw new Error("Redirect sumber ditolak karena mengarah ke alamat non-publik.");
        }
        currentUrl = nextUrl;
        continue;
      }
      break;
    }

    if (!res) throw new Error(`Gagal menghubungi sumber ${source.name}`);
    if (res.status >= 300 && res.status < 400) throw new Error(`Terlalu banyak redirect dari sumber ${source.name}`);

    if (res.status === 429) throw new CollectorRateLimitError();
    if (!res.ok) throw new Error(`HTTP ${res.status} dari sumber ${source.name}`);

    const text = await res.text();
    if (text.length > 5_000_000) {
      throw new Error("Respons sumber terlalu besar (> 5 MB).");
    }

    const contentType = res.headers.get("content-type") ?? "";
    const trimmed = text.trimStart();
    if (source.kind === "rss" || trimmed.startsWith("<?xml") || trimmed.startsWith("<rss") || trimmed.startsWith("<feed") || contentType.includes("xml")) {
      return parseRssOrAtom(text, source.name);
    }
    const json = JSON.parse(text) as unknown;
    return parseJsonFeed(json, source.name);
  } finally {
    clearTimeout(timeout);
  }
}
