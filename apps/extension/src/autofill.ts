export const profileKeys = ["fullName", "email", "phone", "city", "province", "linkedin", "portfolio", "education", "experience", "summary"] as const;
export type ProfileKey = (typeof profileKeys)[number];
export type ProfileValues = Record<ProfileKey, string>;
export type FieldMatch = { id: string; key: ProfileKey; label: string };
export type FillEntry = Pick<FieldMatch, "id" | "key"> & { value: string };
type Command = { mode: "scan" } | { mode: "fill" | "clear"; entries: FillEntry[] };

export function validProfile(value: unknown): value is ProfileValues {
  if (typeof value !== "object" || !value) return false;
  const profile = value as Partial<Record<ProfileKey, unknown>>;
  return profileKeys.every((key) => typeof profile[key] === "string" && (profile[key] as string).length <= 2000);
}

// Keep this function self-contained for Chrome's isolated script serialization.
export function demoAutofill(origin: string, path: string, command: Command) {
  if (location.origin !== origin || location.pathname !== path) return null;
  const form = document.querySelector("form[data-autoapply-demo-form]");
  if (!(form instanceof HTMLFormElement)) return null;
  const fields: FieldMatch[] = [];
  const controls = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")];
  const candidates = new Map<string, HTMLInputElement | HTMLTextAreaElement>();
  const idCounts = new Map<string, number>();
  for (const field of controls) idCounts.set(field.id, (idCounts.get(field.id) ?? 0) + 1);
  const aliases: Record<ProfileKey, string[]> = {
    fullName: ["nama lengkap", "full name", "fullname", "name"], email: ["email", "alamat email", "email address"],
    phone: ["tel", "phone", "telephone", "nomor telepon", "phone number"],
    city: ["kota", "city", "address level2"], province: ["provinsi", "province", "address level1"],
    linkedin: ["linkedin", "url linkedin", "linkedin url"], portfolio: ["portfolio", "portofolio", "url portofolio", "portfolio url"],
    education: ["pendidikan", "education", "riwayat pendidikan"], experience: ["pengalaman kerja", "experience", "work experience"],
    summary: ["ringkasan profesional", "professional summary", "summary"],
  };
  function normalize(text: string) { return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
  const blocked = /\b(?:password|sandi|otp|captcha|pin|token|kartu|card|payment|pembayaran|legal|sponsor|gaji|salary|visa|essay|esai|consent|screening|signature|tanda tangan|izin kerja|work authorization|work permit)\b/i;

  for (const field of controls) {
    if (!field.id || idCounts.get(field.id) !== 1 || document.getElementById(field.id) !== field || field.form !== form || field.matches(":disabled") || field.readOnly || field.closest("[hidden], [inert], [aria-hidden='true']") || !field.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    if (field instanceof HTMLInputElement && !["text", "email", "tel", "url"].includes(field.type)) continue;
    const label = [...(field.labels ?? [])].map((element) => element.innerText.trim()).join(" ");
    const autocomplete = field.getAttribute("autocomplete")?.trim().split(/\s+/).at(-1) ?? "";
    const clues = [label, field.name, autocomplete, field.placeholder];
    const attributes = [...clues, field.id, field.getAttribute("aria-label") ?? ""];
    const autocompleteTokens = field.getAttribute("autocomplete")?.toLowerCase().split(/\s+/) ?? [];
    if (attributes.some((clue) => blocked.test(normalize(clue))) || autocompleteTokens.some((token) => /^(cc-|one-time-code$|current-password$|new-password$|webauthn$)/.test(token))) continue;
    const matches = (Object.keys(aliases) as ProfileKey[]).map((key) => ({ key, confidence: clues.reduce((total, clue, index) => total + (aliases[key].includes(normalize(clue)) ? [2, 2, 3, 1][index] : 0), 0) })).filter(({ confidence }) => confidence > 0);
    if (matches.length !== 1 || matches[0].confidence < 3) continue;
    const key = matches[0].key;
    fields.push({ id: field.id, key, label: (label || field.name || key).slice(0, 100) });
    candidates.set(field.id, field);
  }

  if (command.mode === "scan") {
    const empty = fields.filter(({ id }) => candidates.get(id)?.value === "");
    return { fields: empty, skipped: controls.length - empty.length };
  }

  const changed: FillEntry[] = [];
  for (const entry of command.entries.slice(0, 30)) {
    const field = candidates.get(entry.id);
    if (!field || !fields.some(({ id, key }) => id === entry.id && key === entry.key) || typeof entry.value !== "string" || !entry.value.trim() || entry.value.length > 2000) continue;
    if (command.mode === "fill" ? field.value !== "" : field.value !== entry.value) continue;
    const value = command.mode === "fill" ? entry.value : "";
    if (value && field.maxLength >= 0 && value.length > field.maxLength) continue;
    if (field instanceof HTMLInputElement) {
      const probe = document.createElement("input");
      probe.type = field.type;
      probe.value = value;
      if (probe.validity.typeMismatch || probe.value !== value) continue;
    }
    const prototype = field instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(field, value);
    if (field.value !== value) continue;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
    changed.push(entry);
  }
  return { changed, skipped: command.entries.length - changed.length };
}
