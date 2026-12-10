# Website Resmi & Backend REST API - Bustanul Athfal 'Aisyiyah Pacitan

Aplikasi web terpadu untuk **Bustanul Athfal 'Aisyiyah Pacitan** yang menggabungkan halaman profil sekolah, portal PPDB online, publikasi berita/artikel, formulir kontak, serta panel admin (`/admin` atau `/admin.html`) dengan backend REST API Node.js/Express.js dan database PostgreSQL murni.

---

## 1. Arsitektur Aplikasi

Proyek ini menggunakan pola **Unified Project (Pendekatan A)** di mana frontend statis dan backend REST API berada dalam satu repositori dan dilayani dari satu origin yang sama (*same-origin*):

- **Frontend:** HTML5, CSS3, Tailwind CSS Play CDN v3, dan Vanilla JavaScript. Seluruh komunikasi data dilakukan melalui helper terpusat [`assets/js/api.js`](assets/js/api.js) ke prefix `/api/*` dengan `credentials: 'same-origin'`.
- **Backend REST API:** Express.js (`backend/src/app.js`) yang memisahkan tanggung jawab menjadi *routes*, *middlewares*, *validators* (Zod), *controllers*, *services*, dan *repositories*.
- **Entry Point Lokal & Serverless:**
  - Lokal: [`server.js`](server.js) membungkus `app` Express untuk menyajikan aset statis `/assets` dan halaman HTML publik yang masuk daftar putih, serta menangani *graceful shutdown* (`SIGINT`/`SIGTERM`).
  - Vercel Serverless: [`api/index.js`](api/index.js) mengekspor langsung instance `app` Express tanpa `app.listen()`, dipetakan melalui [`vercel.json`](vercel.json) untuk rute `/api/*`.
- **Database PostgreSQL Murni:** Menggunakan driver `node-postgres` (`pg`) dengan *parameterized query* (`$1, $2, ...`), manajemen pool koneksi ramah serverless (`backend/src/config/database.js`), dan transaksi eksplisit (`BEGIN`/`COMMIT`/`ROLLBACK`) untuk pendaftaran PPDB multi-tabel.

Alur request utama:

```text
Browser (index.html / ppdb.html / berita.html / admin)
   |
   | fetch('/api/...', same-origin + optional Bearer JWT)
   v
Entry Point: server.js (lokal) atau api/index.js (Vercel /api/*)
   |
   v
Express Middleware (Helmet, CORS, JSON/URL limit 512kb, Rate Limit, Multer memoryStorage, Zod, Auth JWT)
   |
   v
Controller -> Service -> Repository (pg Pool / Transaction)
   |
   v
PostgreSQL >= 13 (Database murni, tanpa ORM & tanpa SDK pihak ketiga)
```

---

## 2. Teknologi yang Digunakan

### Frontend
- **HTML5 Semantik** (10 halaman termasuk panel admin)
- **CSS3 Modular** (`assets/css/style.css`, `assets/css/responsive.css`, `assets/css/admin-lte-theme.css`) dengan CSS Custom Properties
- **Tailwind CSS Play CDN v3** untuk 9 halaman publik (`assets/js/tailwind.config.js`)
- **AdminLTE v4.10.4 + Bootstrap 5.3.3** (vendored lokal di `assets/vendor/adminlte/`, tanpa CDN pihak ketiga) khusus untuk panel `/admin`
- **Vanilla JavaScript** (`api.js`, `navigation.js`, `main.js`, `forms.js`, `news.js`, `gallery.js`, `admin.js`) tanpa *bundler* atau framework frontend
- **Lucide Icons** (vendored lokal `assets/js/vendor/lucide.min.js`, v0.469.0, tanpa CDN pihak ketiga)
- **Google Fonts:** Nunito (heading) dan Inter (body)

> **Catatan Konsol Browser:** Penggunaan Tailwind Play CDN (`https://cdn.tailwindcss.com`) memunculkan satu peringatan standar *"cdn.tailwindcss.com should not be used in production"* di DevTools Console. Hal ini normal untuk arsitektur frontend tanpa *build step*.

### Backend & Pengujian
- **Runtime:** Node.js `>=20.0.0`
- **Framework Web:** Express.js (`^4.21.2`)
- **Database & Driver:** PostgreSQL `>=13` dengan `pg` (`^8.13.3`) murni (tanpa `@supabase/*` dan tanpa `@vercel/postgres`)
- **Autentikasi & Keamanan:** `jsonwebtoken` (`^9.0.2`), `bcryptjs` (`^2.4.3`), `helmet` (`^8.0.0`), `cors` (`^2.8.5`), `express-rate-limit` (`^7.5.0`)
- **Validasi & Konfigurasi:** `zod` (`^3.24.2`), `dotenv` (`^16.4.7`)
- **Unggah Berkas:** `multer` (`^2.0.0`) dengan `memoryStorage` dan validasi *magic bytes*
- **Pengujian:** Vitest (`^3.0.7`) dan Supertest (`^7.0.0`)

---

## 3. Struktur Folder

```text
kindergarten-website/
├── .env.example
├── .gitignore
├── .vercelignore
├── package.json
├── package-lock.json
├── server.js
├── vercel.json
├── vitest.config.js
├── README.md
├── index.html
├── profil.html
├── akademik.html
├── ppdb.html
├── galeri.html
├── berita.html
├── detail-berita.html
├── faq.html
├── design-system.html
├── admin.html
├── api/
│   └── index.js
├── assets/
│   ├── css/
│   │   ├── admin-lte-theme.css
│   │   ├── responsive.css
│   │   └── style.css
│   ├── favicon/
│   │   ├── favicon.png
│   │   └── favicon.svg
│   ├── images/
│   │   ├── activities/
│   │   ├── facilities/
│   │   ├── hero/
│   │   ├── illustrations/
│   │   ├── logo/
│   │   └── news/
│   ├── js/
│   │   ├── vendor/
│   │   │   └── lucide.min.js
│   │   ├── admin-cms.js
│   │   ├── admin.js
│   │   ├── api.js
│   │   ├── forms.js
│   │   ├── gallery.js
│   │   ├── main.js
│   │   ├── navigation.js
│   │   ├── news.js
│   │   ├── site-content.js
│   │   └── tailwind.config.js
│   └── vendor/
│       └── adminlte/
│           ├── adminlte.min.css
│           ├── adminlte.min.js
│           └── bootstrap.bundle.min.js
└── backend/
    ├── migrations/
    │   ├── 001_initial_schema.sql
    │   ├── 002_rate_limit_counters.sql
    │   ├── 003_cms_media_and_content.sql
    │   ├── run-migrations.js
    │   └── setup-db.js
    ├── seeds/
    │   └── run-seed.js
    ├── src/
    │   ├── app.js
    │   ├── config/
    │   │   ├── database.js
    │   │   └── env.js
    │   ├── controllers/
    │   │   ├── auth.controller.js
    │   │   ├── contact.controller.js
    │   │   ├── health.controller.js
    │   │   ├── media.controller.js
    │   │   ├── news.controller.js
    │   │   ├── ppdb.controller.js
    │   │   └── siteContent.controller.js
    │   ├── middlewares/
    │   │   ├── auth.middleware.js
    │   │   ├── error.middleware.js
    │   │   ├── mediaUpload.middleware.js
    │   │   ├── rateLimit.middleware.js
    │   │   ├── upload.middleware.js
    │   │   └── validate.middleware.js
    │   ├── repositories/
    │   │   ├── admin.repository.js
    │   │   ├── contact.repository.js
    │   │   ├── media.repository.js
    │   │   ├── news.repository.js
    │   │   ├── ppdb.repository.js
    │   │   └── siteContent.repository.js
    │   ├── routes/
    │   │   ├── auth.routes.js
    │   │   ├── contact.routes.js
    │   │   ├── index.js
    │   │   ├── media.routes.js
    │   │   ├── news.routes.js
    │   │   ├── ppdb.routes.js
    │   │   └── siteContent.routes.js
    │   ├── services/
    │   │   ├── auth.service.js
    │   │   ├── contact.service.js
    │   │   ├── media.service.js
    │   │   ├── news.service.js
    │   │   ├── ppdb.service.js
    │   │   └── siteContent.service.js
    │   ├── utils/
    │   │   ├── AppError.js
    │   │   ├── asyncHandler.js
    │   │   ├── csv.js
    │   │   └── response.js
    │   └── validators/
    │       ├── auth.validator.js
    │       ├── contact.validator.js
    │       ├── news.validator.js
    │       ├── ppdb.validator.js
    │       └── siteContent.validator.js
│   └── tests/
│       ├── helpers/
│       │   └── db.helper.js
│       ├── auth.test.js
│       ├── cms-media.test.js
│       ├── contact.test.js
│       ├── database.test.js
│       ├── health-security.test.js
│       ├── news.test.js
│       └── ppdb.test.js
└── scripts/
    └── build-static.js
```

---

## 4. Persyaratan Instalasi

Pastikan perangkat lunak berikut sudah terpasang di mesin pengembangan:

1. **Node.js `>=20.0.0`** dan **npm** (periksa dengan `node -v` dan `npm -v`).
2. **PostgreSQL `>=13`** (diuji secara lokal dengan PostgreSQL 17; dapat berjalan pada port default `5432` atau port khusus seperti `5434`).
3. Instal seluruh dependensi proyek dari direktori root repositori:

```bash
npm install
```

---

## 5. Cara Membuat Database PostgreSQL

Pastikan file `.env` sudah dibuat dan variabel `DATABASE_URL` serta `DATABASE_URL_TEST` sudah diisi (lihat Bagian 7).

### Opsi A: Otomatis melalui Script `db:setup` (Direkomendasikan)

Script `backend/migrations/setup-db.js` membaca `DATABASE_URL` dan `DATABASE_URL_TEST` dari `.env`, terhubung ke database pemeliharaan `postgres`, lalu membuat kedua database (`kindergarten_aba` dan `kindergarten_aba_test`) secara idempotent jika belum tersedia:

```bash
npm run db:setup
```

> Jika role PostgreSQL Anda tidak memiliki hak `CREATEDB` (`42501`), buat database secara manual terlebih dahulu menggunakan Opsi B, lalu jalankan `npm run db:setup` untuk memastikan koneksinya siap.

### Opsi B: Manual via `psql` atau pgAdmin 4

Jalankan perintah SQL berikut sebagai superuser (`postgres`):

```sql
CREATE DATABASE kindergarten_aba;
CREATE DATABASE kindergarten_aba_test;
```

---

## 6. Cara Menjalankan Migration & Seed

### 1. Menjalankan Migrasi Skema

```bash
npm run db:migrate
```

Perintah ini menjalankan `backend/migrations/run-migrations.js` yang:
- Membuat tabel pelacakan `schema_migrations` jika belum ada.
- Membaca file `.sql` di `backend/migrations/` secara berurutan (`001_initial_schema.sql`, `002_rate_limit_counters.sql`).
- Mengeksekusi setiap migrasi yang belum tercatat dalam satu transaksi (`BEGIN`/`COMMIT`) dan mencatatnya ke `schema_migrations`.

Tabel yang dibuat oleh migrasi:
- `schema_migrations`
- `admins`
- `ppdb_registrations` (didukung sequence `ppdb_reg_seq`)
- `ppdb_parents`
- `ppdb_family_health`
- `ppdb_disease_histories`
- `ppdb_documents` (menyimpan berkas PDF/JPG/PNG pada kolom `BYTEA`)
- `news_articles`
- `contact_messages`
- `rate_limit_counters` (counter rate limiter bersama berbasis PostgreSQL untuk runtime serverless)

### 2. Menjalankan Seed Data Awal

```bash
npm run db:seed
```

Perintah ini menjalankan `backend/seeds/run-seed.js` secara idempotent:
- **9 Artikel Berita Awal:** Dimasukkan dengan `ON CONFLICT (slug) DO NOTHING`, sehingga aman dijalankan berulang kali tanpa menimpa artikel yang sudah disunting.
- **Akun Admin Awal:** Menggunakan `ADMIN_INITIAL_USERNAME`, `ADMIN_INITIAL_EMAIL`, `ADMIN_INITIAL_PASSWORD`, dan `ADMIN_INITIAL_NAME` dari `.env` dengan `ON CONFLICT (username) DO UPDATE` dan hashing `bcryptjs` (cost factor 12).
- **Proteksi Password Lemah:** Tidak ada password default lemah di dalam kode. Jika `ADMIN_INITIAL_PASSWORD` kosong, kurang dari 8 karakter, atau masih diawali `ganti_`, proses seed akan melewati pembuatan admin dengan pesan peringatan yang jelas.

---

## 7. Cara Mengisi Environment Variables

Salin template `.env.example` menjadi `.env` di direktori root proyek:

- **Windows PowerShell:** `Copy-Item .env.example .env`
- **macOS / Linux:** `cp .env.example .env`

> File `.env` sudah masuk ke `.gitignore` dan **tidak boleh** di-commit ke repositori.

| Variabel | Wajib | Contoh Nilai Non-Rahasia | Fungsi |
|---|---|---|---|
| `NODE_ENV` | Opsional (default `development`) | `development` | Mode runtime aplikasi (`development`, `test`, atau `production`). |
| `PORT` | Opsional (default `3000`) | `3000` | Port HTTP server lokal (`server.js`). |
| `DATABASE_URL` | Wajib (non-test) | `postgresql://postgres:ganti_password_postgres@localhost:5434/kindergarten_aba` | Connection string PostgreSQL utama untuk development/production. |
| `DATABASE_URL_TEST` | Wajib saat `npm test` | `postgresql://postgres:ganti_password_postgres@localhost:5434/kindergarten_aba_test` | Connection string PostgreSQL terpisah khusus suite pengujian Vitest. |
| `DB_SSL` | Opsional (default `false`) | `false` | Mengaktifkan SSL (`rejectUnauthorized: false`) untuk koneksi DB jarak jauh/cloud. |
| `DB_POOL_MAX` | Opsional (default `5`) | `5` | Batas maksimum koneksi dalam `pg.Pool` (1 sampai 50; `5` ramah Vercel Serverless). |
| `JWT_SECRET` | Wajib (min. 32 karakter di non-test) | `ganti_dengan_jwt_secret_acak_minimal_32_karakter` | Kunci penandatanganan token JWT admin (`HS256`). |
| `JWT_EXPIRES_IN` | Opsional (default `8h`) | `8h` | Masa berlaku token JWT sesi admin. |
| `CORS_ORIGINS` | Opsional | `http://localhost:3000,http://127.0.0.1:3000,https://aba-pacitan.vercel.app` | Daftar origin yang diizinkan oleh CORS, dipisahkan koma. |
| `ADMIN_INITIAL_USERNAME` | Wajib untuk `db:seed` admin | `admin_tu` | Username akun admin awal (di-upsert oleh `npm run db:seed`). |
| `ADMIN_INITIAL_EMAIL` | Wajib untuk `db:seed` admin | `admin@abapacitan.sch.id` | Email akun admin awal. |
| `ADMIN_INITIAL_PASSWORD` | Wajib untuk `db:seed` admin (min. 8 karakter) | `ganti_dengan_password_admin_minimal_8_karakter` | Password akun admin awal (dihash `bcryptjs` saat `db:seed`). |
| `ADMIN_INITIAL_NAME` | Opsional | `Tata Usaha BA Aisyiyah Pacitan` | Nama lengkap admin yang tampil di panel admin. |
| `RATE_LIMIT_DISABLED` | Opsional (default `true` hanya saat `NODE_ENV=test`) | `false` | Menonaktifkan rate limiter sementara jika diatur `true` pada environment non-test. |

### Cara Mengganti Kredensial Admin atau Database Kapan Saja

- **Mengganti Password / Email / Nama Admin:** Ubah nilai `ADMIN_INITIAL_USERNAME`, `ADMIN_INITIAL_EMAIL`, `ADMIN_INITIAL_PASSWORD`, dan `ADMIN_INITIAL_NAME` di `.env`, lalu jalankan ulang `npm run db:seed`. Script akan melakukan upsert berdasarkan `username` dan memperbarui hash password serta profilnya.
- **Mengganti Koneksi / Password PostgreSQL:** Cukup perbarui `DATABASE_URL` (dan `DATABASE_URL_TEST` bila diperlukan) di `.env`, lalu restart server (`npm run dev` atau `npm start`).

---

## 8. Cara Menjalankan Backend Lokal

### Mode Pengembangan (Auto-Reload)

```bash
npm run dev
```

Menjalankan `node --watch server.js` pada `PORT` yang dikonfigurasi (default `3000`).

### Mode Produksi Lokal

```bash
npm start
```

### Verifikasi Health Check

Buka atau panggil endpoint berikut untuk memastikan Express dan koneksi PostgreSQL aktif:

```bash
curl http://localhost:3000/api/health
```

Respons sukses (`200 OK`):

```json
{
  "success": true,
  "message": "Layanan berjalan dengan baik.",
  "data": {
    "status": "ok",
    "database": "connected",
    "timestamp": "2026-12-04T15:00:00.000Z"
  }
}
```

---

## 9. Cara Menjalankan Frontend

Karena proyek menggunakan arsitektur *same-origin* antara frontend dan API `/api/*`, **selalu akses frontend melalui server Express lokal (`http://localhost:3000/`)**, bukan dengan membuka file HTML langsung (`file://`) atau Live Server pada port berbeda.

Halaman yang tersedia:
- `http://localhost:3000/` atau `/index.html` - Beranda + section kontak terintegrasi (`#kontak`)
- `http://localhost:3000/profil.html` - Profil Sekolah
- `http://localhost:3000/akademik.html` - Kurikulum & Program Akademik
- `http://localhost:3000/ppdb.html` - Formulir Pendaftaran PPDB Online + unggah berkas
- `http://localhost:3000/galeri.html` - Galeri Kegiatan
- `http://localhost:3000/berita.html` - Daftar Berita & Artikel dinamis dari PostgreSQL
- `http://localhost:3000/detail-berita.html?slug=...` - Detail Berita berdasarkan `slug`
- `http://localhost:3000/faq.html` - Tanya Jawab (FAQ)
- `http://localhost:3000/design-system.html` - Panduan Token Desain & Komponen UI
- `http://localhost:3000/admin` atau `/admin.html` - Panel Admin Sekolah (PPDB, Berita, Pesan Kontak) dengan header `X-Robots-Tag: noindex, nofollow`

### Keamanan Static File Serving (`server.js`)

Server lokal menerapkan *whitelist* ketat pada `ALLOWED_HTML_PAGES` serta menyajikan aset statis hanya dari direktori `/assets` dengan opsi `dotfiles: 'ignore'` dan `index: false`. Permintaan langsung ke file atau folder sensitif seperti `/.env`, `/package.json`, `/server.js`, atau `/backend/*` otomatis ditolak (`404`).

---

## 10. Daftar Endpoint API (21 Endpoint)

Seluruh endpoint berada di bawah prefix `/api`. Header autentikasi admin menggunakan `Authorization: Bearer <token_jwt>`.

### Ringkasan Seluruh 21 Endpoint

| No | Method | Path | Akses | Rate Limit / Catatan | Ringkasan Parameter / Query / Body |
|---|---|---|---|---|---|
| 1 | `GET` | `/api/health` | Publik | - | Cek kesehatan layanan & koneksi PostgreSQL (`SELECT 1`). |
| 2 | `POST` | `/api/auth/login` | Publik | 15 req / 15 menit | Body JSON: `identifier` (username atau email, 3-120 kar.), `password` (1-128 kar.). |
| 3 | `GET` | `/api/auth/me` | Admin JWT | - | Mengambil profil admin aktif berdasarkan token JWT. |
| 4 | `POST` | `/api/contacts` | Publik | 20 req / 60 menit | Body JSON: `senderName` (2-120), `senderContact` (5-120), `topic` (opsional, default `'Lainnya'`), `message` (10-2000). |
| 5 | `GET` | `/api/admin/contacts` | Admin JWT | - | Query: `status` (`belum_dibaca` \| `sudah_dibaca` \| `ditindaklanjuti`), `search`, `page` (default 1), `limit` (1-100, default 10). |
| 6 | `PATCH` | `/api/admin/contacts/:id` | Admin JWT | - | Params: `id` (integer > 0). Body JSON: `status` (`belum_dibaca` \| `sudah_dibaca` \| `ditindaklanjuti`). |
| 7 | `DELETE` | `/api/admin/contacts/:id` | Admin JWT | - | Params: `id` (integer > 0). Menghapus pesan kontak. |
| 8 | `GET` | `/api/news` | Publik | - | Query: `category` (`Semua` \| `Kegiatan` \| `Pengumuman` \| `Parenting` \| `Prestasi`), `search`, `page` (default 1), `limit` (1-50, default 4), `includeFeatured` (`true` \| `false`). |
| 9 | `GET` | `/api/news/:slug` | Publik | - | Params: `slug` (huruf kecil, angka, tanda hubung). Hanya mengembalikan artikel `is_published = true`. |
| 10 | `GET` | `/api/admin/news` | Admin JWT | - | Query: `category`, `status` (`published` \| `draft`), `search`, `page` (default 1), `limit` (1-100, default 10). |
| 11 | `POST` | `/api/admin/news` | Admin JWT | - | Body JSON: `title`, `slug` (opsional), `category`, `chipClass`, `excerpt`, `paragraphs` (array 1-30 teks), `imageUrl`, `imageAlt`, `placeholderLabel`, `isFeatured`, `isPublished`, `publishedDate` (`YYYY-MM-DD`), `authorName`. |
| 12 | `PUT` | `/api/admin/news/:id` | Admin JWT | - | Params: `id` (integer > 0). Body JSON: minimal satu field artikel yang ingin diperbarui. |
| 13 | `DELETE` | `/api/admin/news/:id` | Admin JWT | - | Params: `id` (integer > 0). Menghapus artikel berita. |
| 14 | `POST` | `/api/ppdb/uploads` | Publik | 30 req / 60 menit | `multipart/form-data`: `docType` (`akta` \| `kk` \| `foto`), `file` (PDF/JPG/PNG, maks 2 MB, verifikasi *magic bytes*). Mengembalikan `{ id, uploadToken, docType, originalName, mimeType, sizeBytes }`. |
| 15 | `POST` | `/api/ppdb/registrations` | Publik | 20 req / 60 menit | Body JSON lengkap: `academicYear`, `kelompokBelajar` (`kelompok-a` \| `kelompok-b`), `programKelas`, `ukuranHijau`/`ukuranBatik`/`ukuranOlga` (`S`\|`M`\|`L`\|`XL`\|`XXL`), `penghasilanSebulan`, `emailOrtu`, `rencanaBayar`, `saluranBayar`, `penandatanganPernyataan` (`Ayah`\|`Ibu`\|`Wali Lainnya`), `persetujuan` (`true`), `anak`, `ayah`, `ibu`, `wali` (wajib jika penanda tangan `Wali Lainnya`), `keluargaKesehatan`, `riwayatPenyakit` (maks 5), `documents` (`akta` & `kk` wajib `{ id, uploadToken }`, `foto` opsional). |
| 16 | `GET` | `/api/admin/ppdb` | Admin JWT | - | Query: `page` (default 1), `limit` (1-100, default 10), `search`, `status` (`baru` \| `verifikasi` \| `diterima` \| `ditolak`), `kelompok` (`kelompok-a` \| `kelompok-b`), `program`, `sortBy` (`created_at` \| `nama_anak` \| `reg_code` \| `status`), `sortOrder` (`asc` \| `desc`). |
| 17 | `GET` | `/api/admin/ppdb/export` | Admin JWT | Output `text/csv` | Query: `search`, `status`, `kelompok`, `program`. Mengunduh file CSV `rekap-ppdb-2026-2027.csv`. |
| 18 | `GET` | `/api/admin/ppdb/documents/:docId` | Admin JWT | Output biner | Params: `docId` (UUID). Query: `download=0` untuk tampilan `inline`, default `attachment`. |
| 19 | `GET` | `/api/admin/ppdb/:id` | Admin JWT | - | Params: `id` (UUID). Detail lengkap pendaftaran beserta data anak, orang tua/wali, kesehatan, riwayat penyakit, dan metadata berkas. |
| 20 | `PATCH` | `/api/admin/ppdb/:id` | Admin JWT | - | Params: `id` (UUID). Body JSON: `status` (`baru` \| `verifikasi` \| `diterima` \| `ditolak`), `adminNotes` (opsional/nullable, maks 2000 kar.). |
| 21 | `DELETE` | `/api/admin/ppdb/:id` | Admin JWT | - | Params: `id` (UUID). Menghapus pendaftaran PPDB beserta data relasi dan berkas (`ON DELETE CASCADE`). |

### Format Respons JSON Standar

**Respons Sukses (`success: true`):**

```json
{
  "success": true,
  "message": "Daftar artikel berita berhasil dimuat.",
  "data": [
    {
      "id": 1,
      "slug": "peringatan-hari-guru-nasional-2026",
      "title": "Peringatan Hari Guru Nasional 2026",
      "category": "Kegiatan"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 4,
    "total": 9,
    "totalPages": 3
  }
}
```

**Respons Error (`success: false`):**

```json
{
  "success": false,
  "message": "Data yang dikirim tidak valid.",
  "errors": [
    {
      "field": "senderName",
      "message": "Nama lengkap minimal 2 karakter."
    }
  ]
}
```

---

## 11. Cara Menjalankan Testing

Suite pengujian menggunakan **Vitest + Supertest** yang terhubung langsung ke database PostgreSQL uji nyata (`DATABASE_URL_TEST` di `.env`), tanpa mocking database.

Pastikan PostgreSQL berjalan dan database uji sudah disiapkan (`npm run db:setup`), lalu jalankan:

```bash
npm test
```

Konfigurasi di [`vitest.config.js`](vitest.config.js) menjalankan seluruh file secara sekuensial (`pool: 'forks'`, `fileParallelism: false`) agar tidak terjadi benturan antar-transaksi database uji.

### Daftar 6 Suite Pengujian (`backend/tests/`)

1. `database.test.js`: Validasi helper `env.js`, konfigurasi `DB_SSL`, utilitas sanitasi CSV, koneksi `pg`, migrasi `runMigrations`, rollback transaksi `withTransaction`, dan idempotensi seed.
2. `health-security.test.js`: Endpoint `/api/health`, header keamanan Helmet, validasi CORS, pembatasan payload JSON, rate limiter (429), proteksi static serving `server.js`, dan ekspor serverless `api/index.js`.
3. `auth.test.js`: Login via username/email, validasi input, penolakan kredensial salah (`401`), verifikasi token JWT pada `/api/auth/me`, dan penolakan akses tanpa token atau non-admin (`401`/`403`).
4. `contact.test.js`: Pengiriman pesan kontak publik (`201`), validasi panjang teks, daftar/filter/paginasi admin, perubahan status, dan penghapusan pesan.
5. `news.test.js`: Listing publik (`published` saja), filter kategori/pencarian, pengambilan artikel via `slug`, penyembunyian draft dari publik (`404`), serta operasi CRUD berita oleh admin.
6. `ppdb.test.js`: Unggah berkas PPDB (PDF/JPG/PNG, validasi ukuran 2 MB dan *magic bytes*, penolakan ekstensi palsu), pendaftaran PPDB transaksional lintas 5 tabel dengan verifikasi `uploadToken`, deteksi duplikasi NIK/berkas, daftar/detail/update status/hapus admin, ekspor CSV, dan pengunduhan biner berkas.

---

## 12. Persiapan Deployment Vercel

Repositori telah disiapkan untuk deployment ke **Vercel** melalui:
- [`scripts/build-static.js`](scripts/build-static.js) & `npm run build`: Menyalin hanya 10 halaman `.html` allowlist (`index.html`, `profil.html`, `akademik.html`, `ppdb.html`, `galeri.html`, `berita.html`, `detail-berita.html`, `faq.html`, `design-system.html`, `admin.html`) dan direktori `assets/` ke direktori output `dist/`. File dan folder internal seperti `backend/`, `docs/`, `server.js`, dan `package.json` tidak disalin ke `dist/` sehingga tidak terekspos oleh Vercel CDN.
- [`vercel.json`](vercel.json): Mengatur `"buildCommand": "npm run build"`, `"outputDirectory": "dist"`, memetakan rute `/admin` dan `/admin/` ke `/admin.html`, seluruh rute `/api/(.*)` ke serverless handler `/api/index.js`, serta fallback non-file `/(.*)` ke `/api/index.js` untuk mengembalikan status `404` yang akurat. Header keamanan HTTP (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy`) diterapkan pada `/(.*)` dan `X-Robots-Tag: noindex, nofollow` pada `/admin`, `/admin/`, serta `/admin.html`.
- [`.vercelignore`](.vercelignore): Mengecualikan `.env`, `.env.*`, `.superpowers/`, `.playwright-cli/`, `docs/`, `backend/tests/`, `coverage/`, `*.log`, dan `dist/` dari unggahan build Vercel sambil tetap menyertakan `backend/src/`, `backend/migrations/`, `package.json`, `api/`, `scripts/`, halaman `.html` root, dan `assets/` untuk kebutuhan build dan fungsi serverless.
- [`api/index.js`](api/index.js): Mengekspor aplikasi Express (`module.exports = app`) secara langsung tanpa `app.listen()`.

> **Status Deployment Production:** Aplikasi telah dideploy live ke Vercel production (`https://aba-pacitan.vercel.app`) terhubung ke database **Supabase PostgreSQL** (`sin1`, driver murni `pg` tanpa SDK vendor). Kredensial login admin production awal disimpan secara lokal di `.env.production.local` (diabaikan oleh `.gitignore` dan `.vercelignore`).

### Environment Variables di Vercel Dashboard

Atur variabel berikut pada menu **Project Settings > Environment Variables** di Vercel:

- `NODE_ENV=production`
- `DATABASE_URL` (connection string PostgreSQL produksi yang dapat diakses publik lewat SSL, misalnya Pooler Supabase/Neon)
- `DB_SSL=true`
- `DB_POOL_MAX=5`
- `JWT_SECRET` (string acak minimal 32 karakter)
- `JWT_EXPIRES_IN=8h`
- `CORS_ORIGINS` (misalnya `https://domain-vercel-anda.vercel.app`)

*(Jika Anda menjalankan `npm run db:seed` dari mesin lokal ke database produksi, isi sementara variabel `ADMIN_INITIAL_*` di `.env` lokal atau environment target; tidak perlu menyimpan `ADMIN_INITIAL_PASSWORD` di runtime Vercel setelah seeding selesai.)*

### Antisipasi Keterbatasan Vercel Hobby

1. **Batas Ukuran Payload Request/Response (~4.5 MB):**
   - Formulir PPDB tidak mengirim 3 berkas sekaligus dalam satu request. Frontend (`assets/js/forms.js` & `assets/js/api.js`) mengunggah berkas secara **sekuensial satu per satu** ke `POST /api/ppdb/uploads` dengan batas **2 MB per berkas** (`MAX_PPDB_FILE_BYTES`), baru kemudian mengirim payload JSON registrasi ke `POST /api/ppdb/registrations`.
2. **Filesystem Read-Only pada Serverless Function:**
   - Fungsi serverless Vercel tidak memiliki penyimpanan disk persisten. Karena itu, unggahan berkas diproses di memori (`multer.memoryStorage()`) dan disimpan langsung ke kolom `BYTEA` pada tabel `ppdb_documents` di PostgreSQL.
3. **Eksekusi Stateless & Connection Pool:**
   - Instance fungsi serverless dapat dipakai ulang (*warm start*) maupun dihentikan sewaktu-waktu. `backend/src/config/database.js` menyimpan pool pada `globalThis.__ABA_PG_POOL__` dengan `DB_POOL_MAX=5` serta `idleTimeoutMillis: 10000` agar efisien dan tidak kehabisan slot koneksi database.

---

## 13. Panduan Konfigurasi Database Production & Migrasi ke Supabase PostgreSQL

Backend ini menggunakan **PostgreSQL murni (`pg`)** tanpa SDK Supabase (`@supabase/supabase-js`) maupun `@vercel/postgres`, dan seluruh skema pada `001_initial_schema.sql` hanya memakai fitur standar PostgreSQL `>=13` (`gen_random_uuid()`, `BIGINT GENERATED ALWAYS AS IDENTITY`, `TEXT[]`, `BYTEA`).

Dengan demikian, migrasi dari PostgreSQL lokal ke **Supabase PostgreSQL** (atau layanan PostgreSQL managed lainnya) dapat dilakukan **tanpa mengubah satu baris pun kode backend**:

1. **Siapkan Proyek Supabase:** Buat proyek baru di dashboard Supabase, lalu masuk ke **Connect / Database Settings**.
2. **Salin Connection String PostgreSQL:**
   - Untuk deployment **Vercel Serverless**, gunakan URL **Transaction Pooler** atau **Session Pooler** (IPv4-compatible) dari Supabase agar kompatibel dengan runtime serverless.
   - Untuk menjalankan migrasi (`db:migrate`) dari lokal, gunakan URL **Session Pooler** atau **Direct Connection** (jika jaringan Anda mendukung IPv6).
3. **Perbarui Konfigurasi Environment:**
   - Ubah `DATABASE_URL` dengan connection string Supabase tersebut.
   - Atur `DB_SSL=true` (atau pastikan `?sslmode=require` tercantum pada URL).
4. **Jalankan Migrasi dan Seed ke Database Production:**
   Dari direktori root proyek (pastikan `.env` mengarah sementara ke `DATABASE_URL` production dan `ADMIN_INITIAL_*` sudah diisi kredensial production yang kuat):

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

5. **Setel Environment Variables di Vercel:** Masukkan `DATABASE_URL`, `DB_SSL=true`, dan variabel produksi lainnya di Vercel Dashboard, lalu deploy aplikasi.

---

## Referensi Tambahan: Daftar Placeholder Konten Sekolah

Sebelum website dipublikasikan resmi untuk wali murid, pastikan seluruh konten placeholder berikut diganti dengan data resmi **Bustanul Athfal 'Aisyiyah Pacitan**:

- [x] **Logo Resmi:** Menggunakan `assets/images/logo/logo-aisyiyah.png` dan `assets/favicon/favicon.png`.
- [ ] **Kepala Sekolah:** Ganti foto placeholder dan teks `[Nama Kepala Sekolah]` di `index.html`.
- [ ] **Identitas & Kontak:** Ganti `[Alamat lengkap sekolah]`, `[Email Resmi Sekolah]`, `[Nomor WhatsApp Sekolah]`, dan `[Senin-Jumat, jam operasional]` di `index.html`.
- [ ] **Nomor WhatsApp Aktif:** Ubah `whatsappNumber` pada objek `SCHOOL_CONFIG` di `assets/js/main.js` (format `628...`).
- [ ] **Data Resmi Sekolah:** Siapkan NPSN, status akreditasi, tahun berdiri, dan data guru resmi.
- [ ] **Tautan Media Sosial:** Ganti tautan placeholder Instagram, Facebook, dan YouTube di footer `index.html`.
- [ ] **Foto Dokumentasi Asli:** Ganti foto placeholder AI pada `assets/images/` dengan dokumentasi kegiatan asli sekolah.
- [ ] **Testimoni & Berita:** Kelola berita resmi melalui panel admin `/admin` (atau `/admin.html`) dan ganti konten testimoni placeholder di `index.html`.
- [ ] **Jadwal, Biaya & Rekening PPDB:** Perbarui jadwal gelombang, rincian biaya (`[Rp ...]`), serta `[Nama Bank Resmi]` dan nomor rekening di `ppdb.html`.
