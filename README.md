# AutoApply

AutoApply adalah web app berbahasa Indonesia untuk pencari kerja. Sprint 0–6 menyediakan akun email, profil kandidat, CV Manager, Job Inbox, pencocokan lowongan, tracker lamaran, dashboard, dan extension Chrome untuk demo lokal. Rencana pengembangan ada di [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).

## Menjalankan di komputer sendiri

Persyaratan pengembangan adalah Node.js 22.13 atau lebih baru, npm, dan Docker yang berjalan untuk Supabase lokal. Gunakan Supabase CLI 2.108 atau lebih baru.

Jalankan dari folder utama proyek.

```powershell
npm ci
npx supabase start
if (!(Test-Path apps/web/.env.local)) { Copy-Item .env.example apps/web/.env.local }
```

Isi `apps/web/.env.local` dengan URL API dan **publishable key** dari hasil `npx supabase status`. Gunakan `Anon key` bila CLI lokal memakai format lama. Akun web menggunakan Supabase Auth dan role PostgreSQL `authenticated`.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

```powershell
npm run dev
```

Buka [AutoApply di localhost](http://localhost:3000) dan buat akun. Buka [Mailpit lokal](http://127.0.0.1:54324) untuk membaca kode pendaftaran dan reset. Perintah `npx supabase start` menerapkan migration lokal secara berurutan. Web juga bisa dibuka tanpa konfigurasi Supabase untuk melihat layar akun dan status konfigurasi.

Untuk instalasi lokal yang sudah berjalan, jalankan `npx supabase migration up` dari root proyek untuk menerapkan migration terbaru. CV Manager memerlukan layanan Supabase Storage yang aktif.

## Mengelola CV

Buka **CV Manager**, beri label versi, lalu pilih PDF maksimal 3 MB. Setiap akun dapat menyimpan beberapa versi, memilih satu CV utama, mengunduh file, mengganti file, dan menghapusnya. CV disimpan di bucket privat `resumes` dan unduhan memerlukan sesi akun pemilik. [Kontrol akses Supabase Storage](https://supabase.com/docs/guides/storage/security/access-control)

Pilih **Ekstrak teks** untuk meninjau hingga 25 halaman atau 20.000 karakter. PDF.js membaca file pada server aplikasi. Teks ekstraksi ditampilkan untuk ditinjau dan tidak disimpan ke database. Saran telepon dan URL LinkedIn bisa diedit, dipilih, lalu dikonfirmasi untuk mengisi kolom profil yang masih kosong. Untuk PDF pindaian atau file yang tidak bisa dibaca, CV asli tetap dapat diunduh.

## Mengelola lowongan

Buka **Job Inbox** dan pilih **Tambah lowongan**. Isi minimal judul atau tautan. Tautan disimpan bersama informasi yang pengguna masukkan. Sumber ditampilkan berdasarkan domain tautan dan bisa dibuka dari halaman detail.

Pencarian mencakup judul, perusahaan, deskripsi, dan sumber di inbox sendiri. Filter lanjutan mencakup lokasi, mode kerja, jenis pekerjaan, pengalaman, dan rentang gaji per bulan dalam Rupiah. Rentang gaji mencari lowongan dengan kisaran yang beririsan. Pilih **Tandai lowongan** agar lowongan muncul di tab **Ditandai**. Dashboard menampilkan jumlah dan lowongan terbaru dari database.

Job Inbox mencegah dua entri dengan URL yang sama setelah parameter pelacakan umum dibersihkan. Untuk entri dengan judul dan perusahaan, kombinasi judul, perusahaan, dan lokasi juga harus unik per akun.

## Mencocokkan dan melacak lamaran

Isi **Preferensi kerja** untuk menentukan target posisi, kata kunci, lokasi, tipe kerja, gaji, dan bobot. Halaman detail lowongan menghitung skor dari profil, preferensi, dan detail yang tersimpan. Keterampilan serta pendidikan dibaca dari baris seperti `Keterampilan: Excel, SQL` dan `Pendidikan: S1`. Setel bobot ke `0` untuk menonaktifkan kriteria. Perhitungan menggunakan bobot kriteria yang memiliki data. Gaji menjadi informasi terpisah. Dashboard menghitung lowongan dengan skor minimal 70%.

Pilih **Catat lamaran** dari detail lowongan. Anda bisa memilih CV, menetapkan status, dan menyimpan tanggal melamar, follow-up, serta catatan. Setiap lowongan memiliki satu catatan tracker dengan riwayat perubahan status. Dashboard menampilkan follow-up yang jatuh tempo dalam tujuh hari beserta yang sudah lewat. Hapus catatan tracker terlebih dahulu jika ingin menghapus lowongan yang terhubung. Pengiriman formulir lamaran dilakukan secara manual di situs sumber.

Untuk WhatsApp, buka **Pengaturan**, aktifkan **Draf WhatsApp untuk follow-up**, isi nomor tujuan, lalu simpan. Pada follow-up di dashboard atau detail lamaran, pilih **Buka draf WhatsApp**. Draf memuat judul, perusahaan, dan tanggal follow-up. Anda dapat meninjau dan menekan Kirim di WhatsApp. Sakelar mati menyembunyikan tautan; pengingat di dashboard tetap tampil. [Dokumentasi Click to Chat](https://faq.whatsapp.com/5913398998672934/)

## Mengaktifkan notifikasi Telegram lokal

1. Buat bot khusus AutoApply lewat [BotFather](https://core.telegram.org/bots/tutorial#obtain-your-bot-token). Simpan token pada baris `TELEGRAM_BOT_TOKEN=` di `apps/web/.env.local`.
2. Buka chat pribadi dengan bot dan tekan **Start**. Kirim teks unik yang Anda pilih sendiri agar Anda bisa menemukan chat yang tepat lewat [getUpdates](https://core.telegram.org/bots/api#getupdates). Jalankan perintah berikut dari root proyek dan masukkan teks yang sama saat diminta.

   ```powershell
   $telegramToken = ((Select-String -Path apps/web/.env.local -Pattern '^TELEGRAM_BOT_TOKEN=').Line -split '=', 2)[1]
   $telegramLinkText = Read-Host 'Teks unik yang dikirim ke bot'
   (Invoke-RestMethod -Uri "https://api.telegram.org/bot$telegramToken/getUpdates").result |
     Where-Object { $_.message.chat.type -eq 'private' -and $_.message.text -ceq $telegramLinkText } |
     Select-Object -ExpandProperty message | ForEach-Object { $_.chat.id } | Select-Object -Unique
   ```

3. Lengkapi konfigurasi di `apps/web/.env.local`. Gunakan satu akun AutoApply terverifikasi dan satu chat pribadi untuk instalasi lokal ini.

   ```dotenv
   TELEGRAM_BOT_TOKEN=token_dari_BotFather
   TELEGRAM_CHAT_ID=id_chat_pribadi
   TELEGRAM_ACCOUNT_EMAIL=email_akun_AutoApply
   ```

4. Jalankan `npx supabase migration up` jika Supabase lokal sudah berjalan, lalu restart `npm run dev`. Buka **Pengaturan → Telegram**, aktifkan notifikasi, lalu simpan ambang skor. Tambahkan lowongan yang cocok ke **Job Inbox** untuk mencoba.

Bot mengirim pesan untuk lowongan baru yang mencapai ambang skor. Isi **Profil** dan **Preferensi kerja** agar ada data pencocokan. Pesan memuat judul, perusahaan, lokasi, skor, dan tautan sumber bila tersedia. Pengiriman dicoba sekali saat lowongan dibuat. Job Inbox tetap menyimpan lowongan jika bot gagal mengirim.

## Mencoba Chrome Extension

Bangun paket extension dari root proyek dengan `npm run build:extension`. Di Chrome, buka `chrome://extensions`, aktifkan **Developer mode**, pilih **Load unpacked**, lalu arahkan ke `apps/extension/dist`. Chromium modern memberi izin ke tab aktif saat pengguna memanggil extension. [Dokumentasi activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab)

Masuk ke AutoApply, buka menu **Integrasi**, lalu buka **Demo lokal** pada origin yang sama dengan tab login. Klik ikon AutoApply, pilih **Baca tab aktif**, koreksi pratinjau jika perlu, lalu pilih **Simpan ke Job Inbox**. Data demo ditandai dengan judul `[DEMO]`. Tombol **Bersihkan** membuang pratinjau. Gunakan logout web untuk mengakhiri sesi yang dipakai extension.

Paket extension menjalankan demo pada `demo-lowongan.html` di `localhost:3000` atau `127.0.0.1:3000`. Penyimpanan lowongan memakai sesi web HttpOnly, validasi server, RLS, dan batas 15 percobaan simpan per menit per akun pada proses lokal. Pratinjau tetap di memori popup sampai ada konfirmasi yang membuat entri di database. Status sumber dan langkah instalasi tersedia di halaman **Integrasi**.

Pilih **Periksa form autofill** untuk memetakan kolom kosong yang didukung. Periksa nilai dari profil, edit bila perlu, lalu pilih **Isi form yang dipilih**. Kolom ambigu dan isian sensitif tetap ditangani manual. Tombol **Bersihkan kolom yang diisi** tersedia selama popup terbuka dan menjaga perubahan yang dibuat setelah pengisian.

## Menghubungkan Supabase hosted

1. Buat proyek Supabase dan terapkan migration di `supabase/migrations` secara berurutan lewat SQL Editor atau `npx supabase link` lalu `npx supabase db push`.
2. Isi `.env.local` dengan URL proyek dan publishable key. Masukkan URL aplikasi sebagai **Site URL** di pengaturan Auth.
3. Salin `supabase/templates/confirmation.html` ke template **Confirm sign up** dan `supabase/templates/recovery.html` ke template **Reset password**. Gunakan subjek berbeda seperti pada `supabase/config.toml`. Pertahankan `{{ .Token }}` agar email menyertakan kode. [Dokumentasi template email](https://supabase.com/docs/guides/auth/auth-email-templates)
4. Sebelum mengundang pengguna di luar tim Supabase, aktifkan custom SMTP. Pengirim email bawaan Supabase hosted terbatas pada alamat anggota tim proyek. [Dokumentasi SMTP Supabase](https://supabase.com/docs/guides/auth/auth-smtp)

Paket Supabase Free saat ini mencakup 500 MB database per proyek, 1 GB file storage, dan 50.000 pengguna aktif bulanan. Untuk rilis web pribadi nonkomersial, Vercel Hobby dapat menjalankan proyek Next.js ini dengan root `apps/web` dan Node.js 22. Isi kedua variabel lingkungan sebelum build produksi dan sajikan web lewat HTTPS. [Kuota Supabase](https://supabase.com/docs/guides/platform/billing-on-supabase) · [Vercel Hobby](https://vercel.com/docs/plans/hobby)

## Pemeriksaan

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

`npm test` menjalankan validasi input dan migration aktual di PostgreSQL tertanam. Pengujian mencakup akses anonim, isolasi akun, rollback saat penyimpanan gagal, dan versi browser tab yang sudah kedaluwarsa. Uji Playwright dasar memeriksa navigasi dan akses privat tanpa memerlukan backend.

Untuk uji daftar sampai reset kata sandi melalui email lokal, jalankan Supabase lokal dengan konfigurasi repo ini, lalu isi publishable key lokal sebelum menjalankan Playwright.

```powershell
$env:AUTOAPPLY_E2E_SUPABASE_KEY = '<publishable key lokal>'
npm run test:e2e
```

Kunci E2E tersebut dipakai dengan API Supabase loopback. Pengujian membaca kode dari Mailpit lokal. Jika Chrome sudah terinstal, set `AUTOAPPLY_E2E_BROWSER=chrome` untuk menggunakan Chrome tanpa mengunduh Chromium Playwright.

Jalankan uji CV, Job Inbox, dan tracker dengan Storage lokal dan semua migration sudah diterapkan. Jika AutoApply sudah berjalan di port 3000 dengan Supabase lokal, gunakan `AUTOAPPLY_E2E_USE_RUNNING_APP=1` agar Playwright memakai server itu.

Untuk menyertakan uji toolbar extension, jalankan `npm run build:extension` dan `npx playwright install chromium --no-shell`. Dengan build web berjalan di port 3000 dan konfigurasi E2E Supabase di atas, set `AUTOAPPLY_E2E_EXTENSION=1` serta `AUTOAPPLY_E2E_USE_RUNNING_APP=1`, lalu jalankan `npm run test:e2e`. Uji ini membuka Chromium dengan profil sementara. [Pengujian extension di Playwright](https://playwright.dev/docs/chrome-extensions)
