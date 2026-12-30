# PRD --- AutoApply

**Versi:** 1.0\
**Status:** Product specification untuk implementasi MVP\
**Platform:** Web app + Chrome Extension\
**Target pasar:** Pencari kerja di Indonesia\
**Bahasa antarmuka:** Bahasa Indonesia\
**Model biaya:** Free-first; tidak bergantung pada API AI berbayar

------------------------------------------------------------------------

## 1. Ringkasan Produk

AutoApply adalah aplikasi pendamping pencarian kerja yang membantu
pengguna mengelola profil dan CV, menemukan serta menyimpan lowongan,
menilai kecocokan pekerjaan, dan mengisi formulir lamaran yang didukung
melalui Chrome Extension.

AutoApply menggunakan pendekatan **semi-otomatis (human-in-the-loop)**.
Sistem boleh membantu membaca halaman lowongan, mengisi data yang sudah
tersimpan, dan menyiapkan lamaran. Pengguna harus memeriksa hasilnya dan
menekan tombol kirim/Apply sendiri. AutoApply tidak boleh mengirim
lamaran tanpa persetujuan eksplisit pengguna.

Produk dibangun bertahap. MVP berfokus pada profil, CV, pencatatan
lowongan, pencocokan sederhana, dan extension untuk autofill pada
formulir yang kompatibel. Integrasi sumber lowongan dikembangkan satu
per satu hanya melalui metode yang diizinkan oleh masing-masing
platform.

### 1.1 Tujuan produk

1.  Mengurangi pengisian data berulang saat melamar pekerjaan.
2.  Membantu pengguna menyimpan dan mengelola lowongan dari beberapa
    sumber.
3.  Menyediakan pencocokan lowongan berbasis kriteria yang transparan.
4.  Menyediakan pelacakan status lamaran dalam satu tempat.
5.  Menyediakan fondasi teknis yang dapat dikembangkan ke Android
    setelah web stabil.

### 1.2 Bukan tujuan MVP

-   Mengirim lamaran secara massal atau otomatis tanpa review pengguna.
-   Melewati CAPTCHA, MFA, login, paywall, rate limit, atau mekanisme
    keamanan situs.
-   Mengambil data melalui scraping yang melanggar ketentuan platform.
-   Menjamin bahwa semua formulir di semua situs dapat diisi otomatis.
-   Menggunakan AI/API berbayar sebagai ketergantungan inti.
-   Membuat aplikasi Android pada fase pertama.

------------------------------------------------------------------------

## 2. Pengguna Sasaran dan Persona

### Persona utama

Pencari kerja di Indonesia, termasuk fresh graduate dan kandidat
berpengalaman, yang melamar ke beberapa perusahaan dan ingin menghemat
waktu mengisi data berulang.

### Kebutuhan utama

-   Menyimpan profil pribadi, pendidikan, pengalaman, dan keterampilan.
-   Mengunggah dan mengelola CV PDF.
-   Mencari atau memasukkan lowongan dari JobStreet, LinkedIn, Glints,
    dan Indeed.
-   Menyaring lowongan berdasarkan posisi, lokasi, gaji, tipe kerja, dan
    pengalaman.
-   Mengetahui alasan kecocokan atau ketidakcocokan lowongan.
-   Mengisi formulir dengan data profil melalui extension.
-   Meninjau, mengedit, lalu mengirim lamaran sendiri.
-   Melihat riwayat lamaran dan tindak lanjut.

------------------------------------------------------------------------

## 3. Platform dan Ruang Lingkup

### 3.1 Target platform

-   JobStreet
-   LinkedIn
-   Glints
-   Indeed
-   Website karier perusahaan sebagai sumber tambahan, jika didukung dan
    diizinkan.

### 3.2 Strategi integrasi bertahap

Jangan mengasumsikan semua situs menyediakan API publik atau mengizinkan
scraping maupun autofill. Sebelum membuat adapter untuk sebuah platform,
lakukan pemeriksaan terhadap dokumentasi resmi, ketentuan penggunaan,
robots/access policies yang relevan, dan mekanisme integrasi yang
tersedia.

Urutan implementasi: 1. **MVP:** pengguna dapat menambahkan lowongan
secara manual melalui form atau menyimpan URL dan detail lowongan. 2.
**Extension dasar:** membaca informasi yang terlihat pada tab aktif
hanya setelah pengguna menekan tombol extension; pengguna dapat
mengoreksi detail sebelum menyimpan. 3. **Autofill generik:** mengisi
field formulir standar yang dikenali dengan yakin, di halaman yang
diizinkan. 4. **Adapter platform:** implementasikan satu per satu
setelah tinjauan kompatibilitas dan kebijakan. Adapter dapat
dinonaktifkan melalui konfigurasi jika situs berubah atau tidak lagi
mengizinkan fitur. 5. **Sumber resmi/API/partner:** gunakan jika
tersedia dan sesuai syarat.

Jangan membuat crawler latar belakang yang mengumpulkan lowongan secara
agresif. Jangan mengakses endpoint privat atau merekayasa API internal
platform.

### 3.3 Matriks dukungan

Tampilkan status dukungan secara jujur di halaman Integrasi: - Manual
entry: tersedia. - Simpan URL dan detail yang dimasukkan pengguna:
tersedia. - Baca halaman aktif atas tindakan pengguna: tersedia hanya
untuk halaman yang kompatibel. - Autofill: hanya field yang didukung dan
dikenali. - Pengiriman lamaran: selalu dilakukan manual oleh pengguna. -
Integrasi platform tertentu: status `Planned`, `Available`, `Limited`,
atau `Disabled`; jangan menampilkan `Available` sebelum diuji.

------------------------------------------------------------------------

## 4. Fitur dan Persyaratan Fungsional

Prioritas: - **P0:** wajib untuk MVP. - **P1:** penting setelah MVP
stabil. - **P2:** pengembangan lanjutan.

### 4.1 Authentication dan akun

**P0** - Register, login, logout menggunakan Supabase Auth. - Mendukung
email/password; verifikasi email mengikuti konfigurasi Supabase. -
Halaman profil akun. - Proteksi halaman privat. - Pengguna hanya dapat
membaca dan mengubah data miliknya sendiri. - Sediakan alur reset
password.

**Acceptance criteria** - Pengguna yang belum login tidak dapat membuka
dashboard atau data privat. - Pengguna A tidak dapat membaca data
pengguna B, termasuk dengan mengubah ID di request. - Logout mengakhiri
sesi pada aplikasi.

### 4.2 Onboarding dan profil kandidat

**P0** Pengguna dapat mengisi: - Nama lengkap. - Email. - Nomor
telepon. - Kota/provinsi. - URL LinkedIn/portofolio (opsional). -
Ringkasan profesional. - Pendidikan: institusi, jurusan, jenjang, tahun
mulai/selesai. - Pengalaman: perusahaan, jabatan, tanggal, deskripsi. -
Keterampilan. - Bahasa. - Sertifikasi (opsional). - Status pengalaman:
fresh graduate/berpengalaman. - Preferensi kerja dan kisaran gaji.

Validasi input, tandai field opsional, dan izinkan pengguna melewati
bagian yang belum relevan. Jangan mengarang data yang tidak diisi.

### 4.3 CV Manager

**P0** - Upload CV PDF. - Simpan metadata file, ukuran, tanggal unggah,
dan label versi. - Pengguna dapat melihat daftar, mengunduh, mengganti,
atau menghapus CV. - Tandai satu CV sebagai default. - Batasi tipe file
dan ukuran upload melalui konfigurasi yang aman. - Ekstraksi teks PDF
dilakukan secara lokal/di server menggunakan library open-source yang
sesuai, tanpa API berbayar. - Teks hasil ekstraksi hanya menjadi saran
pengisian profil; pengguna wajib mengonfirmasi sebelum menyimpan.

**P1** - Beberapa versi CV, misalnya IT Support, Admin, Customer
Service. - Peringatan jika PDF berupa scan tanpa teks yang dapat
diekstrak. - Preview dokumen.

**Acceptance criteria** - File hanya dapat diakses pemiliknya melalui
Storage policy atau signed URL berumur pendek. - Penghapusan CV
menghapus referensi database dan file sesuai kebijakan retensi. -
Ekstraksi gagal tidak boleh merusak file asli atau mengisi data secara
diam-diam.

### 4.4 Job Search dan Job Inbox

**P0** - Form tambah lowongan manual. - Field lowongan: judul,
perusahaan, lokasi, URL sumber, deskripsi, tipe kerja, kisaran gaji
(opsional), pengalaman, tanggal ditemukan, sumber, dan catatan. - Simpan
lowongan dari URL yang ditempel pengguna. - Pengguna dapat mengedit data
yang salah atau tidak lengkap. - Deteksi duplikat berdasarkan URL
ternormalisasi dan kombinasi perusahaan + judul + lokasi. - Filter dan
pencarian lokal atas lowongan yang sudah tersimpan.

**P1** - Tombol extension `Save this job` untuk mengirim detail halaman
aktif yang terlihat dan telah diparse ke Job Inbox. - Parser dibuat per
adapter dan memiliki confidence score. - Selalu tampilkan preview
sebelum menyimpan. - Bila parsing tidak yakin, minta pengguna mengisi
atau mengoreksi manual.

**P2** - Integrasi sumber tambahan yang sudah ditinjau kebijakannya.

### 4.5 Filter dan preferensi pekerjaan

**P0** - Kata kunci posisi. - Lokasi/kota. - Remote, hybrid, on-site. -
Full-time, part-time, contract, internship. - Rentang gaji (opsional). -
Tingkat pengalaman. - Kata kunci wajib dan kata kunci yang dihindari.

### 4.6 Job Matching

**P0** Gunakan algoritma berbasis aturan/kata kunci yang dapat
dijelaskan, bukan AI berbayar.

Komponen skor awal (bobot dapat dikonfigurasi): - Kecocokan
keterampilan: 40%. - Kecocokan jabatan/kata kunci: 25%. - Pengalaman:
15%. - Lokasi dan tipe kerja: 10%. - Pendidikan/sertifikasi: 10%.

Ketentuan: - Skor hanya indikator bantuan, bukan jaminan diterima. -
Tampilkan faktor yang cocok dan gap yang ditemukan. - Field yang tidak
tersedia tidak boleh dianggap cocok secara otomatis; normalisasi bobot
hanya dari komponen yang punya data. - Pengguna dapat mengubah bobot
atau menonaktifkan kriteria. - Jangan menyimpulkan atribut sensitif
kandidat.

**Acceptance criteria** - Skor yang sama pada input yang sama
menghasilkan hasil yang sama. - UI menjelaskan faktor pembentuk skor. -
Lowongan tanpa deskripsi memadai ditandai `Insufficient data`, bukan
diberi skor seolah akurat.

### 4.7 Chrome Extension --- AutoFill Assistant

**P0** Buat Chrome Extension Manifest V3 terpisah dari web app.

Fungsi: - Pengguna menekan ikon extension untuk memulai. - Extension
hanya berjalan pada tab aktif setelah tindakan pengguna. - Extension
mengidentifikasi field formulir umum: nama, email, telepon, lokasi, URL
profil, pendidikan, pengalaman, dan ringkasan. - Cocokkan field
berdasarkan label, name, autocomplete, placeholder, dan konteks DOM. -
Tampilkan panel konfirmasi berisi pemetaan field dan nilai yang akan
diisi. - Pengguna dapat mengedit atau mengosongkan nilai sebelum menekan
`Fill form`. - Isi hanya field yang confidence-nya melewati ambang
konfigurasi. - Field ambigu, pertanyaan esai, pertanyaan legal, izin
kerja, ekspektasi gaji, dan pertanyaan screening harus dibiarkan kosong
atau ditandai untuk jawaban manual kecuali pengguna memilih jawaban yang
telah disimpan dan memeriksanya. - Pengguna tetap mengirim formulir
secara manual. - Tampilkan notifikasi hasil: field terisi, dilewati, dan
gagal. - Sediakan tombol `Clear filled fields` jika memungkinkan. -
Jangan menyimpan isi halaman atau form ke server secara default.

**P1** - Template jawaban yang dibuat dan disetujui pengguna. - Pemetaan
field tambahan per situs yang telah ditinjau. - Deteksi perubahan form
dan fallback aman.

**Aturan keselamatan dan kepatuhan** - Tidak ada auto-submit. - Tidak
ada mass apply. - Tidak ada CAPTCHA solving atau bypass. - Tidak ada
bypass login, MFA, anti-bot, paywall, atau rate limit. - Jangan membaca
password, OTP, token, atau data pembayaran. - Jangan mengirim data ke
domain selain domain AutoApply yang dikonfigurasi dan diperlukan. -
Gunakan permission Chrome seminimal mungkin; utamakan `activeTab` dan
host permission terbatas daripada akses semua situs. - Jangan
menginjeksikan script ke halaman tanpa tindakan pengguna. - Jika situs
melarang otomatisasi, nonaktifkan autofill pada situs tersebut dan
sediakan pencatatan manual. - Jangan menjanjikan kompatibilitas dengan
semua platform.

**Acceptance criteria** - Extension tidak berjalan otomatis pada semua
tab. - Tidak ada tombol atau jalur kode yang mengirim form. - Pengguna
melihat nilai dan target field sebelum autofill. - Field yang tidak
dikenal dilewati. - Extension tidak menyimpan kredensial situs kerja.

### 4.8 Application Tracker

**P0** Status: - Saved - Ready to Apply - Applied - Interview -
Rejected - Offer - Accepted - Withdrawn

Fitur: - Ubah status secara manual. - Simpan tanggal Apply. - Catatan
dan tanggal follow-up. - Riwayat perubahan status. - Filter berdasarkan
status, perusahaan, posisi, dan tanggal. - Tautan kembali ke lowongan.

**P1** - Tampilan Kanban. - Pengingat follow-up (in-app terlebih dahulu;
notifikasi eksternal opsional).

### 4.9 Dashboard

**P0** Tampilkan: - Jumlah lowongan tersimpan. - Jumlah lowongan yang
cocok. - Lamaran siap direview. - Lamaran terkirim. - Interview. -
Offer/Accepted. - Aktivitas terbaru. - Lowongan yang perlu
ditindaklanjuti.

Angka harus dihitung dari database pengguna, bukan data dummy.

### 4.10 Settings dan privasi

**P0** - Pengaturan profil dan preferensi. - Kelola CV. - Kelola
sesi/login sesuai kemampuan Supabase. - Ekspor data pengguna dalam
format yang wajar. - Hapus akun dan data terkait dengan konfirmasi. -
Penjelasan data apa yang disimpan dan untuk tujuan apa.

------------------------------------------------------------------------

## 5. Alur Pengguna Utama

### Flow A --- Pengguna baru

1.  Pengguna membuka AutoApply.
2.  Register/login.
3.  Mengisi onboarding profil.
4.  Mengunggah CV.
5.  Mengonfirmasi hasil ekstraksi CV.
6.  Menentukan preferensi pekerjaan.
7.  Masuk ke dashboard.

### Flow B --- Menambahkan lowongan

1.  Pengguna membuka Job Search.
2.  Menambahkan lowongan secara manual atau menggunakan extension pada
    halaman yang kompatibel.
3.  Extension menampilkan preview hasil pembacaan.
4.  Pengguna mengoreksi data.
5.  Pengguna menyimpan lowongan.
6.  Sistem menghitung job match.
7.  Lowongan muncul di Job Inbox.

### Flow C --- Menyiapkan lamaran

1.  Pengguna membuka detail lowongan.
2.  Memilih CV yang akan digunakan.
3.  Membuka halaman lowongan.
4.  Menekan extension.
5.  Extension mendeteksi field yang didukung.
6.  Pengguna meninjau pemetaan dan nilai.
7.  Pengguna menekan `Fill form`.
8.  Pengguna memeriksa seluruh formulir di situs sumber.
9.  Pengguna menekan tombol Apply/Submit di situs tersebut sendiri.
10. Pengguna kembali ke AutoApply dan menandai status `Applied`.

### Flow D --- Memantau lamaran

1.  Pengguna membuka Application Tracker.
2.  Memperbarui status.
3.  Menambahkan catatan atau tanggal follow-up.
4.  Dashboard memperbarui statistik.

------------------------------------------------------------------------

## 6. Halaman dan Navigasi

Gunakan sidebar desktop dan navigasi responsif untuk layar kecil.

1.  **Dashboard** --- ringkasan aktivitas.
2.  **Job Search** --- pencarian/filter atas lowongan yang tersimpan dan
    sumber yang tersedia.
3.  **Job Inbox** --- daftar lowongan baru dan hasil extension.
4.  **Saved Jobs** --- lowongan yang disimpan.
5.  **Applications** --- tracker lamaran.
6.  **CV Manager** --- CV dan versi.
7.  **My Profile** --- profil kandidat.
8.  **Preferences** --- kriteria pekerjaan.
9.  **Integrations** --- status dukungan sumber dan panduan extension.
10. **Settings** --- akun, privasi, ekspor, dan penghapusan data.

Halaman detail lowongan harus menampilkan deskripsi, sumber, URL,
tanggal ditemukan, skor dan alasan kecocokan, CV yang disarankan,
status, serta aksi simpan/siapkan lamaran.

------------------------------------------------------------------------

## 7. Desain UI/UX

### Arah visual

-   Light mode sebagai tema utama.
-   Bersih, profesional, sederhana, dan mudah digunakan.
-   Warna dasar putih/abu sangat muda, teks gelap, aksen biru.
-   Hindari tampilan terlalu ramai atau terlalu banyak animasi.
-   Gunakan status badge yang konsisten dan tidak berlebihan.
-   Layout responsif untuk desktop, tablet, dan mobile web.

### Komponen UI

-   Sidebar navigasi.
-   Header dengan profil pengguna.
-   KPI cards pada dashboard.
-   Search bar dan filter.
-   Job cards/list.
-   Detail lowongan.
-   Progress/score meter.
-   Kanban/list tracker.
-   Upload dropzone.
-   Dialog konfirmasi untuk autofill, delete, dan perubahan penting.
-   Toast untuk sukses/gagal.

### UX penting

-   Empty state harus menjelaskan langkah berikutnya.
-   Loading, error, dan success state wajib tersedia.
-   Semua form memiliki label yang jelas dan validasi.
-   Jangan menggunakan data contoh seolah-olah data nyata.
-   Sediakan data demo hanya melalui mode demo yang jelas dan terpisah.

------------------------------------------------------------------------

## 8. Arsitektur Teknis

### 8.1 Stack yang direkomendasikan

  -----------------------------------------------------------------------
  Area                                Teknologi
  ----------------------------------- -----------------------------------
  Web frontend                        Next.js App Router + TypeScript

  Styling                             Tailwind CSS

  UI components                       shadcn/ui

  Backend                             Next.js Route Handlers / Server
                                      Actions secara terkontrol

  Database                            Supabase PostgreSQL Free

  Authentication                      Supabase Auth

  File storage                        Supabase Storage Free

  Browser extension                   Chrome Extension Manifest V3 +
                                      TypeScript

  PDF parsing                         PDF.js atau library open-source
                                      setara

  Validation                          Zod

  Forms                               React Hook Form

  Testing                             Vitest + Playwright untuk E2E web

  Deployment                          Vercel Free untuk web; extension
                                      dikemas untuk developer mode
                                      terlebih dahulu
  -----------------------------------------------------------------------

Gunakan versi dependency stabil yang kompatibel pada saat implementasi.
Catat versi di package manager lockfile. Jangan mengasumsikan kuota
gratis tidak terbatas; dokumentasikan batas layanan dan sediakan opsi
pengembangan lokal.

### 8.2 Gambaran arsitektur

``` text
Next.js Web App
  ├── Authentication (Supabase Auth)
  ├── Candidate Profile
  ├── CV Manager
  ├── Job Inbox & Matching
  ├── Application Tracker
  └── API / Server-side validation
          |
          v
      Supabase
      ├── PostgreSQL
      ├── Storage
      └── Row Level Security

Chrome Extension (Manifest V3)
  ├── Popup / Side Panel
  ├── Content Script
  ├── Field Detection & Mapping
  ├── User Review
  └── Fill Supported Fields
          |
          v
      AutoApply API
      (hanya untuk sinkronisasi yang diperlukan)
```

### 8.3 Prinsip integrasi extension

-   Extension dan web app adalah dua paket yang terpisah.
-   Gunakan autentikasi yang aman untuk menghubungkan extension dengan
    akun AutoApply.
-   Jangan menaruh Supabase service-role key di browser atau extension.
-   Jangan mengirim access token melalui URL atau log.
-   Batasi API berdasarkan identitas pengguna dan validasi server-side.
-   Gunakan pesan extension dengan schema yang tervalidasi.
-   Hindari menyimpan data kandidat dalam `chrome.storage.local` lebih
    lama dari yang dibutuhkan; sediakan logout dan clear local data.
-   Extension harus menampilkan domain aktif agar pengguna tahu halaman
    yang sedang diproses.

------------------------------------------------------------------------

## 9. Rancangan Database

Gunakan UUID sebagai primary key, `created_at` dan `updated_at` pada
tabel yang relevan, foreign key, index, dan constraint.

### 9.1 Tabel `profiles`

-   `id` UUID PK, sama dengan `auth.users.id`.
-   `full_name` text.
-   `phone` text nullable.
-   `city` text nullable.
-   `province` text nullable.
-   `linkedin_url` text nullable.
-   `portfolio_url` text nullable.
-   `summary` text nullable.
-   `experience_level` text nullable.
-   `created_at`, `updated_at`.

### 9.2 Tabel `educations`

-   `id` UUID PK.
-   `user_id` UUID FK.
-   `institution` text.
-   `degree` text nullable.
-   `major` text nullable.
-   `start_year` integer nullable.
-   `end_year` integer nullable.
-   `description` text nullable.

### 9.3 Tabel `experiences`

-   `id` UUID PK.
-   `user_id` UUID FK.
-   `company` text.
-   `job_title` text.
-   `location` text nullable.
-   `start_date` date nullable.
-   `end_date` date nullable.
-   `is_current` boolean default false.
-   `description` text nullable.

### 9.4 Tabel `skills`

-   `id` UUID PK.
-   `user_id` UUID FK.
-   `name` text.
-   `category` text nullable.
-   Unique constraint yang sesuai untuk mencegah skill duplikat per
    pengguna.

### 9.5 Tabel `resumes`

-   `id` UUID PK.
-   `user_id` UUID FK.
-   `file_path` text.
-   `file_name` text.
-   `file_size` bigint.
-   `mime_type` text.
-   `label` text nullable.
-   `is_default` boolean default false.
-   `extracted_text` text nullable dengan akses terbatas.
-   `created_at`.

### 9.6 Tabel `job_preferences`

-   `id` UUID PK.
-   `user_id` UUID FK unique.
-   `keywords` text\[\].
-   `excluded_keywords` text\[\].
-   `locations` text\[\].
-   `work_modes` text\[\].
-   `employment_types` text\[\].
-   `min_salary` numeric nullable.
-   `max_salary` numeric nullable.
-   `experience_level` text nullable.
-   `weights` jsonb dengan schema tervalidasi.

### 9.7 Tabel `jobs`

-   `id` UUID PK.
-   `user_id` UUID FK.
-   `title` text.
-   `company` text nullable.
-   `location` text nullable.
-   `source_name` text.
-   `source_url` text nullable.
-   `description` text nullable.
-   `employment_type` text nullable.
-   `work_mode` text nullable.
-   `salary_min` numeric nullable.
-   `salary_max` numeric nullable.
-   `experience_requirement` text nullable.
-   `date_posted` date nullable.
-   `date_found` timestamptz.
-   `status` text.
-   `notes` text nullable.
-   `created_at`, `updated_at`.

Untuk MVP, lowongan yang dimasukkan pengguna disimpan sebagai data milik
pengguna. Jika kelak dibuat katalog lowongan bersama, pisahkan entitas
global dari data personal dan tinjau kembali dasar penggunaan datanya.

### 9.8 Tabel `job_matches`

-   `id` UUID PK.
-   `user_id` UUID FK.
-   `job_id` UUID FK.
-   `score` numeric.
-   `score_breakdown` jsonb.
-   `matched_keywords` text\[\].
-   `missing_keywords` text\[\].
-   `explanation` text.
-   `calculated_at` timestamptz.

### 9.9 Tabel `applications`

-   `id` UUID PK.
-   `user_id` UUID FK.
-   `job_id` UUID FK.
-   `resume_id` UUID FK nullable.
-   `status` text.
-   `applied_at` timestamptz nullable.
-   `follow_up_at` timestamptz nullable.
-   `notes` text nullable.
-   `created_at`, `updated_at`.

Buat constraint/index untuk mencegah duplikasi lamaran aktif pada job
yang sama bagi pengguna, dengan mempertimbangkan aturan bisnis.

### 9.10 Tabel `application_events`

-   `id` UUID PK.
-   `user_id` UUID FK.
-   `application_id` UUID FK.
-   `old_status` text nullable.
-   `new_status` text.
-   `note` text nullable.
-   `created_at`.

### 9.11 Tabel `integration_settings`

-   `id` UUID PK.
-   `user_id` UUID FK.
-   `source_name` text.
-   `enabled` boolean.
-   `support_status` text.
-   `settings` jsonb tervalidasi.
-   `updated_at`.

### 9.12 RLS dan storage

-   Aktifkan RLS untuk semua tabel yang menyimpan data pengguna.
-   Policy SELECT/INSERT/UPDATE/DELETE membatasi `user_id = auth.uid()`.
-   Untuk `profiles`, batasi `id = auth.uid()`.
-   Tabel turunan harus memvalidasi kepemilikan parent record, bukan
    hanya menerima user_id dari client.
-   Bucket CV bersifat private.
-   Akses file melalui signed URL yang singkat atau mekanisme download
    terautentikasi.
-   Jangan pernah mengekspos service-role key ke client.
-   Buat migration SQL yang dapat diulang secara terkontrol dan
    dokumentasikan urutannya.

------------------------------------------------------------------------

## 10. API dan Kontrak Data

Gunakan endpoint server-side dengan autentikasi dan validasi Zod. Nama
endpoint dapat disesuaikan, tetapi perilakunya harus konsisten.

Contoh: - `GET /api/profile` - `PUT /api/profile` - `GET /api/jobs` -
`POST /api/jobs` - `GET /api/jobs/:id` - `PATCH /api/jobs/:id` -
`DELETE /api/jobs/:id` - `POST /api/jobs/:id/match` -
`GET /api/applications` - `POST /api/applications` -
`PATCH /api/applications/:id` - `POST /api/extension/jobs/preview` -
`POST /api/extension/jobs` - `GET /api/extension/profile`

Ketentuan: - Semua endpoint privat membutuhkan sesi pengguna yang
valid. - Validasi payload, ukuran input, dan ownership. - Terapkan rate
limiting yang wajar pada endpoint extension. - Jangan menerima `user_id`
dari client sebagai sumber otoritatif; ambil dari sesi terautentikasi. -
Respons error tidak boleh membocorkan secret atau stack trace. -
Tambahkan pagination pada daftar jobs dan applications.

Contoh payload preview extension:

``` json
{
  "sourceUrl": "https://example.com/job/123",
  "sourceName": "manual",
  "job": {
    "title": "IT Support",
    "company": "Example Company",
    "location": "Jakarta",
    "description": "Job description visible on the page"
  }
}
```

Payload di atas hanya contoh format. Jangan menganggap URL contoh
sebagai integrasi nyata.

------------------------------------------------------------------------

## 11. Persyaratan Keamanan, Privasi, dan Kepatuhan

1.  Terapkan prinsip least privilege pada web app, database, Storage,
    dan extension.
2.  Simpan secret hanya di environment server.
3.  Sediakan `.env.example` tanpa secret asli.
4.  Validasi dan sanitasi input pengguna.
5.  Batasi MIME type, ukuran, dan nama file upload.
6.  Jangan merender HTML deskripsi lowongan tanpa sanitasi.
7.  Jangan menyimpan password akun JobStreet/LinkedIn/Glints/Indeed.
8.  Jangan meminta atau menyimpan OTP/MFA.
9.  Jangan membaca atau mengekstrak informasi sensitif yang tidak
    diperlukan.
10. Jangan menjalankan auto-submit, mass apply, CAPTCHA bypass, atau
    anti-bot evasion.
11. Extension hanya bekerja setelah tindakan pengguna dan pada domain
    yang relevan.
12. Sediakan privacy notice yang menjelaskan penyimpanan CV, profil, dan
    data lamaran.
13. Sediakan penghapusan akun dan data dengan konfirmasi.
14. Catat aktivitas penting tanpa memasukkan isi CV, token, password,
    atau data sensitif ke log.
15. Periksa ketentuan platform sebelum mengaktifkan adapter atau
    autofill khusus situs.

------------------------------------------------------------------------

## 12. Non-Functional Requirements

### Kinerja

-   Halaman utama terasa responsif pada koneksi internet umum.
-   Gunakan pagination dan query database efisien.
-   Hindari mengirim seluruh CV atau deskripsi panjang jika tidak
    diperlukan.
-   Extension harus ringan dan tidak menghambat halaman sumber.

### Keandalan

-   Tampilkan pesan error yang dapat dipahami.
-   Kegagalan extension tidak boleh mengubah atau mengirim formulir.
-   Operasi simpan dan update harus memberi feedback yang jelas.
-   Hindari kehilangan data saat navigasi atau refresh.

### Aksesibilitas

-   Label input jelas.
-   Navigasi keyboard.
-   Kontras teks memadai.
-   Status tidak hanya dibedakan dengan warna.

### Kompatibilitas

-   Web mendukung Chrome dan browser modern berbasis Chromium.
-   Extension menargetkan Chrome Manifest V3.
-   Layout responsif untuk mobile web.
-   Jangan menjanjikan dukungan browser yang belum diuji.

------------------------------------------------------------------------

## 13. Struktur Folder yang Disarankan

``` text
autoapply/
├── apps/
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── profile/
│   │   │   ├── resumes/
│   │   │   ├── jobs/
│   │   │   ├── matching/
│   │   │   └── applications/
│   │   ├── lib/
│   │   └── tests/
│   └── extension/
│       ├── src/
│       │   ├── popup/
│       │   ├── content/
│       │   ├── background/
│       │   ├── adapters/
│       │   ├── field-detection/
│       │   └── shared/
│       ├── manifest.json
│       └── tests/
├── packages/
│   ├── shared-types/
│   ├── validation/
│   └── matching/
├── supabase/
│   ├── migrations/
│   └── seed.sql
├── docs/
├── .env.example
├── package.json
└── README.md
```

Monorepo boleh menggunakan pnpm workspaces atau struktur lain yang lebih
sederhana jika tim kecil. Jangan membuat abstraksi berlebihan sebelum
diperlukan.

------------------------------------------------------------------------

## 14. Rencana Implementasi

### Sprint 0 --- Setup

-   Buat repository.
-   Setup Next.js, TypeScript, Tailwind, shadcn/ui.
-   Setup Supabase project dan environment.
-   Setup lint, format, test, dan CI dasar.
-   Buat dokumentasi setup lokal.

### Sprint 1 --- Authentication dan profil

-   Register/login/logout.
-   Route protection.
-   Onboarding.
-   CRUD profil, pendidikan, pengalaman, skill.
-   RLS dan test akses lintas pengguna.

### Sprint 2 --- CV Manager

-   Upload PDF.
-   Private Storage.
-   Daftar dan pengelolaan CV.
-   Ekstraksi teks dan konfirmasi data.
-   Validasi file dan error state.

### Sprint 3 --- Jobs dan dashboard

-   CRUD lowongan manual.
-   Filter, pencarian, detail, deduplikasi.
-   Dashboard dari data nyata.
-   Empty/loading/error state.

### Sprint 4 --- Matching dan tracker

-   Algoritma skor transparan.
-   Breakdown kecocokan.
-   CRUD applications.
-   Status history dan follow-up.

### Sprint 5 --- Chrome Extension dasar

-   Manifest V3.
-   Popup/side panel.
-   Autentikasi aman dengan AutoApply.
-   Preview penyimpanan lowongan.
-   Uji di halaman demo lokal yang dibuat sendiri.

### Sprint 6 --- Autofill aman

-   Deteksi field umum.
-   Confidence threshold.
-   Preview dan konfirmasi.
-   Isi field tanpa submit.
-   Logging hasil minimal.
-   Pengujian form dengan variasi label dan struktur DOM.

### Sprint 7 --- Integrasi sumber

-   Tinjau kebijakan dan metode resmi tiap platform.
-   Pilih sumber pertama yang paling memungkinkan.
-   Buat adapter terisolasi dan feature flag.
-   Uji regresi.
-   Dokumentasikan keterbatasan dan status dukungan.
-   Jangan mengaktifkan adapter yang tidak sesuai ketentuan.

### Sprint 8 --- Stabilitas dan rilis

-   Security review.
-   Accessibility review.
-   E2E test.
-   Uji backup/export/delete.
-   Dokumentasi instalasi extension developer mode.
-   Deploy web.
-   Rilis MVP terbatas.

------------------------------------------------------------------------

## 15. Testing dan Definition of Done

### Test minimum

-   Unit test untuk matching, normalisasi URL, deduplikasi, validasi,
    dan field mapping.
-   Integration test untuk CRUD dan RLS.
-   E2E test untuk onboarding, upload CV, tambah job, tracker, dan
    dashboard.
-   Extension test menggunakan fixture HTML lokal, bukan menguji bypass
    proteksi situs nyata.
-   Test bahwa autofill tidak pernah memicu submit.
-   Test pengguna A tidak dapat membaca data pengguna B.
-   Test upload file tidak valid.
-   Test error jaringan dan sesi kedaluwarsa.

### Definition of Done per fitur

Fitur dianggap selesai jika: 1. UI berfungsi pada data nyata. 2.
Loading, empty, success, dan error state tersedia. 3. Validasi client
dan server tersedia. 4. Akses data diuji dengan RLS. 5. Unit/integration
test yang relevan lulus. 6. Tidak ada secret di repository atau bundle
client. 7. Dokumentasi penggunaan diperbarui. 8. Tidak ada tombol palsu
atau data dummy yang menyamar sebagai fitur aktif.

### Kriteria MVP siap digunakan

-   Pengguna dapat mendaftar dan login.
-   Pengguna dapat membuat profil dan mengelola CV.
-   Pengguna dapat menambah, mengedit, menyimpan, dan mencari lowongan.
-   Dashboard menampilkan statistik dari database.
-   Matching menampilkan skor dan alasan.
-   Pengguna dapat mencatat serta memperbarui status lamaran.
-   Extension dapat menyimpan preview lowongan dan mengisi field standar
    pada fixture yang didukung.
-   Pengguna harus menekan tombol Apply/Submit sendiri.
-   RLS dan akses file privat telah diuji.
-   Setup lokal dan deployment terdokumentasi.

------------------------------------------------------------------------

## 16. Risiko dan Mitigasi

  -----------------------------------------------------------------------
  Risiko                              Mitigasi
  ----------------------------------- -----------------------------------
  Perubahan UI situs kerja            Adapter terpisah, feature flag,
                                      fallback manual

  Ketentuan situs membatasi           Tinjau kebijakan; matikan fitur
  automation                          yang tidak diizinkan

  Form tidak dikenali                 Confidence threshold dan input
                                      manual

  Parsing CV salah                    Pengguna mengonfirmasi hasil
                                      ekstraksi

  Kuota layanan gratis terlampaui     Monitoring kuota, optimasi, local
                                      development

  Kebocoran CV/data pribadi           RLS, private storage, signed URL,
                                      minimisasi log

  Skor matching menyesatkan           Tampilkan breakdown dan
                                      keterbatasan

  Extension gagal di halaman tertentu Laporkan field yang dilewati;
                                      jangan submit
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 17. Model Biaya

Target pengembangan dan operasi awal adalah gratis sejauh kuota layanan
memungkinkan.

-   Next.js, TypeScript, Tailwind, shadcn/ui: open-source.
-   Chrome Extension Manifest V3: tanpa biaya penggunaan.
-   Supabase Free: gunakan sesuai batas paket saat ini.
-   PDF.js dan library matching: open-source.
-   Hosting: gunakan free tier yang tersedia atau jalankan lokal.
-   Tidak ada API AI berbayar sebagai dependensi.
-   Tidak ada layanan scraping berbayar.

Biaya dapat muncul jika kuota gratis terlampaui, membutuhkan domain
khusus, atau extension dipublikasikan melalui jalur distribusi berbayar.
Verifikasi harga dan batas layanan sebelum rilis; jangan mengasumsikan
paket gratis permanen atau tanpa batas.

------------------------------------------------------------------------

## 18. Instruksi Implementasi untuk Gemini / Antigravity

Bangun aplikasi berdasarkan PRD ini dengan aturan berikut:

1.  Baca seluruh PRD sebelum membuat kode.
2.  Mulai dari Sprint 0 dan Sprint 1; jangan langsung membuat seluruh
    fitur sekaligus.
3.  Buat `IMPLEMENTATION_PLAN.md` berisi urutan pekerjaan, keputusan
    teknis, dan file yang akan dibuat.
4.  Buat struktur proyek dan dokumentasi setup yang dapat dijalankan.
5.  Gunakan TypeScript strict mode dan komponen yang reusable tanpa
    overengineering.
6.  Buat migration SQL dan RLS sejak awal, bukan ditunda sampai akhir.
7.  Buat `.env.example`; jangan pernah meminta pengguna menaruh secret
    di source code.
8.  Jika kredensial Supabase belum tersedia, buat integrasi yang jelas
    dan dokumentasikan variabel yang dibutuhkan. Jangan berpura-pura
    koneksi backend sudah berhasil.
9.  Implementasikan fitur end-to-end satu per satu: UI, API, database,
    validasi, dan test.
10. Jangan menggunakan data dummy untuk menggantikan fitur backend. Jika
    demo diperlukan, beri label DEMO.
11. Jangan mengklaim integrasi JobStreet, LinkedIn, Glints, atau Indeed
    aktif sebelum adapter benar-benar dibuat, diuji, dan ditinjau
    kebijakannya.
12. Jangan membuat auto-submit, mass apply, CAPTCHA bypass, login
    bypass, atau anti-bot evasion.
13. Chrome Extension harus meminta tindakan pengguna, menampilkan
    preview, dan tidak mengirim formulir.
14. Setelah setiap sprint, jalankan lint, typecheck, test, dan build.
    Perbaiki error sebelum melanjutkan.
15. Perbarui `README.md`, `IMPLEMENTATION_PLAN.md`, dan checklist
    progres.
16. Jangan menghapus atau menimpa pekerjaan yang sudah ada tanpa
    memeriksa repository terlebih dahulu.
17. Jika ada keputusan yang belum ditentukan, pilih solusi paling
    sederhana, aman, gratis, dan mudah dirawat; dokumentasikan asumsi
    tersebut.
18. Berhenti setelah setiap sprint besar dan berikan ringkasan file yang
    dibuat, cara menjalankan, hasil test, keterbatasan, dan pekerjaan
    berikutnya.

### Perintah awal yang harus dilakukan agent

-   Periksa isi repository dan kondisi environment.
-   Jika repository kosong, inisialisasi monorepo sederhana.
-   Buat `IMPLEMENTATION_PLAN.md`.
-   Buat `README.md` dan `.env.example`.
-   Setup aplikasi web dan koneksi Supabase.
-   Implementasikan autentikasi dan profil terlebih dahulu.
-   Jangan lanjut ke extension sampai fondasi web, database, dan RLS
    lulus test.

------------------------------------------------------------------------

## 19. Definisi Keberhasilan Produk

MVP dinilai berhasil jika pengguna dapat mengelola profil dan CV,
menyimpan lowongan dari sumber yang didukung, memahami kecocokan
lowongan, menyiapkan pengisian formulir dengan extension, mengirim
lamaran secara manual, dan melacak hasilnya dalam satu aplikasi.

**Prinsip utama AutoApply: membantu pengguna melamar lebih efisien,
bukan mengambil alih keputusan atau mengirim lamaran tanpa kendali
pengguna.**
