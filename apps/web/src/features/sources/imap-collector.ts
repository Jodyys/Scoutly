import tls from "node:tls";
import {
  canonicalizeJobUrl,
  extractSkills,
  inferEmploymentType,
  inferExperience,
  inferWorkMode,
  stripHtml,
  type CollectedJob,
} from "./collectors";

export type ParsedEmailMessage = {
  uid: string;
  from: string;
  subject: string;
  date: string | null;
  html: string;
  text: string;
};

const SKIP_SUBJECT_RE =
  /(lamaranmu berhasil dikirim|application\s+(submitted|received|sent|viewed)|thank you for applying|konfirmasi penerusan|forwarding confirmation|security alert|peringatan keamanan|kode verifikasi|verification code|reset password|atur ulang kata sandi|berhenti berlangganan)/i;

const GENERIC_LINK_TEXT_RE =
  /^(?:lihat|view|apply|lamar|selengkapnya|read more|see all|lihat semua|unsubscribe|berhenti|manage|kelola|help|bantuan|privacy|privasi|settings|pengaturan|click here|klik di sini|open|buka|job alert|pemberitahuan|cari lowongan|search jobs)(?: |$)/i;

function decodeQuotedPrintable(input: string): string {
  const unfolded = input.replace(/=\r?\n/g, "");
  const bytes: number[] = [];
  for (let i = 0; i < unfolded.length; i++) {
    if (unfolded[i] === "=" && /^[0-9a-fA-F]{2}$/.test(unfolded.slice(i + 1, i + 3))) {
      bytes.push(Number.parseInt(unfolded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(unfolded.charCodeAt(i) & 0xff);
    }
  }
  return Buffer.from(bytes).toString("utf8");
}

export function decodeMimeHeader(raw: string): string {
  const unfolded = raw.replace(/\r?\n[ \t]+/g, " ").trim();
  return unfolded.replace(/=\?([^?]+)\?([BQbq])\?([^?]*)\?=/g, (_match, _charset, encoding: string, payload: string) => {
    try {
      if (encoding.toUpperCase() === "B") {
        return Buffer.from(payload, "base64").toString("utf8");
      }
      return decodeQuotedPrintable(payload.replace(/_/g, " "));
    } catch {
      return payload;
    }
  });
}

function decodeBodyByEncoding(body: string, encoding: string | null): string {
  const enc = (encoding ?? "").trim().toLowerCase();
  if (enc === "base64") {
    try {
      return Buffer.from(body.replace(/\s+/g, ""), "base64").toString("utf8");
    } catch {
      return body;
    }
  }
  if (enc === "quoted-printable") {
    return decodeQuotedPrintable(body);
  }
  return body;
}

export function extractMimeBodies(rawBody: string, rootContentType?: string, rootEncoding?: string): { html: string; text: string } {
  let html = "";
  let text = "";

  const walk = (chunk: string, fallbackContentType?: string, fallbackEncoding?: string) => {
    const boundaryMatch =
      (fallbackContentType ?? "").match(/boundary="?([^";\r\n]+)"?/i) ??
      chunk.match(/Content-Type:[^\r\n]*boundary="?([^";\r\n]+)"?/i);

    if (boundaryMatch) {
      const boundary = boundaryMatch[1].trim();
      const escaped = boundary.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const parts = chunk.split(new RegExp(`--${escaped}(?:--)?\\r?\\n?`));
      for (const part of parts.slice(1)) {
        const trimmed = part.trim();
        if (!trimmed || trimmed === "--") continue;
        const splitIdx = part.search(/\r?\n\r?\n/);
        if (splitIdx === -1) continue;
        const headerBlock = part.slice(0, splitIdx);
        const partBody = part.slice(splitIdx).replace(/^\r?\n\r?\n/, "");
        const ct = headerBlock.match(/Content-Type:\s*([^\r\n]+(?:\r?\n[ \t]+[^\r\n]+)*)/i)?.[1] ?? "";
        const cte = headerBlock.match(/Content-Transfer-Encoding:\s*([^\r\n]+)/i)?.[1] ?? "";
        if (/multipart\//i.test(ct)) {
          walk(partBody, ct, cte);
        } else if (/text\/html/i.test(ct)) {
          const decoded = decodeBodyByEncoding(partBody, cte);
          if (decoded.length > html.length) html = decoded;
        } else if (/text\/plain/i.test(ct)) {
          const decoded = decodeBodyByEncoding(partBody, cte);
          if (decoded.length > text.length) text = decoded;
        }
      }
      return;
    }

    const decoded = decodeBodyByEncoding(chunk, fallbackEncoding ?? null);
    if (/text\/html/i.test(fallbackContentType ?? "") || /<html|<body|<a\s+href=/i.test(decoded)) {
      html = decoded;
    } else {
      text = decoded;
    }
  };

  walk(rawBody, rootContentType, rootEncoding);
  return { html, text };
}

function detectPlatform(from: string, url: string | null, subject: string): string {
  const hay = `${from} ${url ?? ""} ${subject}`.toLowerCase();
  if (hay.includes("linkedin")) return "Email · LinkedIn";
  if (hay.includes("jobstreet")) return "Email · JobStreet";
  if (hay.includes("glints")) return "Email · Glints";
  if (hay.includes("dealls")) return "Email · Dealls";
  if (hay.includes("kalibrr")) return "Email · Kalibrr";
  return "Email Job Alert";
}

function isJobPostingUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (/(unsubscribe|optout|preferences|settings|privacy|help|support|mailto:|tel:|facebook\.com|instagram\.com|twitter\.com|x\.com|youtube\.com|play\.google\.com|apps\.apple\.com)/i.test(lower)) {
    return false;
  }
  if (/linkedin\.com\/(comm\/)?jobs\/view\/\d+/.test(lower)) return true;
  if (/jobstreet\.(com|co\.id)\/.*(\/job\/|\/id\/job\/|jobid=|viewjob)/.test(lower)) return true;
  if (/glints\.com\/.*opportunities\/jobs\//.test(lower)) return true;
  if (/dealls\.com\/(loker|jobs)\//.test(lower)) return true;
  if (/kalibrr\.com\/.*\/jobs\/\d+/.test(lower)) return true;
  if (/(click\.|email\.|links\.|trk\.).*(jobstreet|glints|dealls|linkedin|kalibrr)/i.test(lower)) return true;
  return false;
}

function parseTitleAndCompanyFromSubject(rawSubject: string): { title: string; company: string | null } {
  let cleaned = rawSubject.trim();
  while (/^(?:fwd?|re)\s*:\s*/i.test(cleaned)) {
    cleaned = cleaned.replace(/^(?:fwd?|re)\s*:\s*/i, "").trim();
  }
  if (/^lowongan\s+/i.test(cleaned)) {
    cleaned = cleaned.replace(/^lowongan\s+/i, "").trim();
  }
  const easyIdx = cleaned.search(/\s+(?:melamar mudah|easy apply)\b/i);
  if (easyIdx !== -1) cleaned = cleaned.slice(0, easyIdx).trim();
  const dotIdx = cleaned.lastIndexOf("·");
  if (dotIdx !== -1) cleaned = cleaned.slice(0, dotIdx).trim();
  const maybeIdx = cleaned.search(/\s+yang mungkin anda (?:sukai|minati)/i);
  if (maybeIdx !== -1) cleaned = cleaned.slice(0, maybeIdx).trim();

  // Pattern: "ProHukum sedang membuka lowongan: DevSecOps Engineer"
  const openSep = cleaned.match(/\s+sedang membuka lowongan\s*[:\-–]\s*/i);
  if (openSep && openSep.index !== undefined) {
    const company = cleaned.slice(0, openSep.index).trim();
    const title = cleaned.slice(openSep.index + openSep[0].length).trim();
    if (company && title) {
      return { company: company.slice(0, 120), title: title.slice(0, 160) };
    }
  }

  // Pattern: "Cloud/DevOps Consultant di kloia" or "DevOps Engineer at Acme"
  const atSep = cleaned.match(/\s+(?:di|at|@)\s+/i);
  if (atSep && atSep.index !== undefined) {
    const title = cleaned.slice(0, atSep.index).trim();
    const company = cleaned.slice(atSep.index + atSep[0].length).trim();
    if (title && company) {
      return { title: title.slice(0, 160), company: company.slice(0, 120) };
    }
  }

  return { title: cleaned.slice(0, 160), company: null };
}

function extractJobIdFromUrl(url: string): string | null {
  const li = url.match(/linkedin\.com\/(?:comm\/)?jobs\/view\/(\d+)/i);
  if (li) return `li-${li[1]}`;
  const js = url.match(/jobstreet\.[^/]+\/(?:id\/)?job\/(\d+)/i);
  if (js) return `js-${js[1]}`;
  const gl = url.match(/glints\.com\/.*opportunities\/jobs\/[^/?#]+-([a-f0-9-]{8,})/i);
  if (gl) return `gl-${gl[1]}`;
  const dl = url.match(/dealls\.com\/(?:loker|jobs)\/([^/?#]+)/i);
  if (dl) return `dl-${dl[1].slice(0, 64)}`;
  return null;
}

export function parseJobAlertEmail(msg: ParsedEmailMessage): CollectedJob[] {
  const cleanSubject = msg.subject.replace(/^(fwd?|re)\s*:\s*/gi, "").trim();
  if (!cleanSubject || SKIP_SUBJECT_RE.test(cleanSubject)) {
    return [];
  }

  const plainBody = stripHtml(msg.html) ?? msg.text.trim() ?? "";
  const isoDate = msg.date ? (() => {
    const d = new Date(msg.date);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  })() : null;

  const found: CollectedJob[] = [];
  const seenUrls = new Set<string>();

  // 1. Scan anchor links in HTML for multi-job digests (LinkedIn, JobStreet, Glints, Dealls)
  const anchorRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  let fallbackUrl: string | null = null;

  while ((match = anchorRe.exec(msg.html)) !== null) {
    const rawHref = match[1].replace(/&amp;/gi, "&").trim();
    const canonical = canonicalizeJobUrl(rawHref);
    if (!canonical || !isJobPostingUrl(canonical)) continue;
    if (!fallbackUrl) fallbackUrl = canonical;

    const anchorText = (stripHtml(match[2]) ?? "").replace(/\s+/g, " ").trim();
    if (!anchorText || anchorText.length < 4 || anchorText.length > 140) continue;
    if (GENERIC_LINK_TEXT_RE.test(anchorText)) continue;
    if (/^https?:\/\//i.test(anchorText)) continue;

    const dedupeKey = extractJobIdFromUrl(canonical) ?? canonical;
    if (seenUrls.has(dedupeKey)) continue;
    seenUrls.add(dedupeKey);

    const parsed = parseTitleAndCompanyFromSubject(anchorText);
    const contextIdx = plainBody.toLowerCase().indexOf(anchorText.toLowerCase());
    const snippet = contextIdx >= 0
      ? plainBody.slice(Math.max(0, contextIdx - 80), contextIdx + 700).trim()
      : plainBody.slice(0, 1200);
    const combined = `${parsed.title} ${parsed.company ?? ""} ${snippet}`;

    found.push({
      source_job_id: extractJobIdFromUrl(canonical) ?? `email-${msg.uid}-${found.length + 1}`,
      title: parsed.title,
      company: parsed.company,
      location: /\b(jakarta|bandung|surabaya|yogyakarta|bali|indonesia|remote)\b/i.exec(snippet)?.[0] ?? "Indonesia",
      source_name: detectPlatform(msg.from, canonical, cleanSubject),
      source_url: canonical,
      description: snippet || cleanSubject,
      skills: extractSkills(combined),
      employment_type: inferEmploymentType(combined),
      work_mode: inferWorkMode(combined),
      salary_min: null,
      salary_max: null,
      salary_currency: "IDR",
      experience_requirement: inferExperience(combined),
      date_posted: isoDate,
    });

    if (found.length >= 10) break;
  }

  // 2. Fallback for single-job alert emails where the link is a CTA button ("Lihat lowongan" / "Lamar")
  if (found.length === 0 && (fallbackUrl || /\b(engineer|developer|devops|devsecops|cloud|sre|backend|frontend|fullstack|data|security|analyst|lowongan)\b/i.test(cleanSubject))) {
    const parsed = parseTitleAndCompanyFromSubject(cleanSubject);
    if (parsed.title.length >= 4) {
      const snippet = plainBody.slice(0, 2500) || cleanSubject;
      const combined = `${parsed.title} ${parsed.company ?? ""} ${snippet}`;
      found.push({
        source_job_id: (fallbackUrl ? extractJobIdFromUrl(fallbackUrl) : null) ?? `email-${msg.uid}`,
        title: parsed.title,
        company: parsed.company,
        location: /\b(jakarta|bandung|surabaya|yogyakarta|bali|indonesia|remote)\b/i.exec(snippet)?.[0] ?? "Indonesia",
        source_name: detectPlatform(msg.from, fallbackUrl, cleanSubject),
        source_url: fallbackUrl,
        description: snippet,
        skills: extractSkills(combined),
        employment_type: inferEmploymentType(combined),
        work_mode: inferWorkMode(combined),
        salary_min: null,
        salary_max: null,
        salary_currency: "IDR",
        experience_requirement: inferExperience(combined),
        date_posted: isoDate,
      });
    }
  }

  return found;
}

function escapeImapString(val: string): string {
  return `"${val.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function formatImapDate(daysAgo: number): string {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${day}-${months[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
}

class SimpleImapClient {
  private socket: tls.TLSSocket | null = null;
  private buffer = "";
  private tagCounter = 0;

  async connect(host: string, port: number): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.socket?.destroy();
        reject(new Error(`Timeout koneksi IMAP ke ${host}:${port}`));
      }, 15_000);

      const sock = tls.connect({ host, port, servername: host });
      this.socket = sock;

      const onData = (chunk: Buffer) => {
        this.buffer += chunk.toString("latin1");
        if (this.buffer.includes("\r\n")) {
          clearTimeout(timer);
          sock.off("data", onData);
          sock.off("error", onErr);
          const greeting = this.buffer;
          this.buffer = "";
          if (!greeting.startsWith("* OK")) {
            reject(new Error(`Server IMAP menolak koneksi: ${greeting.slice(0, 120)}`));
          } else {
            resolve();
          }
        }
      };

      const onErr = (err: Error) => {
        clearTimeout(timer);
        reject(err);
      };

      sock.on("data", onData);
      sock.once("error", onErr);
    });
  }

  async command(cmd: string): Promise<string> {
    if (!this.socket || this.socket.destroyed) {
      throw new Error("Koneksi IMAP sudah terputus.");
    }
    const tag = `A${++this.tagCounter}`;
    const sock = this.socket;

    return new Promise<string>((resolve, reject) => {
      let acc = "";
      const timer = setTimeout(() => {
        sock.off("data", onData);
        sock.off("error", onErr);
        reject(new Error(`Timeout perintah IMAP (${tag})`));
      }, 20_000);

      const tagRe = new RegExp(`(?:^|\\r\\n)${tag} (OK|NO|BAD)[^\\r\\n]*\\r\\n`);

      const onData = (chunk: Buffer) => {
        acc += chunk.toString("latin1");
        const m = tagRe.exec(acc);
        if (m) {
          clearTimeout(timer);
          sock.off("data", onData);
          sock.off("error", onErr);
          if (m[1] !== "OK") {
            reject(new Error(`IMAP error: ${m[0].trim().slice(0, 160)}`));
          } else {
            resolve(acc);
          }
        }
      };

      const onErr = (err: Error) => {
        clearTimeout(timer);
        reject(err);
      };

      sock.on("data", onData);
      sock.once("error", onErr);
      sock.write(`${tag} ${cmd}\r\n`);
    });
  }

  async close(): Promise<void> {
    try {
      if (this.socket && !this.socket.destroyed) {
        await this.command("LOGOUT").catch(() => {});
        this.socket.end();
        this.socket.destroy();
      }
    } catch {
      // ignore close errors
    }
  }
}

function parseRawFetchResponse(uid: string, raw: string): ParsedEmailMessage | null {
  // Extract literal payload after {byteCount}\r\n
  const literalMatch = raw.match(/\{(\d+)\}\r\n([\s\S]*)/);
  if (!literalMatch) return null;
  const byteLen = Number(literalMatch[1]);
  const fullMessage = literalMatch[2].slice(0, byteLen);

  const splitIdx = fullMessage.search(/\r?\n\r?\n/);
  if (splitIdx === -1) return null;

  const headers = fullMessage.slice(0, splitIdx);
  const body = fullMessage.slice(splitIdx).replace(/^\r?\n\r?\n/, "");

  const from = decodeMimeHeader(headers.match(/^From:\s*([^\r\n]+(?:\r?\n[ \t]+[^\r\n]+)*)/im)?.[1] ?? "");
  const subject = decodeMimeHeader(headers.match(/^Subject:\s*([^\r\n]+(?:\r?\n[ \t]+[^\r\n]+)*)/im)?.[1] ?? "");
  const date = headers.match(/^Date:\s*([^\r\n]+)/im)?.[1]?.trim() ?? null;
  const contentType = headers.match(/^Content-Type:\s*([^\r\n]+(?:\r?\n[ \t]+[^\r\n]+)*)/im)?.[1] ?? "";
  const contentEncoding = headers.match(/^Content-Transfer-Encoding:\s*([^\r\n]+)/im)?.[1] ?? "";

  const { html, text } = extractMimeBodies(body, contentType, contentEncoding);
  return { uid, from, subject, date, html, text };
}

export async function fetchImapJobAlerts(baseUrl: string): Promise<CollectedJob[]> {
  const user = process.env.IMAP_USER?.trim();
  const pass = process.env.IMAP_PASS?.replace(/\s+/g, "").trim();
  if (!user || !pass) {
    throw new Error("IMAP_USER dan IMAP_PASS belum diisi di .env server.");
  }

  const parsedUrl = new URL(baseUrl);
  const host = process.env.IMAP_HOST?.trim() || parsedUrl.hostname || "imap.gmail.com";
  const port = Number(process.env.IMAP_PORT || 993);
  const mailbox = parsedUrl.searchParams.get("mailbox")?.trim() || process.env.IMAP_MAILBOX?.trim() || "INBOX";
  const days = Math.min(30, Math.max(1, Number(parsedUrl.searchParams.get("days") || 7)));

  const client = new SimpleImapClient();
  try {
    await client.connect(host, port);
    await client.command(`LOGIN ${escapeImapString(user)} ${escapeImapString(pass)}`);
    // EXAMINE opens the mailbox strictly READ-ONLY (never marks messages as read or deletes anything)
    await client.command(`EXAMINE ${escapeImapString(mailbox)}`);

    const since = formatImapDate(days);
    const searchRes = await client.command(`UID SEARCH SINCE ${since}`);
    const searchLine = searchRes.match(/^\* SEARCH(.*)$/m)?.[1]?.trim() ?? "";
    const uids = searchLine
      ? searchLine.split(/\s+/).filter((u) => /^\d+$/.test(u)).slice(-25).reverse()
      : [];

    const jobs: CollectedJob[] = [];
    for (const uid of uids) {
      try {
        const fetchRes = await client.command(`UID FETCH ${uid} (BODY.PEEK[])`);
        const parsed = parseRawFetchResponse(uid, fetchRes);
        if (!parsed) continue;
        jobs.push(...parseJobAlertEmail(parsed));
      } catch {
        // Skip malformed individual email without failing the whole scan
      }
    }

    return jobs;
  } finally {
    await client.close();
  }
}
