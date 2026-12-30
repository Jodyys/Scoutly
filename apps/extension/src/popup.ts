import { callDemoApi, demoApiPath, demoPath, localOrigins, previewTab, profileApiPath, readDemoJob, validPreview } from "./fixture.js";
import type { JobPreview } from "./fixture.js";
import { demoAutofill, profileKeys, validProfile, type FieldMatch, type FillEntry } from "./autofill.js";

function element<T extends HTMLElement>(id: string) {
  const target = document.getElementById(id);
  if (!target) throw new Error(`Missing popup element ${id}`);
  return target as T;
}

const form = element<HTMLFormElement>("preview");
const readButton = element<HTMLButtonElement>("read");
const saveButton = element<HTMLButtonElement>("save");
const account = element<HTMLAnchorElement>("account");
const savedJob = element<HTMLAnchorElement>("saved-job");
const openDemo = element<HTMLAnchorElement>("open-demo");
const demoActions = element("demo-actions");
const domain = element("domain");
const status = element("status");
const source = element("source");
const scanButton = element<HTMLButtonElement>("scan");
const fillForm = element<HTMLFormElement>("autofill-preview");
const fillButton = element<HTMLButtonElement>("fill");
const undoButton = element<HTMLButtonElement>("undo-fill");
const fieldsPanel = element("fill-fields");
const fieldNames = ["title", "company", "location", "description"] as const;
type Target = { tabId: number; documentId: string; origin: string };
let capture: Target | null = null;
let fillTarget: Target | null = null;
let fillRows: { field: FieldMatch; selected: HTMLInputElement; value: HTMLTextAreaElement }[] = [];
let applied: { target: Target; entries: FillEntry[] } | null = null;
let signedIn = false;
let busy = false;

function message(text: string, tone: "info" | "error" | "success" = "info") {
  status.textContent = text;
  status.dataset.tone = tone;
}

function setBusy(value: boolean) {
  busy = value;
  readButton.disabled = value;
  saveButton.disabled = value || !signedIn;
  scanButton.disabled = value;
  fillButton.disabled = value;
  undoButton.disabled = value;
}

function resetPreview() {
  capture = null;
  signedIn = false;
  form.reset();
  form.hidden = true;
  account.hidden = true;
  savedJob.hidden = true;
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function showDomain(value?: string) {
  const url = value ? URL.parse(value) : null;
  domain.textContent = url && ["http:", "https:"].includes(url.protocol) ? url.host : "Tidak tersedia";
  openDemo.href = (url && localOrigins.includes(url.origin) ? url.origin : localOrigins[0]) + demoPath;
  const supported = Boolean(previewTab(value));
  demoActions.hidden = !supported;
  openDemo.hidden = supported;
  return supported;
}

async function apiRequest(target: Target, preview: JobPreview | null, endpoint = demoApiPath) {
  const [execution] = await chrome.scripting.executeScript({
    target: { tabId: target.tabId, documentIds: [target.documentId] },
    func: callDemoApi,
    args: [target.origin, demoPath, endpoint, preview],
  });
  const result = execution?.result;
  if (!result || typeof result.status !== "number") throw new Error("No response from fixture");
  return result;
}

function discardFillPreview() {
  fillTarget = null;
  fillRows = [];
  fillForm.hidden = true;
  fieldsPanel.replaceChildren();
}

function addFillRow(field: FieldMatch, text: string) {
  const row = document.createElement("div");
  row.className = "field";
  const selected = document.createElement("input");
  selected.type = "checkbox";
  selected.checked = true;
  const label = document.createElement("label");
  label.append(selected, document.createTextNode(field.label));
  const value = document.createElement("textarea");
  value.setAttribute("aria-label", `Nilai ${field.label}`);
  value.maxLength = 2000;
  value.rows = 2;
  value.value = text;
  row.append(label, value);
  fieldsPanel.append(row);
  fillRows.push({ field, selected, value });
}

scanButton.addEventListener("click", async () => {
  if (busy) return;
  resetPreview();
  discardFillPreview();
  setBusy(true);
  message("Memeriksa form demo…");
  try {
    const tab = await activeTab();
    showDomain(tab?.url);
    const url = previewTab(tab?.url);
    if (!url || typeof tab?.id !== "number") return message("Autofill tersedia di halaman demo lokal AutoApply.", "error");
    const [execution] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: demoAutofill, args: [url.origin, demoPath, { mode: "scan" }] });
    const result = execution?.result;
    if (!result || !("fields" in result) || !Array.isArray(result.fields) || !execution.documentId) return message("Form demo belum siap. Muat ulang halaman lalu coba lagi.", "error");
    const target = { tabId: tab.id, documentId: execution.documentId, origin: url.origin };
    const profile = await apiRequest(target, null, profileApiPath);
    if (profile.status === 401) return showSignIn(url.origin);
    if (profile.status !== 200 || !validProfile(profile.body)) return message("Profil belum bisa dimuat.", "error");
    for (const field of result.fields.slice(0, 30)) {
      if (typeof field.id !== "string" || typeof field.label !== "string" || !profileKeys.includes(field.key)) continue;
      const value = profile.body[field.key];
      if (value.trim()) addFillRow(field, value);
    }
    if (!fillRows.length) return message("Tidak ada kolom kosong yang didukung dengan nilai profil yang tersedia.");
    fillTarget = target;
    fillForm.hidden = false;
    message(`${fillRows.length} kolom siap ditinjau. ${result.skipped + result.fields.length - fillRows.length} kolom dilewati.`);
  } catch { message("Form atau profil belum dapat diperiksa. Coba lagi.", "error"); }
  finally { setBusy(false); }
});

async function changeFields(target: Target, mode: "fill" | "clear", entries: FillEntry[]) {
  const tab = await activeTab();
  if (tab?.id !== target.tabId || previewTab(tab.url)?.origin !== target.origin) throw new Error("Tab changed");
  const [execution] = await chrome.scripting.executeScript({ target: { tabId: target.tabId, documentIds: [target.documentId] }, func: demoAutofill, args: [target.origin, demoPath, { mode, entries }] });
  const result = execution?.result;
  if (!result || !("changed" in result) || !Array.isArray(result.changed)) throw new Error("Form changed");
  return { changed: result.changed, skipped: result.skipped };
}

fillForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy || !fillTarget) return;
  const target = fillTarget;
  const entries = fillRows.filter((row) => row.selected.checked && row.value.value.trim()).map(({ field, value }) => ({ id: field.id, key: field.key, value: value.value }));
  if (!entries.length) return message("Pilih setidaknya satu kolom dengan nilai.", "error");
  setBusy(true);
  try {
    const result = await changeFields(target, "fill", entries);
    if (result.changed.length) {
      const previous = applied?.target.documentId === target.documentId ? applied.entries : [];
      applied = { target, entries: [...previous.filter((item) => !result.changed.some(({ id }) => id === item.id)), ...result.changed] };
      undoButton.hidden = false;
    }
    discardFillPreview();
    message(`${result.changed.length} kolom diisi. ${result.skipped} kolom berubah, sudah terisi, atau nilainya tidak valid.`, result.changed.length ? "success" : "info");
  } catch { message("Tab atau form berubah. Periksa ulang sebelum mengisi.", "error"); }
  finally { setBusy(false); }
});

undoButton.addEventListener("click", async () => {
  if (busy || !applied) return;
  setBusy(true);
  try {
    const result = await changeFields(applied.target, "clear", applied.entries);
    message(`${result.changed.length} kolom dibersihkan. ${result.skipped} kolom dibiarkan seperti sekarang.`, "success");
  } catch { message("Tab atau form berubah. Periksa kolom secara langsung.", "error"); }
  finally {
    applied = null;
    undoButton.hidden = true;
    discardFillPreview();
    setBusy(false);
  }
});

function showSignIn(origin: string) {
  signedIn = false;
  account.href = `${origin}/login`;
  account.hidden = false;
  message("Masuk ke AutoApply, lalu kembali ke tab demo dan baca ulang.", "error");
}

readButton.addEventListener("click", async () => {
  if (busy) return;
  discardFillPreview();
  resetPreview();
  setBusy(true);
  message("Membaca tab aktif…");
  try {
    const tab = await activeTab();
    showDomain(tab?.url);
    const url = previewTab(tab?.url);
    if (!url || typeof tab?.id !== "number") {
      message("Pembacaan tersedia di halaman demo lokal AutoApply.", "error");
      return;
    }

    const [execution] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readDemoJob, args: [url.origin, demoPath] });
    if (!validPreview(execution?.result) || !execution.documentId) {
      message("Detail demo tidak ditemukan. Muat ulang halaman demo lalu coba lagi.", "error");
      return;
    }
    capture = { tabId: tab.id, documentId: execution.documentId, origin: url.origin };
    for (const name of fieldNames) element<HTMLInputElement | HTMLTextAreaElement>(name).value = execution.result[name];
    source.textContent = url.host + demoPath;
    form.hidden = false;
    const session = await apiRequest(capture, null);
    if (session.status === 401) showSignIn(url.origin);
    else if (session.status !== 200) message("Sesi belum dapat diperiksa. Coba baca ulang.", "error");
    else {
      signedIn = true;
      message("Akun AutoApply terhubung melalui sesi browser.");
    }
  } catch {
    message("Tab atau AutoApply belum dapat diakses. Coba lagi.", "error");
  } finally { setBusy(false); }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy || !signedIn || !capture) return;
  const target = capture;
  const values = Object.fromEntries(new FormData(form));
  if (!validPreview(values) || !values.title.trim()) {
    message("Isi judul dan periksa panjang detail lowongan.", "error");
    return;
  }

  setBusy(true);
  message("Menyimpan lowongan…");
  try {
    const tab = await activeTab();
    if (tab?.id !== target.tabId || previewTab(tab.url)?.origin !== target.origin) {
      message("Tab telah berubah. Baca ulang halaman demo sebelum menyimpan.", "error");
      return;
    }
    const result = await apiRequest(target, values);
    if (result.status === 401) showSignIn(target.origin);
    else if (result.status === 409) message("Lowongan demo ini sudah ada di Job Inbox.", "error");
    else if (result.status === 429) message("Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.", "error");
    else if (result.status === 201 && typeof result.body === "object" && result.body && "id" in result.body && typeof result.body.id === "string" && /^[a-f\d-]{36}$/i.test(result.body.id)) {
      resetPreview();
      const detail = new URL(`/lowongan/${result.body.id}`, target.origin);
      const telegram = "telegram" in result.body ? result.body.telegram : undefined;
      if (telegram === "terkirim" || telegram === "gagal") {
        detail.searchParams.set("hasil", "ditambah");
        detail.searchParams.set("telegram", telegram);
      }
      savedJob.href = detail.href;
      savedJob.hidden = false;
      message("Lowongan tersimpan ke Job Inbox.", "success");
    } else message("Lowongan belum bisa disimpan. Periksa pratinjau lalu coba lagi.", "error");
  } catch {
    message("Koneksi terputus atau halaman berubah. Coba baca ulang tab demo.", "error");
  } finally { setBusy(false); }
});

element<HTMLButtonElement>("clear").addEventListener("click", () => {
  if (busy) return;
  resetPreview();
  message("Pratinjau dibersihkan.");
  setBusy(false);
});

function showInitialTab(url?: string) {
  if (busy) return;
  if (showDomain(url)) message("Pilih Baca tab aktif untuk menyimpan lowongan, atau Periksa form autofill untuk mengisi form demo.");
  else message("Tab ini belum didukung. Buka demo AutoApply di port 3000, lalu klik ikon extension lagi di tab demo.");
}

void activeTab().then((tab) => showInitialTab(tab?.url)).catch(() => showInitialTab());
