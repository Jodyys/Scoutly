import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { readCode } from "./support/mailpit";

const live = Boolean(process.env.AUTOAPPLY_E2E_SUPABASE_KEY?.trim());

test("pengunjung anonim diarahkan ke halaman masuk dari seluruh halaman privat", async ({ page }) => {
  for (const route of ["/dashboard", "/profil", "/onboarding", "/cv", "/lowongan", "/lowongan/tambah", "/preferensi", "/lamaran", "/integrasi", "/pengaturan"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Selamat datang kembali" })).toBeVisible();
  }
});

test("navigasi akun dapat dipakai pada layar kecil", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Tampilkan kata sandi" }).click();
  await expect(page.getByLabel("Kata sandi", { exact: true })).toHaveAttribute("type", "text");
  if (!live) {
    await expect(page.getByRole("button", { name: "Masuk", exact: true })).toBeDisabled();
    await expect(page.getByRole("status")).toContainText("Supabase belum dikonfigurasi");
  }
  await page.getByRole("link", { name: "Daftar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Buat akun AutoApply" })).toBeVisible();
  await page.getByRole("link", { name: "Masuk", exact: true }).click();
  await page.getByRole("link", { name: "Lupa kata sandi?" }).click();
  await expect(page.getByRole("heading", { name: "Lupa kata sandi?" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("daftar, verifikasi, simpan profil, keluar, dan pulihkan kata sandi", async ({ page, request }) => {
  test.skip(!live, "Jalankan Supabase lokal dan isi AUTOAPPLY_E2E_SUPABASE_KEY.");
  test.setTimeout(90_000);
  const email = `autoapply-${randomUUID()}@example.com`;

  await page.goto("/daftar");
  await page.getByLabel("Alamat email").fill(email);
  await page.getByLabel("Kata sandi", { exact: true }).fill("Awal-12345-autotest");
  await page.getByRole("button", { name: "Buat akun" }).click();
  await expect(page).toHaveURL(/\/verifikasi$/);
  await expect(page.getByRole("heading", { name: "Verifikasi alamat email" })).toBeVisible();
  await page.getByRole("textbox", { name: "Alamat email", exact: true }).fill(email);
  await page.getByLabel("Kode dari email").fill(await readCode(request, email, "Kode verifikasi AutoApply"));
  await page.getByRole("button", { name: "Verifikasi email" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByRole("button", { name: "Simpan profil" }).click();
  await expect(page.getByText("Masukkan minimal 2 karakter.")).toBeVisible();
  await page.getByLabel("Nama lengkap").fill("Dewi Pengujian");
  await page.getByRole("button", { name: "Tambah pendidikan" }).click();
  await page.getByLabel("Institusi").fill("Universitas Pengujian");
  await page.getByRole("button", { name: "Tambah pengalaman" }).click();
  await page.getByLabel("Perusahaan").fill("Perusahaan Pengujian");
  await page.getByLabel("Jabatan").fill("Analis");
  await page.getByLabel("Saya masih bekerja di sini").check();
  await expect(page.getByLabel("Tanggal selesai")).toBeDisabled();
  await page.getByLabel("Keterampilan").fill("Excel, SQL, excel");
  await page.getByRole("button", { name: "Simpan profil" }).click();
  await expect(page.getByRole("heading", { name: "Halo, Dewi Pengujian" })).toBeVisible();
  await expect(page.getByText("4 dari 4 bagian")).toBeVisible();
  await page.getByRole("link", { name: "Edit profil" }).click();
  await expect(page.getByLabel("Keterampilan")).toHaveValue("Excel, SQL");
  await expect(page.getByLabel("Institusi")).toHaveValue("Universitas Pengujian");
  await page.getByRole("button", { name: "Hapus pendidikan 1" }).click();
  await page.getByRole("button", { name: "Simpan profil" }).click();
  await expect(page.getByText("Perubahan profil tersimpan.")).toBeVisible();

  await page.getByRole("link", { name: "Pengaturan akun" }).click();
  await expect(page.getByRole("heading", { name: "Telegram", exact: true })).toBeVisible();
  await expect(page.getByRole("switch", { name: "Aktifkan notifikasi Telegram" })).toBeDisabled();
  await page.getByRole("button", { name: "Keluar dari akun" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByRole("link", { name: "Lupa kata sandi?" }).click();
  await expect(page.getByRole("heading", { name: "Lupa kata sandi?" })).toBeVisible();
  await page.getByLabel("Alamat email").fill(email);
  await page.getByRole("button", { name: "Kirim kode reset" }).click();
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.getByLabel("Alamat email").fill(email);
  await page.getByLabel("Kode dari email").fill(await readCode(request, email, "Kode reset kata sandi AutoApply"));
  await page.getByLabel("Kata sandi baru").fill("Baru-12345-autotest");
  await page.getByRole("button", { name: "Simpan kata sandi" }).click();
  await expect(page).toHaveURL(/\/login\?reset=done$/);
  await page.getByLabel("Alamat email").fill(email);
  await page.getByLabel("Kata sandi", { exact: true }).fill("Baru-12345-autotest");
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Halo, Dewi Pengujian" })).toBeVisible();
  await expect(page.getByText("3 dari 4 bagian")).toBeVisible();
});

function pdfFixture(text: string) {
  const stream = `BT /F1 12 Tf 40 160 Td (${text}) Tj ET\n`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  return Buffer.from(`${pdf}xref\n0 6\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`);
}

test("CV privat dapat diunggah, diekstrak, dikonfirmasi, diganti dan dihapus", async ({ page, request }) => {
  test.skip(!live, "Jalankan Supabase dan Storage lokal.");
  test.setTimeout(100_000);
  const api = () => createClient("http://127.0.0.1:54321", process.env.AUTOAPPLY_E2E_SUPABASE_KEY!, { auth: { persistSession: false } });
  const password = "CV-test-12345";
  const owner = api();
  const other = api();
  async function register(client: typeof owner) {
    const email = `autoapply-${randomUUID()}@example.com`;
    expect((await client.auth.signUp({ email, password })).error).toBeNull();
    expect((await client.auth.verifyOtp({ email, type: "email", token: await readCode(request, email, "Kode verifikasi AutoApply") })).error).toBeNull();
    return email;
  }
  const email = await register(owner);
  await register(other);
  await page.goto("/login");
  await page.getByLabel("Alamat email").fill(email);
  await page.getByLabel("Kata sandi", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/profil");
  await page.getByLabel("Nama lengkap").fill("Pemilik CV Pengujian");
  await page.getByRole("button", { name: "Simpan profil" }).click();
  await expect(page.getByText("Perubahan profil tersimpan.")).toBeVisible();
  await page.goto("/cv");
  await expect(page.getByText("Belum ada CV")).toBeVisible();
  await page.getByLabel("Label versi").fill("IT Support");
  await page.getByLabel("File PDF").setInputFiles({ name: "palsu.pdf", mimeType: "application/pdf", buffer: Buffer.from("rusak") });
  await page.getByRole("button", { name: "Unggah CV" }).click();
  await expect(page.getByText("Isi file tidak sesuai dengan format PDF.")).toBeVisible();
  await page.getByLabel("Label versi").fill("IT Support");
  await page.getByLabel("File PDF").setInputFiles({ name: "CV IT Support.pdf", mimeType: "application/pdf", buffer: pdfFixture("IT Support - Tel 081234567890") });
  await page.getByRole("button", { name: "Unggah CV" }).click();
  await expect(page.getByRole("heading", { name: "IT Support", exact: true })).toBeVisible();

  const first = await owner.from("resumes").select("id, file_path").single();
  expect(first.error).toBeNull();
  expect((await other.from("resumes").select("id").eq("id", first.data!.id)).data).toEqual([]);
  expect((await other.storage.from("resumes").download(first.data!.file_path)).error).toBeTruthy();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Unduh PDF" }).click();
  expect((await download).suggestedFilename()).toBe("CV IT Support.pdf");

  await page.getByRole("button", { name: "Jadikan CV utama" }).click();
  await expect(page.getByText("CV utama diperbarui.")).toBeVisible();
  await page.getByRole("button", { name: "Ekstrak teks" }).click();
  await expect(page.getByText("IT Support - Tel 081234567890")).toBeVisible({ timeout: 15_000 });
  expect((await owner.rpc("get_candidate_profile")).data).toMatchObject({ phone: "" });
  await page.getByRole("checkbox", { name: "Nomor telepon" }).check();
  await page.getByRole("button", { name: "Konfirmasi dan simpan ke profil" }).click();
  await expect(page.getByText("Saran yang Anda pilih sudah disimpan ke profil.")).toBeVisible();
  expect((await owner.rpc("get_candidate_profile")).data).toMatchObject({ phone: "081234567890" });

  await page.getByText("Ganti PDF", { exact: true }).click();
  await page.getByLabel("PDF pengganti").setInputFiles({ name: "CV Baru.pdf", mimeType: "application/pdf", buffer: pdfFixture("CV pengganti") });
  await page.getByRole("button", { name: "Simpan pengganti" }).click();
  await expect(page.getByText(/CV Baru\.pdf/)).toBeVisible();
  await expect(page.getByText("PDF CV sudah diganti.")).toBeVisible();
  const latest = await owner.from("resumes").select("id, file_path, is_default").single();
  expect(latest.data).toMatchObject({ id: first.data!.id, is_default: true });
  expect(latest.data!.file_path).not.toBe(first.data!.file_path);
  expect((await owner.storage.from("resumes").download(first.data!.file_path)).error).toBeTruthy();
  await page.getByRole("button", { name: "Hapus", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hapus CV" }).click();
  await expect(page.getByText("Belum ada CV")).toBeVisible();
  await expect(page.getByText("CV dihapus.")).toBeVisible();
  expect((await owner.storage.from("resumes").download(latest.data!.file_path)).error).toBeTruthy();
});
