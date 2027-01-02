export type DescriptionBlock =
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

const NOISE_LINE_PATTERNS = [
  /^unsubscribe\b/i,
  /^berhenti berlangganan\b/i,
  /^view (this )?(email )?in (your )?browser/i,
  /^lihat di browser/i,
  /^you are receiving this email/i,
  /^anda menerima email ini/i,
  /^manage (your )?(job )?alerts?/i,
  /^kelola (notifikasi|alert)/i,
  /^(from|to|sent|date|subject):/i,
  /^©\s*\d{4}/i,
  /^linkedin corporation/i,
  /^[-_=*]{4,}$/,
  /^https?:\/\/\S{60,}$/i,
];

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function stripBlockTag(html: string, tag: string): string {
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

function stripRawHtmlAndNoise(raw: string): string {
  let text = stripBlockTag(stripBlockTag(raw, "style"), "script")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ");

  text = decodeHtmlEntities(text);
  // Remove long tracking URLs embedded inline
  text = text.replace(/https?:\/\/\S{60,}/gi, "");
  // Normalize whitespace
  text = text.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ");
  return text.trim();
}

export function formatJobDescription(raw: string | null | undefined): DescriptionBlock[] {
  if (!raw) return [];
  const cleaned = stripRawHtmlAndNoise(raw);
  if (!cleaned) return [];

  const lines = cleaned
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !NOISE_LINE_PATTERNS.some((re) => re.test(line)));

  const blocks: DescriptionBlock[] = [];
  let currentList: string[] = [];

  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push({ type: "list", items: currentList });
      currentList = [];
    }
  };

  for (const line of lines) {
    const bulletMatch = line.match(/^(?:[•\-*·▪▸]|\d{1,3}[.)]) +(.+)$/);
    if (bulletMatch) {
      const item = bulletMatch[1].trim();
      if (item.length > 1) currentList.push(item);
      continue;
    }
    flushList();
    blocks.push({ type: "paragraph", text: line });
  }
  flushList();

  return blocks;
}
