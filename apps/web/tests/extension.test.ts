import { describe, expect, it } from "vitest";
import { previewTab, validPreview } from "../../extension/src/fixture";
import { profileKeys, validProfile } from "../../extension/src/autofill";
import { demoRequestOrigin, extensionDraft, readDemoJson, takeSaveSlot } from "@/features/extension/demo-request";

const origin = "http://127.0.0.1:3000";
const api = `${origin}/api/extension/jobs`;
const demo = `${origin}/demo-lowongan.html`;
const preview = { title: "[DEMO] Staf Operasional", company: "Contoh", location: "Jakarta", description: "Detail contoh" };
const headers = { "x-autoapply-extension": "1", "sec-fetch-site": "same-origin", referer: demo, origin, "content-type": "application/json" };

describe("batas pratinjau extension", () => {
  it("menerima tab demo dengan origin dan path yang terdaftar", () => {
    expect(previewTab(demo)?.origin).toBe(origin);
    for (const url of ["http://localhost:3001/demo-lowongan.html", "http://localhost:5173/demo-lowongan.html", "https://example.com/demo-lowongan.html", `${origin}/profil`, "chrome://extensions/"]) {
      expect(previewTab(url)).toBeNull();
    }
    expect(validPreview(preview)).toBe(true);
    expect(validPreview({ ...preview, description: "x".repeat(4001) })).toBe(false);
  });

  it("memeriksa metadata browser dan origin sebelum sesi", () => {
    expect(demoRequestOrigin(new Request(api, { method: "POST", headers }))).toBe(origin);
    expect(demoRequestOrigin(new Request("http://localhost:3000/api/extension/jobs", { headers: { ...headers, host: "127.0.0.1:3000" } }))).toBe(origin);
    expect(demoRequestOrigin(new Request(api, { method: "POST", headers: { ...headers, origin: "https://example.com" } }))).toBeNull();
    expect(demoRequestOrigin(new Request(api, { headers: { ...headers, referer: `${origin}/profil` } }))).toBeNull();
    expect(demoRequestOrigin(new Request(api, { headers: { ...headers, "sec-fetch-site": "cross-site" } }))).toBeNull();
    expect(extensionDraft.safeParse({ ...preview, user_id: "id-lain" }).success).toBe(false);
  });

  it("memerlukan bentuk data profil yang lengkap dengan nilai teks terbatas", () => {
    const profile = Object.fromEntries(profileKeys.map((key) => [key, ""]));
    expect(validProfile(profile)).toBe(true);
    expect(validProfile({ email: "test@example.com" })).toBe(false);
    expect(validProfile({ ...profile, summary: "x".repeat(2001) })).toBe(false);
  });

  it("membatasi body sebelum menyimpan dan menolak tipe konten yang keliru", async () => {
    expect(await readDemoJson(new Request(api, { method: "POST", headers, body: JSON.stringify(preview) }))).toEqual({ body: preview });
    expect(await readDemoJson(new Request(api, { method: "POST", headers, body: "x".repeat(33000) }))).toEqual({ error: 413 });
    expect(await readDemoJson(new Request(api, { method: "POST", headers: { "content-type": "text/plain" }, body: "not json" }))).toEqual({ error: 415 });
  });

  it("membatasi penyimpanan per akun dan membuka jendela baru setelah semenit", () => {
    for (let index = 0; index < 15; index++) expect(takeSaveSlot("account-a", 10)).toBe(true);
    expect(takeSaveSlot("account-a", 11)).toBe(false);
    expect(takeSaveSlot("account-b", 11)).toBe(true);
    expect(takeSaveSlot("account-a", 60010)).toBe(true);
  });
});
