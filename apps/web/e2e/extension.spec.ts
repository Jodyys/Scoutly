import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { chromium, expect, test, type CDPSession } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { readCode } from "./support/mailpit";

const origin = "http://127.0.0.1:3000";
const key = process.env.AUTOAPPLY_E2E_SUPABASE_KEY?.trim();

async function popupSession(protocol: CDPSession, targetId: string) {
  const { sessionId } = await protocol.send("Target.attachToTarget", { targetId, flatten: false });
  let serial = 0;
  return {
    async evaluate(expression: string) {
      const id = ++serial;
      return new Promise<unknown>((resolve, reject) => {
        const receive = (event: { sessionId: string; message: string }) => {
          if (event.sessionId !== sessionId) return;
          const packet = JSON.parse(event.message) as { id?: number; error?: { message: string }; result?: { result: { value?: unknown }; exceptionDetails?: { text: string } } };
          if (packet.id !== id) return;
          clearTimeout(timer);
          protocol.off("Target.receivedMessageFromTarget", receive);
          if (packet.error || packet.result?.exceptionDetails) reject(new Error(packet.error?.message ?? packet.result?.exceptionDetails?.text));
          else resolve(packet.result?.result.value);
        };
        const timer = setTimeout(() => {
          protocol.off("Target.receivedMessageFromTarget", receive);
          reject(new Error("Popup did not answer Runtime.evaluate"));
        }, 5000);
        protocol.on("Target.receivedMessageFromTarget", receive);
        void protocol.send("Target.sendMessageToTarget", { sessionId, message: JSON.stringify({
          id, method: "Runtime.evaluate", params: { expression, returnByValue: true },
        }) }).catch((error) => {
          clearTimeout(timer);
          protocol.off("Target.receivedMessageFromTarget", receive);
          reject(error);
        });
      });
    },
    async close() {
      await protocol.send("Target.closeTarget", { targetId });
      await expect.poll(async () => {
        const targets = await protocol.send("Target.getTargets", { filter: [{ exclude: false }] });
        return targets.targetInfos.some((target) => target.targetId === targetId);
      }).toBe(false);
    },
  };
}

test("extension MV3 membaca tab demo melalui toolbar dan menyimpan pratinjau yang dikonfirmasi", async ({ request }, testInfo) => {
  test.skip(process.env.AUTOAPPLY_E2E_EXTENSION !== "1" || !key, "Bangun extension dan jalankan AutoApply serta Supabase di port lokal standar.");
  test.setTimeout(60_000);
  const path = resolve(testInfo.project.testDir, "../../extension/dist");
  const browser = await chromium.launch({
    channel: "chromium",
    ignoreDefaultArgs: ["--disable-extensions"],
    args: ["--enable-unsafe-extension-debugging"],
  });
  try {
    const protocol = await browser.newBrowserCDPSession();
    const { id } = await protocol.send("Extensions.loadUnpacked", { path, enableInIncognito: true });
    const context = await browser.newContext();
    const fixture = await context.newPage();
    await fixture.goto(`${origin}/login`);
    async function openPopup() {
      const { targetInfos } = await protocol.send("Target.getTargets", { filter: [{ type: "tab" }, { exclude: true }] });
      const tab = targetInfos.find((target) => target.url === fixture.url()) ?? targetInfos[0];
      expect(tab).toBeDefined();
      await protocol.send("Extensions.triggerAction", { id, targetId: tab.targetId });
      let targetId: string | undefined;
      await expect.poll(async () => {
        const targets = await protocol.send("Target.getTargets", { filter: [{ exclude: false }] });
        targetId = targets.targetInfos.find((target) => target.url === `chrome-extension://${id}/popup.html`)?.targetId;
        return Boolean(targetId);
      }).toBe(true);
      const popup = await popupSession(protocol, targetId!);
      await expect.poll(() => popup.evaluate("document.readyState")).toBe("complete");
      return popup;
    }
    const unsupported = await openPopup();
    await expect.poll(() => unsupported.evaluate("document.querySelector('#status').textContent")).toContain("Tab ini belum didukung.");
    expect(await unsupported.evaluate("document.querySelector('#demo-actions').hidden")).toBe(true);
    expect(await unsupported.evaluate("document.querySelector('#open-demo').hidden")).toBe(false);
    expect(await unsupported.evaluate("document.querySelector('#open-demo').href")).toBe(`${origin}/demo-lowongan.html`);
    await expect.poll(() => unsupported.evaluate("window.innerWidth")).toBeGreaterThanOrEqual(380);
    expect(await unsupported.evaluate("document.documentElement.scrollWidth <= window.innerWidth")).toBe(true);
    await unsupported.close();

    await fixture.goto(`${origin}/demo-lowongan.html`);
    const anonymous = await openPopup();
    await anonymous.evaluate("document.querySelector('#read').click()");
    await expect.poll(() => anonymous.evaluate("document.querySelector('#status').textContent")).toContain("Masuk ke AutoApply, lalu kembali");
    expect(await anonymous.evaluate("document.querySelector('#save').disabled")).toBe(true);
    await anonymous.close();

    const email = `autoapply-${randomUUID()}@example.com`;
    const password = "Demo-Extension-Test-1234";
    const owner = createClient("http://127.0.0.1:54321", key!, { auth: { persistSession: false } });
    expect((await owner.auth.signUp({ email, password })).error).toBeNull();
    const token = await readCode(request, email, "Kode verifikasi AutoApply");
    expect((await owner.auth.verifyOtp({ email, type: "email", token })).error).toBeNull();
    await fixture.goto(`${origin}/login`);
    await fixture.getByLabel("Alamat email").fill(email);
    await fixture.getByLabel("Kata sandi", { exact: true }).fill(password);
    await fixture.getByRole("button", { name: "Masuk", exact: true }).click();
    await expect(fixture).toHaveURL(/\/dashboard$/);
    await fixture.goto(`${origin}/profil`);
    await fixture.getByLabel("Nama lengkap").fill("Kandidat Demo");
    await fixture.getByLabel("Kota").fill("Jakarta");
    await fixture.getByLabel("Nomor telepon").fill("081234567890");
    await fixture.getByRole("button", { name: "Simpan profil" }).click();
    await expect(fixture.getByText("Perubahan profil tersimpan.")).toBeVisible();

    await fixture.goto(`${origin}/demo-lowongan.html`);
    await fixture.locator("[data-autoapply-field=location]").evaluate((element) => { element.setAttribute("hidden", ""); });
    const popup = await openPopup();
    expect(await popup.evaluate("document.querySelector('#preview').hidden")).toBe(true);
    await popup.evaluate("document.querySelector('#read').click()");
    await expect.poll(() => popup.evaluate("document.querySelector('#status').textContent")).toContain("Akun AutoApply terhubung melalui sesi browser.");
    expect(await popup.evaluate("document.querySelector('#title').value")).toBe("[DEMO] Staf Operasional");
    expect(await popup.evaluate("document.querySelector('#location').value")).toBe("");
    expect((await owner.from("jobs").select("id")).data).toEqual([]);

    await popup.evaluate("document.querySelector('#title').value = '[DEMO] Operasional yang sudah diperiksa'; document.querySelector('#save').click()");
    await expect.poll(() => popup.evaluate("document.querySelector('#status').textContent")).toContain("Lowongan tersimpan ke Job Inbox.");
    const stored = await owner.from("jobs").select("id,title,source_url,location").single();
    expect(stored.error).toBeNull();
    expect(stored.data).toMatchObject({ title: "[DEMO] Operasional yang sudah diperiksa", source_url: `${origin}/demo-lowongan.html`, location: null });
    expect(await popup.evaluate("document.querySelector('#saved-job').href")).toBe(`${origin}/lowongan/${stored.data!.id}`);

    await popup.evaluate("document.querySelector('#read').click()");
    await expect.poll(() => popup.evaluate("document.querySelector('#save').disabled")).toBe(false);
    await popup.evaluate("document.querySelector('#save').click()");
    await expect.poll(() => popup.evaluate("document.querySelector('#status').textContent")).toContain("Lowongan demo ini sudah ada di Job Inbox.");

    await fixture.evaluate(() => {
      document.querySelector<HTMLInputElement>("#demo-phone")!.value = "081000000000";
      document.body.dataset.submissions = "0";
      document.querySelector("form[data-autoapply-demo-form]")!.addEventListener("submit", (event) => { event.preventDefault(); document.body.dataset.submissions = "1"; });
    });
    await popup.evaluate("document.querySelector('#scan').click()");
    await expect.poll(() => popup.evaluate("document.querySelector('#autofill-preview').hidden")).toBe(false);
    expect(await popup.evaluate("document.querySelector('[aria-label=\"Nilai Nama lengkap\"]').value")).toBe("Kandidat Demo");
    await expect(fixture.locator("#demo-name")).toHaveValue("");
    await fixture.evaluate(() => { document.querySelector<HTMLInputElement>("#demo-city")!.placeholder = "Kode OTP"; });
    await popup.evaluate("document.querySelector('[aria-label=\"Nilai Nama lengkap\"]').value = 'Nama Ditinjau'; document.querySelector('#fill').click()");
    await expect.poll(() => popup.evaluate("document.querySelector('#status').textContent")).toContain("2 kolom diisi");
    await expect(fixture.locator("#demo-name")).toHaveValue("Nama Ditinjau");
    await expect(fixture.locator("#demo-email")).toHaveValue(email);
    await expect(fixture.locator("#demo-phone")).toHaveValue("081000000000");
    for (const id of ["city", "password", "otp", "pay", "authorization", "essay", "unknown"]) await expect(fixture.locator(`#demo-${id}`)).toHaveValue("");
    await fixture.evaluate(() => { document.querySelector<HTMLInputElement>("#demo-name")!.value = "Diedit sendiri"; });
    await popup.evaluate("document.querySelector('#undo-fill').click()");
    await expect.poll(() => popup.evaluate("document.querySelector('#status').textContent")).toContain("1 kolom dibersihkan");
    await expect(fixture.locator("#demo-email")).toHaveValue("");
    await expect(fixture.locator("#demo-name")).toHaveValue("Diedit sendiri");
    await expect(fixture.locator("body")).toHaveAttribute("data-submissions", "0");
  } finally { await browser.close(); }
});
