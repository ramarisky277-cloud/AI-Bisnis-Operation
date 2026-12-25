# DEPLOYMENT.md

**Project:** AIBO (Artificial Intelligence Bisnis Operasional)  
**Document Type:** Deployment Guide  
**Version:** Baseline v1.0  
**Status:** Baseline pra-implementasi *(item `OPEN` wajib sebelum coding & pra-produksi tercatat di `drafts/DECISION_LOG_DRAFT.md`)*

---

## 1. Purpose

Dokumen ini menjelaskan standar dan prosedur deployment AIBO dari lingkungan pengembangan lokal ke lingkungan production.

Tujuannya adalah memastikan aplikasi dapat dijalankan secara stabil, aman, dan konsisten ketika digunakan oleh supermarket yang sebenarnya.

Dokumen ini menjadi pedoman bagi developer maupun AI coding agent dalam menyiapkan, melakukan deployment, memelihara, dan memperbarui aplikasi AIBO.

## 2. Deployment Architecture

AIBO menggunakan arsitektur berbasis layanan cloud.

Komponen utama:

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | Next.js, TypeScript | User interface (Tenant App & Admin Interface terpisah) |
| Backend | Next.js Server-side | Business logic dan API |
| Database | Supabase PostgreSQL | Penyimpanan data (pemisahan logis tenant vs schema `platform`) |
| Authentication | Supabase Auth (tenant) + Autentikasi terpisah (System Administrator) | Identitas dan sesi terpisah (`LCK-14`) |
| File Storage | **Supabase Storage** (4 private buckets, 0 public bucket) | `onboarding-documents`, `return-evidence`, `data-imports`, `report-exports` (`LCK-39`) |
| AI Provider | Gemini API | Analisis dan rekomendasi |
| Messaging | WhatsApp Business Cloud API (Meta, per tenant) | Komunikasi supplier (`LCK-15`) |
| Hosting | Vercel atau provider kompatibel | Menjalankan aplikasi |

> **Catatan Pemisahan Platform Administration:** Pemisahan System Administrator dari aplikasi tenant merupakan batas identitas, autentikasi, akses, dan skema data (`platform` vs `public`), bukan kewajiban menggunakan database atau project Supabase fisik terpisah (`AIBO_ARCHITECTURE_Draft_v1.0.md` §4.4/§9, `TECH_SPEC.md` §15 #3).

### 2.1 Deployment Principles

- Aplikasi harus dapat dijalankan tanpa bergantung pada komputer developer.
- Database dan aplikasi harus dapat diakses melalui koneksi internet yang aman.
- Credential dan API key tidak boleh disimpan di frontend.
- Setiap tenant harus tetap terisolasi.
- Deployment tidak boleh menghilangkan data production.
- Perubahan database harus menggunakan migration yang terkontrol.
- Sistem harus memiliki prosedur rollback.

### 2.2 Hosting Strategy

Hosting aplikasi Next.js dapat menggunakan Vercel atau platform lain yang mendukung Next.js.

Supabase digunakan untuk database PostgreSQL dan authentication.

Penggunaan VPS tidak diwajibkan. VPS hanya diperlukan apabila kebutuhan operasional tertentu tidak dapat dipenuhi oleh layanan hosting yang dipilih.

## 3. Deployment Environments

AIBO harus memiliki pemisahan lingkungan berikut.

### 3.1 Development

Digunakan developer untuk membangun dan menguji fitur.

Karakteristik:
- Berjalan pada komputer lokal.
- Menggunakan environment variables development.
- Dapat menggunakan database development terpisah.
- Tidak boleh menggunakan data sensitif production tanpa izin.

### 3.2 Staging

Digunakan untuk menguji aplikasi sebelum dirilis ke production.

Karakteristik:
- Menggunakan konfigurasi yang menyerupai production.
- Menggunakan database staging terpisah.
- Digunakan untuk integration testing dan smoke testing.
- Tidak boleh memengaruhi data production.

### 3.3 Production

Digunakan oleh pengguna sebenarnya.

Karakteristik:
- Menggunakan database production.
- Menggunakan API key production.
- Mengaktifkan HTTPS.
- Mengaktifkan monitoring dan logging.
- Membatasi akses administratif.
- Menggunakan backup database secara terjadwal.

## 4. Prerequisites

Sebelum deployment, pastikan tersedia:

- Repository Git project AIBO.
- **Node.js `24.24.0`** (LTS Krypton, exact pin via `.nvmrc` & `.node-version`; `engines.node: ">=24.24.0 <25.0.0"` per `LCK-38`).
- **`npm@11.21.3`** (`packageManager: "npm@11.21.3"`, `package-lock.json` tunggal, `.npmrc` `save-exact=true` & `engine-strict=true`, CI wajib `npm ci` per `LCK-38`).
- Akun hosting untuk aplikasi Next.js (`16.5.3`).
- Project Supabase (`PostgreSQL` + `Supabase Auth` + `Supabase Storage` dengan **4 private buckets**: `onboarding-documents`, `return-evidence`, `data-imports`, `report-exports`; **0 public bucket** per `LCK-39`).
- Akun Upstash Redis HTTP/REST (`LCK-36`, `LCK-39`; evaluasi biaya wajib sebelum production).
- Gemini API key (`GEMINI_DEFAULT_MODEL=gemini-3.8-flash`, `GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite` per `LCK-38`).
- WhatsApp Business Cloud API credentials apabila integrasi WhatsApp diaktifkan.
- Domain apabila aplikasi akan menggunakan domain khusus.

Versi dependency harus mengikuti exact pins di `package.json` (tanpa `^`/`~`, termasuk addendum exact pin **`tus-js-client@4.3.1`** untuk upload `> 6 MB` per `LCK-39`) dan `package-lock.json` project (seluruh dependency & perilaku runtime Supabase Storage/Upstash Redis berstatus `BELUM DIUJI LIVE` sampai lulus acceptance gate scaffolding `LCK-38`/`LCK-39`).

## 5. Environment Variables

Aplikasi menggunakan environment variables untuk menyimpan konfigurasi dan credential.

Buat file `.env.example` sebagai template tanpa credential asli.

Contoh:

```env
# Application
NODE_ENV=development
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Database Transactional Pooler (Role aibo_app NOBYPASSRLS, Supavisor port 6543, TLS — LCK-35)
DATABASE_URL=

# Gemini (Exact stable model IDs per LCK-38; larangan alias -latest/-preview/-exp)
GEMINI_API_KEY=
GEMINI_DEFAULT_MODEL=gemini-3.8-flash
GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite

# WhatsApp Business Cloud API (Platform-level Meta App secrets; kredensial akun per tenant disimpan terenkripsi server-side per LCK-15)
WHATSAPP_WEBHOOK_VERIFY_TOKEN=
WHATSAPP_APP_SECRET=

# Optional dev/test single-tenant fallback (JANGAN gunakan untuk multi-tenant production)
# WHATSAPP_ACCESS_TOKEN=
# WHATSAPP_PHONE_NUMBER_ID=
# WHATSAPP_BUSINESS_ACCOUNT_ID=

# Server-side encryption key untuk token integrasi per tenant (atau gunakan Vault/KMS)
INTEGRATION_ENCRYPTION_KEY=

# Distributed Rate Limiting, Signed Cursor, CORS, & Trusted Proxy (API-03 / LCK-36)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
CURSOR_SIGNING_SECRET=
ALLOWED_CORS_ORIGINS=
# Header trusted proxy / TRUSTED_PROXY_COUNT ditetapkan final melalui INF-03 sebelum staging

# Background Jobs
CRON_SECRET=
```

### 5.1 Security Rules

- Jangan pernah mengunggah `.env` ke repository Git.
- Masukkan `.env` ke `.gitignore`.
- Seluruh secret (`DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `INTEGRATION_ENCRYPTION_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `CURSOR_SIGNING_SECRET`, dan `CRON_SECRET`) **hanya boleh disimpan di environment server-side**.
- Evaluasi biaya dan paket **Upstash Redis HTTP/REST** wajib diselesaikan sebelum production (`LCK-36`).
- Kebijakan TTL cursor dan rotasi `CURSOR_SIGNING_SECRET` mengikuti keputusan secret management pada `INF-05`.
- Karena setiap tenant menggunakan akun WhatsApp Business miliknya sendiri (`LCK-15`), `access_token`, `phone_number_id`, dan `business_account_id` milik tenant disimpan terenkripsi per tenant di server-side (`tenant_integration_secrets` / KMS), bukan satu variabel global production.
- Jangan menggunakan prefix `NEXT_PUBLIC_` untuk credential rahasia.
- Gunakan secret management dari hosting provider untuk production.

Environment variables harus divalidasi ketika aplikasi dijalankan. Aplikasi harus gagal secara jelas apabila konfigurasi wajib tidak tersedia.

## 6. Local Deployment

### 6.1 Clone Repository

```bash
git clone <repository-url>
cd AIBO
```

### 6.2 Install Dependencies

```bash
npm install
```

Untuk lingkungan CI atau deployment, gunakan:

```bash
npm ci
```

### 6.3 Configure Environment

Buat file `.env.local` berdasarkan `.env.example`.

Isi konfigurasi development yang diperlukan.

Jangan menggunakan credential production untuk pengembangan lokal.

### 6.4 Run Development Server

```bash
npm run dev
```

Aplikasi secara default dapat diakses melalui:

```text
http://localhost:3000
```

### 6.5 Validate Application

Sebelum melakukan deployment, jalankan:

```bash
npm run lint
npm run build
```

Jika project menyediakan automated tests, jalankan juga:

```bash
npm run test
```

Perintah harus disesuaikan dengan scripts yang tersedia di `package.json`.

Deployment tidak boleh dilakukan apabila terdapat error build atau masalah keamanan yang belum diselesaikan.

## 7. Supabase Deployment

### 7.1 Create Supabase Project

Buat project Supabase untuk environment yang diperlukan.

Minimal pisahkan:
- Development
- Staging
- Production

Setiap environment harus menggunakan konfigurasi database dan credential yang sesuai.

### 7.2 Database Migration

Seluruh perubahan struktur database harus dikelola menggunakan Supabase migrations.

Jangan mengandalkan perubahan manual pada database production.

Contoh workflow:

```bash
supabase login
supabase link --project-ref <project-ref>
supabase db push
```

Pastikan migration telah ditinjau dan diuji pada environment staging sebelum diterapkan ke production.

### 7.3 Row Level Security

Row Level Security (RLS) wajib diaktifkan pada seluruh tabel yang menyimpan data tenant.

Ketentuan:

- Setiap query harus menjaga isolasi tenant dan menggunakan composite foreign key `(tenant_id, <entity>_id)` pada relasi tenant-scoped.
- User hanya boleh mengakses data sesuai tenant (`1 akun = 1 tenant`) dan role.
- Jangan mempercayai `tenant_id` dari request client tanpa validasi server.
- Schema `platform` dan tabel rahasia server (`tenant_integration_secrets`, `webhook_events`, `idempotency_keys`, `background_jobs`, `tenant_applications`) tidak boleh dapat diakses role `authenticated` tenant.
- Policy harus diuji menggunakan minimal dua tenant berbeda dan berbagai role.
- Service role hanya boleh digunakan untuk operasi server yang memang membutuhkannya dengan validasi konteks tenant eksplisit.

### 7.4 Database Backup

Database production harus memiliki backup terjadwal.

Ketentuan:
- Tentukan jadwal backup.
- Simpan backup pada lokasi yang aman.
- Batasi akses terhadap file backup.
- Uji proses restore secara berkala.
- Tentukan target Recovery Point Objective (RPO) dan Recovery Time Objective (RTO).

Backup tidak dianggap berhasil sebelum proses restore pernah diuji.

## 8. Next.js Application Deployment

### 8.1 Connect Repository

Hubungkan repository AIBO ke hosting provider yang mendukung Next.js.

Konfigurasi dasar:

| Setting | Value |
|---|---|
| Framework | Next.js |
| Build Command | `npm run build` |
| Install Command | `npm ci` |
| Development Command | `npm run dev` |
| Root Directory | Project root |

Sesuaikan konfigurasi berdasarkan struktur repository sebenarnya.

### 8.2 Configure Environment Variables

Tambahkan seluruh environment variables production melalui dashboard hosting provider.

Pastikan:
- URL Supabase benar.
- API key sesuai environment.
- Secret tidak terekspos ke browser.
- URL aplikasi menggunakan domain production.

### 8.3 Deploy

Lakukan deployment melalui integrasi Git atau mekanisme deployment resmi provider.

Setelah deployment:
- Periksa build logs.
- Pastikan aplikasi berhasil dijalankan.
- Periksa koneksi database.
- Periksa authentication.
- Periksa API endpoints.
- Jalankan smoke test.

## 9. Domain and HTTPS

Aplikasi production harus menggunakan HTTPS.

Ketentuan:
- Gunakan domain resmi project.
- Konfigurasikan DNS sesuai instruksi hosting provider.
- Pastikan SSL/TLS aktif.
- Redirect HTTP ke HTTPS.
- Perbarui URL callback dan redirect authentication.
- Perbarui URL webhook WhatsApp jika diperlukan.

Jangan menggunakan URL localhost untuk callback production.

## 10. Authentication Configuration (Tenant & System Administrator)

Konfigurasikan Supabase Auth untuk pengguna tenant (`Owner`, `Manager`, `Cashier`) serta konfigurasi autentikasi terpisah untuk `System Administrator` (`LCK-14`).

Pastikan:
- Site URL menggunakan URL production.
- Redirect URLs mencakup URL yang memang diperlukan.
- Callback authentication berjalan dengan benar.
- Kebijakan password menetapkan panjang minimum **12 karakter** (`LCK-21`).
- **MFA wajib** aktif untuk `Owner` dan `System Administrator`, serta tersedia secara opsional untuk `Manager` dan `Cashier` (`LCK-21`).
- Session dan cookie menggunakan **Pola A — Server-Managed Authentication (`@supabase/ssr@0.12.7` `createServerClient`, `LCK-36`, `LCK-38`)**: login, logout, MFA verification, dan session refresh dikelola server-side melalui Next.js Route Handlers / Server Actions + **`proxy.ts`** (Next.js 16 — menggantikan `middleware.ts`, tanpa `runtime` config, dan bukan satu-satunya lapisan auth/RBAC/tenant isolation) dengan atribut cookie **`HttpOnly: true`**, **`Secure: true`** (staging/production), **`SameSite: 'Lax'`**, **`Path: '/'`** (tanpa `createBrowserClient` untuk cookie auth), mendukung masa berlaku dan pencabutan sesi (*revocation*).
- **Trusted Proxy, CORS, & Security Headers (`LCK-36`):**
  - Header trusted proxy konkret (mis. `x-vercel-forwarded-for`, `CF-Connecting-IP`, atau `TRUSTED_PROXY_COUNT`) ditentukan melalui **`INF-03`** sebelum deployment staging; aplikasi dilarang mempercayai `X-Forwarded-For` mentah dari client.
  - Terapkan **HSTS secara bertahap** dari staging (`max-age=86400; includeSubDomains`) menuju production (`max-age=31536000; includeSubDomains`, HTTPS saja), bersama CSP per-request nonce (`img-src`/`media-src`/`connect-src` host eksak `https://<project-ref>.supabase.co` & `https://<project-ref>.storage.supabase.co` per `LCK-39`, tanpa wildcard `*.supabase.co`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy: camera=(self), ...`, `X-Frame-Options: DENY`, dan `Cache-Control: no-store, private` pada API sensitif.
  - Konfigurasikan CORS default same-origin (`ALLOWED_CORS_ORIGINS` exact-match saja, tanpa wildcard `*`).
- Akses berdasarkan role, tenant context, dan batas delegasi tetap divalidasi di server.

Authentication tidak menggantikan authorization. Setiap operasi tetap harus memeriksa role dan tenant pengguna.

## 11. Gemini API Deployment (`AIB-01` / `LCK-37` & `INF-01` / `LCK-38`)

Gemini API digunakan untuk analisis dan rekomendasi AI melalui adapter server-side (`@google/genai@3.12.0`, **`GEMINI_DEFAULT_MODEL=gemini-3.8-flash`** + **`GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite`** per `LCK-38`).

Ketentuan:
- API key (`GEMINI_API_KEY`) dan konfigurasi model hanya berada di server-side; exact stable model ID **`gemini-3.8-flash`** dan **`gemini-3.5-flash-lite`** wajib lolos live contract smoke test saat scaffolding (`LCK-38`), dan **dilarang menggunakan alias `-latest`, `-preview`, atau `-exp` di staging/production**.
- Adapter memisahkan konfigurasi berdasarkan *capability profile* tiap model: **hilangkan `temperature`, `top_p`, dan `top_k`** untuk kedua model Gemini 3.x, dan gunakan `ThinkingConfig` (`thinkingLevel` `low`/`medium`/`high` pada `3.8-flash`; `minimal`/`low`/`medium`/`high` pada `3.5-flash-lite`).
- Request AI harus melalui backend (di luar transaksi DB per `LCK-35`), dengan **larangan automatic Function Calling / Tool Execution** ke DB, POS, PO, atau WhatsApp pada MVP.
- Terapkan budget token eksak (**`8.000/1.500`** Chat, **`12.000/2.048`** Morning Brief, **`16.000/4.096`** Analysis), deadline total (**Chat `25 dtk`** — batas timeout hosting diverifikasi via `INF-03`; **Morning Brief `75 dtk`** & **Analysis `110 dtk`** — dijalankan melalui queue/worker via `INF-04`), Unified Total Call Budget (`2`/`3`/`3` termasuk maks `1` corrective Zod retry), **`httpOptions.retryOptions.attempts = 1`**, **`automaticContinuation: false`**, `AbortSignal` (tidak menjamin provider menghentikan inferensi/biaya), serta kepatuhan penuh header `Retry-After` pada HTTP `429`.
- Input AI harus divalidasi dan disanitasi; jangan mengirim seluruh riwayat transaksi mentah (default rolling 30 hari; data lama tetap disimpan untuk laporan).
- Perhitungan metrik numerik dilakukan oleh backend; Gemini bertugas menginterpretasikan ringkasan dan memberikan rekomendasi sesuai 5 `recommendation_type` & 5 `suggestedActionDraft` allowlist.
- Output AI wajib divalidasi dengan **Zod `.strict()` (root & seluruh nested object)** dengan subset JSON Schema Gemini yang didukung; output gagal validasi dilarang disimpan ke `ai_recommendations`.

AI tidak boleh mengeksekusi tindakan operasional yang berdampak tanpa persetujuan eksplisit dari role yang berwenang.

Jika Gemini API mengalami gangguan, aplikasi harus mengalami *graceful degradation* (memberikan pesan kegagalan yang jelas tanpa merusak POS, Inventory, PO, atau KPI deterministik). Evaluasi biaya model Gemini dilakukan sebelum production (`AIB-04`).

## 12. WhatsApp Business Cloud API Deployment

WhatsApp Business Cloud API (Meta) digunakan untuk komunikasi dengan supplier. Setiap tenant menggunakan akun WhatsApp Business miliknya sendiri dengan konfigurasi dan kredensial terisolasi per tenant (`LCK-15`).

### 12.1 Webhook Configuration

Konfigurasikan webhook menggunakan endpoint HTTPS production `/api/v1/webhooks/whatsapp`.

Webhook harus mendukung:
- Verification request (`GET /api/v1/webhooks/whatsapp` dengan validasi constant-time terhadap `WHATSAPP_WEBHOOK_VERIFY_TOKEN`).
- Incoming message events (`POST /api/v1/webhooks/whatsapp`).
- Delivery status events jika diperlukan.

### 12.2 Webhook Security

- Verifikasi signature webhook (`X-Hub-Signature-256`, HMAC-SHA256) atas raw body menggunakan `WHATSAPP_APP_SECRET` sesuai mekanisme resmi Meta.
- Jangan mempercayai payload yang belum diverifikasi.
- Validasi struktur payload dan petakan `phone_number_id`/`external_account_id` ke `tenant_integrations` untuk menentukan tenant target.
- Terapkan idempotency dan deduplikasi melalui `webhook_events` (`UNIQUE (provider, external_event_id)`) untuk mencegah pemrosesan event duplikat.
- Simpan log pemrosesan webhook tanpa membocorkan token/PII berlebihan.
- Tangani retry dengan aman.

### 12.3 Supplier Communication

Purchase Order dibuat oleh manusia dan wajib disetujui sesuai kewenangan (Owner penuh; Manager sesuai batas delegasi; perubahan PO disetujui wajib persetujuan ulang per `LCK-20`) sebelum pesan dikirim melalui akun WhatsApp tenant terkait.

Pengiriman pesan tidak boleh dianggap sebagai konfirmasi supplier (`LCK-06`, `LCK-20`), dan tidak boleh mengabaikan aturan approval maupun role authorization.

## 13. Background Jobs

AIBO membutuhkan background processing untuk tugas yang tidak harus dijalankan secara langsung dalam request pengguna.

Contoh:
- Morning Brief.
- Monitoring missions.
- Scheduled notifications.
- WhatsApp webhook processing.
- Retry proses yang gagal.
- Scheduled data processing.

Ketentuan:
- Background job harus memiliki logging.
- Job harus menangani kegagalan.
- Job yang dapat dijalankan ulang harus idempotent.
- Job tidak boleh memproses data tenant lain.
- Scheduled task harus memiliki mekanisme autentikasi.
- Jangan mengasumsikan serverless hosting menjalankan proses background secara terus-menerus.

Pilih scheduler dan queue provider yang kompatibel dengan hosting setelah kebutuhan operasional ditetapkan.

## 14. Monitoring and Logging

Production harus memiliki monitoring untuk mendeteksi gangguan.

Minimal pantau:
- Application errors.
- API response errors.
- Database connection failures.
- Authentication failures.
- Gemini API failures.
- WhatsApp webhook failures.
- Background job failures.
- Distributed rate limiter (`Upstash Redis`) failures, mode degraded (`RATE_LIMITER_DEGRADED` pada `RL-05` POS), lonjakan `RATE_LIMIT_ABUSE_DURING_DEGRADED`, dan pemulihan (`RATE_LIMITER_RECOVERED`) (`LCK-36`).
- Deployment failures.

Log tidak boleh menyimpan:
- Password.
- API key.
- Access token.
- Service role key.
- Data pribadi atau transaksi sensitif secara berlebihan.

Gunakan error tracking dan monitoring yang sesuai dengan provider deployment.

## 15. Smoke Testing

Setelah deployment, lakukan pemeriksaan berikut:

### 15.1 Application
- [ ] Homepage dapat dibuka.
- [ ] Login dapat digunakan.
- [ ] Logout dapat digunakan.
- [ ] Dashboard berhasil dimuat.
- [ ] Tidak ada error build atau runtime kritis.

### 15.2 Tenant and Authorization
- [ ] Data tenant terisolasi (pengujian lintas 2 tenant berhasil menolak akses tidak sah).
- [ ] MFA wajib untuk Owner dan System Administrator; password min. 12 karakter diterapkan.
- [ ] Role Owner berfungsi.
- [ ] Role Manager berfungsi (termasuk batas delegasi PO, persetujuan void/retur, serta mengundang/mengubah/menonaktifkan/mengaktifkan kembali akun Cashier dengan audit log; ditolak jika mencoba menyentuh Owner/Manager lain atau menaikkan hak akses sendiri per `LCK-26`).
- [ ] Role Cashier berfungsi, hanya melihat transaksi miliknya sendiri (`sales.cashier_id`), tidak melihat harga beli supplier (dan browser tidak memiliki akses Supabase Data API langsung ke tabel biaya sensitif per `MED-02`), serta ditolak untuk penerimaan barang (`goods_receipts`), stock adjustment, void transaksi terbayar, approval retur, dan approval PO (`LCK-26`, `HIGH-01`).
- [ ] Owner dapat menjadi fallback approver retur (tercatat di `audit_logs`), namun ditolak bila mencoba void transaksi terbayar tanpa Manager (`LCK-23`).
- [ ] `GET /api/v1/applications/{id}` memverifikasi token akses aplikasi (hash terikat `{id}`) dan tidak membocorkan dokumen bisnis atau data tenant (`LOW-03`).
- [ ] System Administrator menggunakan autentikasi terpisah, tidak memiliki akses otomatis ke data tenant, dan akses break-glass tercatat audit.
- [ ] User tidak dapat mengakses data tenant lain.

### 15.3 Core Modules
- [ ] Inventory dapat diakses dan mendukung batch, tanggal kedaluwarsa, FEFO, dan `allow_decimal_quantity`; batas keras `CHECK (quantity >= 0)` menolak stok negatif tanpa pengecualian (`LCK-25`, `LCK-28`).
- [ ] Produk dapat dikelola.
- [ ] Kasir dapat memproses transaksi sesuai alur `open` → `pending_payment` → `completed` (stok hanya berkurang atomik saat `completed` per `MED-04`; 1 metode pembayaran: `cash`/`debit`/`credit_card`/`transfer`/`qris_manual` non-tunai dengan `payment_verification_source = 'manual_cashier'`; pajak tingkat tenant default 0% inclusive/exclusive; diskon item/transaksi; cancel unpaid oleh Cashier; void paid eksklusif Manager).
- [ ] Retur & exchange berjalan sesuai batas 7 hari terkonfigurasi, mendukung tautan transaksi baru + selisih harga, wajib inspeksi sebelum restock, dan mencatat barang retur rusak sebagai `disposition = 'write_off'` tanpa mengurangi stok aktif untuk kedua kalinya (`LCK-23`, `MED-01`).
- [ ] Purchase Order mewajibkan approval sebelum kirim dan persetujuan ulang bila PO yang sudah disetujui diubah.
- [ ] Penjualan tercatat dengan benar.
- [ ] Reports dapat dimuat.
- [ ] Missions dapat diakses.

### 15.4 AI
- [ ] Gemini API dapat diakses dari server.
- [ ] Analisis menggunakan data 30 hari terakhir sebagai default.
- [ ] Rekomendasi AI dapat ditampilkan.
- [ ] Approval wajib dilakukan sebelum tindakan operasional dijalankan.
- [ ] Kegagalan AI tidak merusak fitur utama.

### 15.5 Integration
- [ ] WhatsApp webhook dapat diverifikasi.
- [ ] Incoming events dapat diproses.
- [ ] Event duplikat tidak menyebabkan pemrosesan berulang.
- [ ] Background jobs berjalan sesuai jadwal.

## 16. Rollback Strategy

Jika deployment menyebabkan masalah kritis:

1. Hentikan promosi release yang bermasalah.
2. Identifikasi penyebab melalui logs dan monitoring.
3. Kembalikan aplikasi ke deployment stabil sebelumnya.
4. Periksa kompatibilitas versi aplikasi dan database.
5. Restore database hanya jika benar-benar diperlukan dan berdasarkan prosedur pemulihan yang telah diuji.
6. Verifikasi fungsi utama aplikasi.
7. Dokumentasikan insiden dan tindakan perbaikan.

Jangan melakukan rollback migration database secara sembarangan.

Perubahan database yang berisiko harus dirancang agar kompatibel dengan versi aplikasi sebelumnya apabila memungkinkan.

## 17. Release Checklist

Sebelum production release:

- [ ] Pull request telah ditinjau.
- [ ] Build berhasil.
- [ ] Automated tests berhasil.
- [ ] Migration telah diuji di staging.
- [ ] RLS dan authorization telah diuji.
- [ ] Environment variables production telah diperiksa.
- [ ] Tidak ada secret di repository.
- [ ] Gemini integration telah diuji.
- [ ] WhatsApp integration telah diuji jika diaktifkan.
- [ ] Backup database tersedia.
- [ ] Monitoring aktif.
- [ ] Rollback plan tersedia.
- [ ] Smoke test berhasil.

## 18. Open Decisions

Hal-hal berikut harus diputuskan sebelum production deployment (mengacu pada `drafts/DECISION_LOG_DRAFT.md`; keputusan terkunci `LCK-01`–`LCK-39` tidak dibuka kembali; **0 item `OPEN` wajib sebelum coding tersisa**):

1. Hosting provider final untuk Next.js, penetapan **header trusted proxy konkret** sebelum staging, serta **verifikasi batas timeout hosting terhadap deadline AI Chat `25 detik`** (`INF-03`, `LCK-37`).
2. Domain production (`INF-03`).
3. Strategi environment development, staging, dan production serta pipeline CI/CD (`INF-03`).
4. Scheduler dan queue/worker provider untuk background jobs — termasuk eksekusi asynchronous **Morning Brief (`75 dtk`)**, **AI Analysis (`110 dtk`)**, serta **scheduled cleanup storage** (`_pending/` `24 jam`, `report-exports` `24–72 jam`, `data-imports` `7–30 hari` terminal, & rekonsiliasi orphan `onboarding-documents` via Storage API `remove()` per `LCK-39`) (`INF-04`, `LCK-37`).
5. Monitoring, secret manager/KMS, TTL cursor & rotasi `CURSOR_SIGNING_SECRET`, error tracking provider, serta aktivasi antivirus eksternal & CAPTCHA pra-production untuk `onboarding-documents` (`INF-05`, `LCK-39`).
6. Jadwal backup dan kebijakan retensi data/log serta **retensi legal `return-evidence` & `onboarding-documents`** (`INF-06`, `DBM-08`, `LCK-39`).
7. Target RPO, RTO, dan PIC incident response (`INF-06`).
8. Strategi deployment database migration (`INF-03`).
9. Batas penggunaan & pengendalian biaya Gemini API per paket (`AIB-04`), serta **kuota storage per paket & evaluasi biaya egress video Supabase Storage** (`PBR-12`, `LCK-39`).
10. Kebijakan retry integrasi WhatsApp (`INF-04`) dan **evaluasi biaya Upstash Redis** sebelum production (`LCK-36` / `INF-03`).

Keputusan tersebut harus didokumentasikan dan diselaraskan dengan `drafts/DECISION_LOG_DRAFT.md`, `TECH_SPEC.md`, `AIBO_ARCHITECTURE_Draft_v1.0.md`, dan `SECURITY.md`.

## 19. Document Maintenance

Dokumen ini harus diperbarui apabila terjadi perubahan pada:

- Hosting provider.
- Arsitektur deployment.
- Database infrastructure.
- Authentication configuration.
- AI provider.
- WhatsApp integration.
- Background processing.
- Security requirements.

Setiap perubahan deployment yang signifikan harus tercermin dalam dokumentasi agar developer dan AI coding agent tidak menggunakan prosedur yang sudah kedaluwarsa.
