# AIBO Security Specification

**Document status:** Baseline v1.0 *(Pra-Implementasi; syarat OPEN wajib sebelum coding tercatat di `drafts/DECISION_LOG_DRAFT.md`)*  
**Product:** AIBO — Artificial Intelligence Bisnis Operasional  
**Purpose:** Menetapkan persyaratan keamanan untuk aplikasi, API, database, integrasi AI, integrasi WhatsApp, dan proses operasional AIBO.

---

## 1. Tujuan dan Prinsip Keamanan

AIBO menyimpan dan memproses data operasional supermarket. Keamanan harus dirancang sejak awal, bukan ditambahkan setelah aplikasi selesai.

Prinsip utama:

1. **Least privilege** — setiap pengguna, service, dan integrasi hanya mendapat akses minimum yang diperlukan.
2. **Defense in depth** — gunakan beberapa lapisan perlindungan, bukan bergantung pada satu kontrol.
3. **Server-side authorization** — keputusan akses dan izin aksi harus diverifikasi di server.
4. **Tenant isolation** — data satu tenant tidak boleh dapat diakses tenant lain.
5. **Human approval** — tindakan operasional berdampak harus disetujui pengguna berwenang.
6. **Secure by default** — konfigurasi awal harus membatasi akses, bukan membukanya.
7. **Auditability** — aktivitas penting harus dapat ditelusuri tanpa mencatat secret atau data sensitif yang tidak diperlukan.

Dokumen ini melengkapi `PRD.md`, `TECH_SPEC.md`, `AIBO_ARCHITECTURE_Draft_v1.0.md`, `DATABASE_SCHEMA.md`, dan `API_SPEC.md`.

## 2. Ruang Lingkup dan Aset yang Dilindungi

Aset yang perlu dilindungi:

- Akun pengguna dan sesi autentikasi.
- Data tenant dan profil bisnis.
- Data produk, kategori, stok, dan pergerakan stok.
- Data penjualan, item transaksi, dan retur.
- Data supplier, purchase order, dan komunikasi supplier.
- Rekomendasi AI, missions, approval, dan riwayat eksekusi.
- Laporan dan hasil analisis.
- Credential Gemini API, WhatsApp, database, dan layanan lain.
- Audit log dan konfigurasi integrasi.

Ancaman utama:

- Pengguna mengakses data tenant lain.
- Pengguna menjalankan aksi di luar role atau permission.
- Kebocoran token, API key, atau password.
- Manipulasi request atau input berbahaya.
- Penyalahgunaan endpoint dan webhook.
- Eksekusi tindakan operasional tanpa persetujuan.
- Duplikasi transaksi atau purchase order akibat retry.
- Prompt injection atau output AI yang tidak aman.
- Kebocoran data melalui log, error, export, atau file.
- Penyalahgunaan akun akibat password lemah atau sesi yang dicuri.

## 3. Autentikasi

AIBO memisahkan identitas dan sesi autentikasi antara pengguna operasional tenant dan System Administrator (`LCK-02`, `LCK-14`, `LCK-21`):

- **Pengguna Tenant (`owner`, `manager`, `cashier`):** menggunakan Supabase Auth dengan **Pola A — Server-Managed Authentication (`@supabase/ssr@0.12.7`, `LCK-36`, `LCK-38`)**. Login, logout, MFA verification, dan session refresh dikelola melalui Next.js Route Handlers / Server Actions + **`proxy.ts`** (Next.js 16 — menggantikan `middleware.ts`, tanpa `runtime` config, dan bukan satu-satunya lapisan auth/RBAC/tenant isolation) memakai `createServerClient`. Cookie autentikasi menggunakan **`HttpOnly: true`**, **`Secure: true`** pada staging/production, **`SameSite: 'Lax'`**, dan **`Path: '/'`**. **Dilarang menggunakan `createBrowserClient`** untuk mengakses atau mengelola cookie autentikasi. Browser mengakses seluruh data melalui `/api/v1/*`. Setiap akun hanya terhubung ke satu tenant (`LCK-13`).
- **System Administrator (Platform):** menggunakan sistem identitas dan sesi autentikasi yang terpisah dari pengguna tenant. System Administrator bukan anggota tenant dan tidak tersimpan sebagai role di `profiles`.

Persyaratan keamanan autentikasi:

- Semua halaman dan endpoint privat harus memerlukan sesi yang valid.
- Verifikasi token/sesi dilakukan pada server menggunakan mekanisme resmi penyedia autentikasi.
- Jangan mempercayai identitas pengguna yang dikirim sebagai field biasa dari browser.
- **Kebijakan Password & Verifikasi (`LCK-21`, `LCK-27`):** panjang password minimum **12 karakter** dan **Owner wajib melakukan verifikasi email**. Token undangan staf berlaku **72 jam** (`user_invitations.expires_at`).
- **Multi-Factor Authentication / MFA (`LCK-21`):** MFA **wajib** untuk `Owner` dan `System Administrator`, serta **opsional** untuk `Manager` dan `Cashier`.
- Sesi harus memiliki batas waktu, dapat berakhir otomatis, dan dapat dicabut (*revoked*). Login dari perangkat baru atau aktivitas berisiko harus dapat memicu verifikasi tambahan.
- Sediakan proses pemulihan akun menggunakan metode yang telah diverifikasi.
- Logout harus mengakhiri sesi sesuai mekanisme autentikasi.
- Jangan menyimpan password dalam plaintext atau membuat sistem penyimpanan password sendiri jika penyedia autentikasi telah menanganinya.
- Jangan mencatat access token, refresh token, password, atau recovery token ke log.

Durasi sesi idle/maksimum dan daftar aksi yang memerlukan *step-up authentication* tambahan dicatat pada `URT-05` di `drafts/DECISION_LOG_DRAFT.md`.

## 4. Otorisasi, Role, dan Break-Glass

### 4.1 Role Pengguna Tenant

Role pengguna operasional tenant terdiri dari `owner`, `manager`, dan `cashier`. Role `admin` **tidak** termasuk role tenant (`LCK-14`).

Ketentuan:

- Role bukan sekadar label UI; backend harus memeriksa permission untuk setiap aksi sesuai prinsip *least privilege* dan RBAC kontekstual.
- Tolak akses secara default jika sesi, tenant context, role, atau permission tidak dapat diverifikasi.
- `Owner` tidak dapat mengambil alih kewenangan keamanan platform, dan **tidak memiliki kewenangan fallback untuk *void* transaksi yang sudah berhasil dibayar** (`LCK-23`). Khusus untuk pengembalian barang (*retur/exchange*), `Owner` dapat menjadi **approver cadangan (*fallback*)** bila Manager tidak tersedia — termasuk menentukan metode refund alternatif untuk transaksi non-tunai — dan penggunaannya **wajib disertai alasan serta tercatat dalam `audit_logs`** (`LCK-23`, `LCK-31`). Pembatalan PO yang sudah `approved`/`sent`/`confirmed` serta mekanisme *short-close* PO parsial juga memerlukan kewenangan **Owner** (`LCK-31`).
- `Manager` boleh mengundang akun `Cashier`, mengubah data akun `Cashier` sesuai kewenangannya, serta menonaktifkan dan mengaktifkan kembali akun `Cashier` (`LCK-26`). `Manager` **tidak boleh** mengelola atau mengubah akun `Owner` maupun `Manager` lain, dan **tidak boleh** menaikkan hak aksesnya sendiri (*self-privilege escalation*) maupun menaikkan role `Cashier` (`TECH_SPEC.md` §7.3, `LCK-26`). Untuk PO, `Manager` hanya boleh membatalkan status `draft`, `pending_approval`, dan `rejected` (`LCK-31`). *Void* transaksi yang sudah berhasil dibayar **eksklusif** memerlukan persetujuan `Manager` (`LCK-17`, `LCK-23`).
- `Cashier` dibatasi secara ketat di backend (`LCK-26`, `HIGH-01`, `MED-02`): hanya boleh melihat riwayat transaksi **miliknya sendiri (`sales.cashier_id = auth.uid()`)** (MVP tidak menggunakan fitur cashier shift), **dilarang melihat harga pembelian supplier** (`products.purchase_price`, `product_batches.unit_cost`, `sale_items.unit_cost_snapshot`), **tidak memiliki kewenangan menerima barang dari supplier** (`goods_receipts` hanya Owner/Manager), tidak boleh melakukan penyesuaian stok (`LCK-19`, `LCK-28`), tidak boleh melakukan *void* transaksi terbayar (`LCK-17`), tidak boleh menyetujui/menolak retur (`LCK-18`), dan tidak boleh menyetujui Purchase Order (`LCK-20`).
- **Perlindungan Kolom Biaya Sensitif (`MED-02`, `DBM-02` / `LCK-33`):** Karena PostgreSQL RLS membatasi baris (*row-level*) dan **bukan** kolom (*column-level*), pembatasan atas `products.purchase_price`, `product_batches.unit_cost`, dan `sale_items.unit_cost_snapshot` ditegakkan dalam **3 lapisan**: (1) **`REVOKE ALL` akses langsung PostgREST Data API** pada 7 tabel biaya/procurement (`products`, `product_batches`, `sale_items`, `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items`) dari `anon` dan `authenticated` (sehingga JWT Cashier tidak pernah dapat membaca kolom biaya melalui `/rest/v1/...`; bila memakai *safe view* `security_invoker = true` untuk POS, view tersebut secara fisik mengecualikan 3 kolom biaya sensitif); (2) jalur backend server-side terotorisasi dengan validasi `tenant_id` & `role IN ('owner', 'manager')` + RLS tetap aktif (`ENABLE` + `FORCE ROW LEVEL SECURITY`); (3) proyeksi Zod DTO terpisah tanpa kolom biaya untuk `Cashier`. Jangan hanya mengandalkan pembatasan tampilan di UI atau projection Next.js.
- Persetujuan Purchase Order: `Owner` memiliki kewenangan penuh; `Manager` dibatasi oleh `po_approval_limit` yang didelegasikan Owner; perubahan terhadap PO yang telah disetujui wajib melewati persetujuan ulang (`LCK-20`).
- Perubahan role, batas delegasi, permission, status akun, penyesuaian stok, serta penggunaan fallback approval retur oleh Owner wajib dicatat dalam `audit_logs`.

Matriks izin lengkap mengacu pada `API_SPEC.md` §3.3 dan `LCK-26` di `drafts/DECISION_LOG_DRAFT.md`.

### 4.2 System Administrator dan Break-Glass Access

System Administrator mengelola aplikasi pendaftaran tenant, status tenant, subscription, konfigurasi platform, dan dukungan teknis melalui antarmuka, backend, dan autentikasi yang terpisah dari aplikasi tenant (`LCK-14`).

Ketentuan wajib:

- System Administrator **tidak memiliki akses otomatis** ke data operasional tenant.
- Data administrasi platform dipisahkan secara logis dan aksesnya (mis. schema `platform` yang tidak dapat diakses role `authenticated` tenant).
- Akses khusus terhadap data operasional tenant hanya diperbolehkan melalui mekanisme **break-glass** yang wajib memenuhi seluruh syarat berikut:
  1. Otorisasi eksplisit sesuai prosedur platform (`authorized_by`).
  2. Alasan operasional/insiden yang spesifik (`reason`).
  3. Batas waktu ketat (*time-bound*, `starts_at` dan `expires_at`) dan dapat dicabut sewaktu-waktu (`revoked_at`).
  4. Pembatasan ruang lingkup (`target_tenant_id` dan `scope` minimum yang dibutuhkan).
  5. Pencatatan audit trail penuh pada `platform.break_glass_access_logs`, `platform.platform_audit_logs`, dan `audit_logs` tenant terkait (`actor_type = 'platform_admin_break_glass'`).

## 5. Multi-Tenant Isolation

Setiap tenant merepresentasikan tepat satu lokasi supermarket (`LCK-12`), dan setiap akun pengguna tenant hanya menjadi anggota satu tenant tanpa *tenant switcher* (`LCK-13`). Pengelolaan multi-cabang tidak termasuk ruang lingkup saat ini.

Persyaratan wajib:

- Semua data milik tenant harus terhubung dengan `tenant_id` sesuai desain database.
- Tenant context harus ditentukan dan diverifikasi di server berdasarkan sesi dan profil aktif (`profiles`), bukan input client.
- Jangan mempercayai `tenant_id` yang dikirim client tanpa validasi server.
- Terapkan PostgreSQL Row Level Security (`ENABLE` + `FORCE ROW LEVEL SECURITY`) pada seluruh tabel tenant-owned, menggunakan helper function `public.current_tenant_id()` dan `public.current_user_role()` (`SECURITY DEFINER`, `SET search_path = public, pg_temp`, tanpa parameter, *fail-closed* `NULL`, `EXECUTE` hanya untuk `authenticated` per `DATABASE_SCHEMA.md` §9 & `LCK-33`).
- Policy RLS harus membatasi operasi `SELECT`, `INSERT`, `UPDATE`, dan `DELETE` secara eksplisit sesuai tabel dan role (termasuk `sales.cashier_id = auth.uid()` untuk Cashier, anti-eskalasi hak akses Manager pada `profiles`/`user_invitations`, dan `WITH CHECK` untuk mencegah pemindahan record antar-tenant pada `UPDATE`).
- Gunakan **composite foreign key `(tenant_id, <entity>_id)`** dan 18 parent `UNIQUE (tenant_id, id)` pada seluruh tabel tenant-scoped (termasuk `data_imports`, `report_exports`, dan `subscription_payments` → `tenant_subscriptions` per `HIGH-02` & `LCK-32`) untuk mencegah relasi lintas tenant di level database (`DATABASE_SCHEMA.md` §9).
- Terapkan **Data API Grants ketat (`LCK-33`)**: `REVOKE ALL` untuk `anon` pada seluruh 41 tabel; `REVOKE USAGE ON SCHEMA platform` dari `PUBLIC`/`anon`/`authenticated`; `REVOKE ALL` untuk `authenticated` pada 6 tabel server-only (`tenant_integration_secrets`, `webhook_events`, `idempotency_keys`, `background_jobs`, `tenant_applications`, `application_access_tokens`), 7 tabel biaya/procurement (`Tier B2`), dan 5 tabel append-only/integrasi/billing (`audit_logs`, `inventory_movements`, `tenant_integrations`, `tenant_subscriptions`, `subscription_payments`).
- Background job harus membawa tenant context yang tervalidasi.
- Webhook harus memetakan event ke tenant yang benar (berdasarkan `external_account_id` / `phone_number_id` pada `tenant_integrations`) sebelum mengubah data.
- Export, laporan, pencarian, file storage (`{tenant_id}/...`), dan endpoint AI juga harus menerapkan isolasi tenant.
- Service-role credential tidak boleh tersedia di browser dan hanya digunakan pada proses backend tepercaya dengan verifikasi tenant eksplisit.

Jangan menonaktifkan RLS untuk mengatasi masalah query. Perbaiki policy, query, atau alur server yang salah.

### 5.1 Pengujian Isolasi (Spesifikasi Automated RLS Tests — `RLS-T01` s.d. `RLS-T18`)

Spesifikasi lengkap 18 skenario pengujian otomatis (positif & negatif) menggunakan minimal dua tenant berbeda (**Tenant A** & **Tenant B**, ditambah `anon_client`, akun tidak aktif, dan `System Administrator`) ditetapkan pada `DATABASE_SCHEMA.md` §9 (`RLS-T01`–`RLS-T18`, `LCK-33`), mencakup:

- Pengguna Tenant A tidak dapat membaca, menyisipkan (`tenant_id` palsu atau FK lintas tenant), mengubah, memindahkan `tenant_id`, atau menghapus record Tenant B (`RLS-T01`–`RLS-T05`).
- Pengguna anonim dan profil tidak aktif (`is_active = false`) ditolak secara *fail-closed* (`RLS-T06`).
- Cashier dengan JWT valid ditolak di level database/PostgREST (`42501`) saat mencoba mengakses kolom biaya sensitif (`purchase_price`, `unit_cost`, `unit_cost_snapshot`) atau tabel procurement/server-only secara langsung (`RLS-T07`), sementara akses sah via backend Next.js menyaring kolom biaya (`RLS-T08`, `RLS-T09`).
- Batas RBAC per role ditegakkan: Cashier terbatas `sales.cashier_id = auth.uid()` (`RLS-T10`, `RLS-T11`), Manager tidak dapat menyentuh Owner/Manager lain atau menaikkan hak akses sendiri (`RLS-T12`), dan `audit_logs`/`inventory_movements` terjaga *append-only* (`RLS-T18`).
- System Administrator tidak memiliki akses otomatis ke data tenant (`RLS-T15`), dan break-glass hanya berlaku sesuai target tenant, scope, serta rentang waktu aktif sebelum kedaluwarsa/dicabut (`RLS-T16`, `RLS-T17`).

> **Status Pengujian:** Seluruh 18 skenario di atas saat ini merupakan **spesifikasi rancangan (belum dieksekusi)**. Eksekusi dan kelulusan 100% suite pengujian otomatis pada database Supabase wajib dipenuhi pada fase migrasi fondasi sebelum pengembangan fitur operasional dimulai.

## 6. Validasi Input dan Perlindungan API

Semua input dari browser, integrasi, dan pihak eksternal harus dianggap tidak tepercaya.

- Validasi tipe, panjang, format, rentang, dan nilai yang diperbolehkan.
- Gunakan schema validation pada batas API (standar **TypeScript + Zod** untuk seluruh endpoint per `API_SPEC.md` §2.5).
- **Keamanan Token Status Pendaftaran (`GET /api/v1/applications/{id}`, `LOW-03`):** Endpoint status pendaftaran publik wajib memerlukan token akses khusus berentropi kriptografis (CSPRNG), terikat pada satu `application_id`, disimpan dalam bentuk hash (bukan plaintext), memiliki masa berlaku, dan dapat dicabut. ID aplikasi saja tidak boleh dianggap autentikasi; token satu aplikasi tidak boleh membuka aplikasi lain; respons tidak boleh membocorkan dokumen bisnis atau data operasional tenant; token dikirim lewat header (bukan query string) dan dilindungi rate limiting.
- Gunakan query parameterized atau query builder yang aman.
- Jangan membangun SQL dengan menggabungkan string input pengguna.
- Terapkan batas ukuran request dan upload (`LCK-36`, `LCK-39`): JSON maks `256 KB` (`1 MB` webhook Meta), dokumen onboarding `PDF`/`JPEG`/`PNG` maks `10 MB/file` & maks `5 file` per aplikasi, CSV/XLSX maks `10 MB` & `10.000 baris`, foto bukti retur maks `10 MB/file`, video bukti retur maks `25 MB/file`, maks `3 file` per retur.
- Batasi pagination ketat (`page >= 1`, `limit` `1..100` default `20`, tolak `400` di luar batas), terapkan **opaque signed cursor (`HMAC-SHA256`, `CURSOR_SIGNING_SECRET`)** yang terikat `(ep, tid, sort, ts, id, exp)` dan saling eksklusif dengan `page` (`400 PAGINATION_MODE_CONFLICT`) pada 4 stream *append-only*, serta allowlist `sort` yang mengecualikan kolom biaya bagi `Cashier` (`LCK-36`).
- Terapkan **distributed rate limiting multi-instance menggunakan Upstash Redis HTTP/REST** (`RL-00`–`RL-11` mencakup seluruh **100 endpoint** pada `API_SPEC.md` §8.1; tidak memakai in-memory limiter untuk staging/production). Endpoint terautentikasi menerapkan rate limit berdasarkan dimensi yang sesuai dengan profilnya, seperti `user`, `tenant`, dan `concurrency` (kombinasi dimensi ditentukan per endpoint; `RL-09` memakai `tenant` + `concurrency`). Gunakan **Trusted IP** dari header proxy terpercaya sesuai konfigurasi `INF-03` + normalisasi IPv6 `/64` (**dilarang mempercayai `X-Forwarded-For` mentah**). Terapkan **fail-open terbatas hanya pada 12 endpoint POS (`RL-05`)** dengan 5 safeguard (timeout `150–250 ms` + circuit breaker, local emergency cap `60/200`, logging/alerting `RATE_LIMITER_DEGRADED`, abuse detection, auto-recovery probe) dan **fail-closed (`503`)** pada seluruh **85 endpoint** sensitif/publik/presign/AI/import/admin lainnya (`LCK-36`, `LCK-39`).
- Hindari mengembalikan detail internal, stack trace, atau query database kepada client.
- Gunakan HTTP method dan status code secara konsisten (termasuk `429` dengan header `Retry-After` & `X-RateLimit-*`).
- Terapkan **proteksi CSRF (`LCK-36`, `LCK-39`)** pada seluruh mutasi berbasis cookie: cookie `HttpOnly` + `Secure` (non-dev) + `SameSite=Lax`, tolak `Sec-Fetch-Site: cross-site` (`403`), validasi *exact match* `Origin` (fallback `Referer`; tolak `403` jika keduanya kosong), dan wajib `Content-Type: application/json` (tolak `415` untuk form-encoded maupun `multipart/form-data` karena transfer biner langsung ke Supabase Storage via Signed Upload URL). Pertahankan pengecualian non-cookie untuk webhook HMAC (`POST /webhooks/whatsapp`), token aplikasi (`POST /applications*`), `invitations/accept` tanpa cookie, dan cron internal (`CRON_SECRET`).
- Konfigurasikan **CORS default same-origin** (`LCK-36`): hanya allowlist exact-match jika diperlukan, larang wildcard `*` pada credentialed requests, `Methods: GET, POST, PUT, PATCH, OPTIONS` (tanpa `DELETE` per `LCK-34`).
- Terapkan **Security Headers & Cache Control (`LCK-36`, `LCK-39`)**: CSP per-request nonce (`frame-ancestors 'none'`, `img-src`/`media-src`/`connect-src` terbatas ke origin aplikasi serta host eksak `https://<project-ref>.supabase.co` dan `https://<project-ref>.storage.supabase.co`, bukan wildcard `*.supabase.co`), HSTS bertahap (`86400` staging → `31536000; includeSubDomains` prod), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(), usb=()`, `X-Frame-Options: DENY`, serta `Cache-Control: no-store, no-cache, must-revalidate, private` pada seluruh response API sensitif.

Validasi frontend berguna untuk UX, tetapi validasi server tetap wajib.

## 7. Manajemen Secret dan Environment

Secret yang harus dilindungi antara lain:

- `DATABASE_URL` (kredensial server-side untuk role PostgreSQL khusus `aibo_app` `NOBYPASSRLS` melalui Supavisor Transaction Pooling + TLS per `LCK-35`; dilarang memakai akun superuser/`postgres` atau `service_role` untuk operasi tenant reguler).
- Supabase service-role key (`SUPABASE_SERVICE_ROLE_KEY`, dibatasi ketat untuk provisioning tenant, webhook/worker sistem, break-glass teraudit, serta operasi `AdminStorageService` sempit per `LCK-39` [penerbitan Signed Upload URL karena `0 INSERT policy`, `onboarding-documents`, promosi/penolakan `_pending/`, worker async, dan cleanup via Storage API `remove()`] dengan validasi `verifiedTenantId` + regex path kanonis — **bukan** untuk download tenant reguler yang wajib lewat `createServerClient` + `SELECT` Storage RLS).
- Gemini API key (`GEMINI_API_KEY`).
- Meta WhatsApp App secret & webhook verify token tingkat platform (`WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`).
- Access token WhatsApp Business **per tenant** (`LCK-15`), yang wajib disimpan terenkripsi di server-side (`tenant_integration_secrets` menggunakan `INTEGRATION_ENCRYPTION_KEY`/KMS, bukan satu variabel global production dan tidak pernah dapat dibaca oleh browser/client).
- Kunci enkripsi integrasi (`INTEGRATION_ENCRYPTION_KEY`), `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (distributed rate limiting per `LCK-36`), `CURSOR_SIGNING_SECRET` (penandatanganan opaque cursor HMAC-SHA256 per `LCK-36`), `CRON_SECRET`, database credential, serta signing secret layanan lain.

Aturan:

- Simpan secret pada environment variable atau secret manager yang sesuai.
- Jangan commit file `.env` yang berisi nilai rahasia.
- Masukkan `.env` ke `.gitignore`.
- Sediakan `.env.example` berisi nama variabel dan placeholder saja.
- Jangan menggunakan prefix environment variable yang mengekspos secret ke browser, misalnya `NEXT_PUBLIC_`.
- Jangan mencetak secret ke log atau pesan error.
- Batasi siapa yang dapat melihat dan mengubah secret.
- Rotasi secret jika diduga bocor.
- Pisahkan credential development, staging, dan production.
- Jangan memakai credential production dalam test lokal atau repository.

Jika secret pernah ter-commit, menghapusnya dari commit terbaru saja tidak cukup. Credential terkait harus segera dirotasi dan riwayat repository ditangani sesuai prosedur keamanan.

## 8. Keamanan Database

- Gunakan RLS untuk tabel tenant-owned.
- Gunakan constraint database untuk menjaga integritas data, termasuk batas mutlak `CHECK (quantity >= 0)` pada stok tanpa konfigurasi override tenant (`LCK-28`).
- Gunakan foreign key (`ON DELETE RESTRICT` di seluruh 41 tabel tanpa `ON DELETE CASCADE` per `DBM-04` / `LCK-34`) dan unique constraint sesuai kebutuhan untuk melindungi integritas data historis, serta gunakan deaktivasi `is_active = false` (bukan hard-delete) untuk pengguna (`profiles` + pencabutan sesi aktif), produk, kategori, dan supplier.
- Hard delete terbatas hanya diizinkan pada child draft pra-commit (`sale_items` pada `sales.status = 'open'`; `purchase_order_items` pada PO `draft`/`rejected`) melalui backend serta pembersihan server-side atas secret terenkripsi yang diputus/dirotasi (`tenant_integration_secrets`) dan cache ephemeral kedaluwarsa (`idempotency_keys`, `background_jobs` terminal); hard delete pada seluruh tabel historis, transaksi, `inventory_movements`, dan `audit_logs` dilarang mutlak (`LCK-34`).
- Batasi hak akses database berdasarkan fungsi sesuai matriks **Data API Grants (`DBM-02` / `LCK-33`, `DATABASE_SCHEMA.md` §9)**: `REVOKE ALL` pada seluruh 41 tabel untuk `anon`, `REVOKE USAGE ON SCHEMA platform` dari `PUBLIC`/`anon`/`authenticated`, serta `REVOKE ALL` akses langsung PostgREST Data API dari `authenticated` pada 7 tabel biaya/procurement (`products`, `product_batches`, `sale_items`, `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items`), 6 tabel server-only (`Tier C`), dan 5 tabel append-only/integrasi/billing (`audit_logs`, `inventory_movements`, `tenant_integrations`, `tenant_subscriptions`, `subscription_payments`) agar pembatasan kolom `purchase_price`, `unit_cost`, dan `unit_cost_snapshot` tidak dapat dilewati (`MED-02`).
- Jangan memberikan akses database langsung kepada browser.
- Operasi transaksi multi-tabel kritis dijalankan melalui **Transactional PostgreSQL Driver** memakai role khusus `aibo_app` (`NOSUPERUSER`, `NOBYPASSRLS`) dengan `SET LOCAL` konteks sesi terverifikasi (`auth.uid()`), `ENABLE` + `FORCE ROW LEVEL SECURITY` tetap aktif, dan `SELECT ... FOR UPDATE` (`LCK-35`) — **tanpa** `SECURITY DEFINER` untuk workflow transaksi tenant dan **tanpa** memakai `service_role` sebagai jalan pintas melewati RLS. Role `aibo_app` tidak memiliki akses ke schema `platform.*`, `tenant_integration_secrets`, `webhook_events`, `tenant_applications`, maupun `application_access_tokens`.
- Gunakan migration yang ditinjau dan dilacak.
- Hindari operasi destruktif pada production.
- Backup harus dilindungi dengan kontrol akses dan penyimpanan yang aman.
- Uji prosedur restore secara berkala.
- Jangan menyimpan secret dalam tabel aplikasi tanpa perlindungan yang sesuai.
- Audit perubahan data penting.

Untuk data sensitif, minimalkan field yang dikumpulkan dan disimpan. Tetapkan kebijakan retensi sesuai kebutuhan produk dan kewajiban yang berlaku.

## 9. Keamanan Gemini API dan AI

Gemini API dipanggil dari server, bukan langsung dari browser.

### 9.1 Data yang Dikirim

- Kirim data minimum yang diperlukan untuk analisis.
- Gunakan ringkasan atau agregasi dari backend.
- Jangan mengirim credential, token, password, atau secret.
- Jangan mengirim data tenant lain.
- Default analisis penjualan menggunakan rolling 30 hari terakhir.
- Data historis yang lebih lama tetap disimpan untuk laporan, tetapi tidak otomatis dikirim ke AI.

### 9.2 Prompt Injection dan Output Tidak Tepercaya (`LCK-37`)

- **Seluruh data tenant adalah untrusted input:** perlakukan input pengguna, nama produk, deskripsi, catatan PO/supplier, dokumen, dan pesan eksternal sebagai data tidak tepercaya yang berpotensi memuat *indirect prompt injection*.
- **Delimiter bukan jaminan keamanan:** pemisahan `systemInstruction` dan blok data (`contents`) hanyalah *structural hint*, bukan kontrol keamanan keras; pertahanan utama ditegakkan secara arsitektural dan deterministik di backend.
- **Larangan Mutlak Automatic Function Calling / Tool Execution (`LCK-37`):** Gemini **dilarang** diberikan tool/function calling otomatis yang dapat mengakses database, POS, PO, atau WhatsApp pada MVP.
- Jangan mengeksekusi kode, SQL, URL, atau perintah shell yang dihasilkan AI.
- **Validasi Ketat Zod `.strict()` (Root & Seluruh Nested Object):** seluruh respons Gemini (`AiChatResponseSchema`, `AiAnalysisOutputSchema`) wajib menggunakan subset JSON Schema yang didukung provider dan divalidasi ketat dengan Zod `.strict()` di root maupun seluruh nested object; output yang gagal validasi **dilarang disimpan ke `ai_recommendations`**.
- **Verifikasi Silang Deterministik Backend:** verifikasi seluruh `productIds`/`targetProductId` berada dalam `input_summary` tenant aktif, verifikasi `sourceMetricKey`/`metricKeys` pada `metrics_snapshot`, serta tegakkan RBAC (`Owner`/`Manager` saja), RLS (`LCK-33`, `aibo_app` `LCK-35`), dan aturan *cold start* (`LCK-30`).
- Batasi panjang input/output token eksak (**`8.000/1.500`** Chat, **`12.000/2.048`** Morning Brief, **`16.000/4.096`** Analysis) dan jenis rekomendasi/draft sesuai allowlist resmi (`LCK-37`: 5 `recommendation_type` dan 5 `suggestedActionDraft`).
- Jangan memberikan akses langsung model ke database atau secret; nonaktifkan auto-retry & continuation tersembunyi SDK (`httpOptions.retryOptions.attempts = 1` dan `automaticContinuation: false` pada `@google/genai@3.12.0` per `LCK-38`) dan terapkan Unified Total Call Budget (`2`/`3`/`3`) + `Retry-After` agar biaya tidak berlipat (`AbortSignal` tidak menjamin provider menghentikan inferensi/biaya).

### 9.3 Batas Kewenangan AI

AI boleh membantu menganalisis, menjelaskan, dan menyusun rekomendasi.

AI tidak boleh melewati approval untuk tindakan operasional yang memerlukan persetujuan manusia. Backend harus memverifikasi approval dan permission sebelum mengeksekusi tindakan.

Simpan jejak analisis dan keputusan yang relevan agar rekomendasi dapat ditinjau kembali. Jangan menyimpan data sensitif yang tidak diperlukan hanya demi logging.

## 10. Keamanan WhatsApp dan Webhook Supplier

Setiap tenant menggunakan akun WhatsApp Business Cloud API (Meta) miliknya sendiri (`LCK-15`).

- Simpan secret tingkat Meta App (`WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`) di server-side secret manager, dan simpan access token WhatsApp **per tenant** secara terenkripsi pada `tenant_integration_secrets` (tidak pernah terekspos ke client, API response, `audit_logs`, maupun dibagikan antar-tenant per `LCK-15`, `LCK-31`). Pisahkan pengaturan aktivasi fitur (`is_enabled`) dari status koneksi teknis (`disconnected`, `pending_verification`, `connected`, `token_expired`, `auth_failed`, `error`).
- Endpoint `GET /api/v1/webhooks/whatsapp` wajib memverifikasi `hub.mode` dan `hub.verify_token` dengan perbandingan *constant-time* sebelum mengembalikan `hub.challenge`.
- Endpoint `POST /api/v1/webhooks/whatsapp` wajib memverifikasi signature HMAC-SHA256 (`X-Hub-Signature-256`) atas raw request body menggunakan `WHATSAPP_APP_SECRET` sebelum memproses payload.
- Validasi struktur dan ukuran payload.
- Jangan mempercayai isi pesan sebagai instruksi sistem.
- Petakan `phone_number_id` / `external_account_id` ke `tenant_integrations` untuk memastikan konteks tenant yang tepat, lalu cocokkan nomor pengirim dengan supplier dan purchase order yang relevan pada tenant tersebut.
- Tangani event duplikat secara idempotent melalui `webhook_events` dengan unique constraint `(provider, external_event_id)`.
- Jangan menganggap pesan terkirim sebagai supplier telah menyetujui pesanan (`LCK-06`, `LCK-20`).
- Catat status pesan dan waktu secara akurat.
- Batasi data pribadi yang disimpan dan ditampilkan.

Jika verifikasi webhook gagal, tolak event (`401`/`403`) dan jangan melakukan perubahan bisnis.

## 11. Approval, Audit Log, dan Idempotency

Untuk tindakan berdampak seperti pembuatan/pengiriman purchase order, *void* transaksi terbayar (eksklusif Manager), persetujuan retur/exchange (termasuk **fallback Owner** saat Manager tidak tersedia per `LCK-23`), penyesuaian stok (`LCK-28`), atau perubahan role:

- Simpan draft/pengajuan tindakan sebelum eksekusi.
- Tampilkan rincian tindakan dan dampaknya kepada approver.
- Verifikasi permission dan batas delegasi approver di server (termasuk `po_approval_limit` Manager dan kewajiban **persetujuan ulang** bila PO yang sudah disetujui diubah per `LCK-20`).
- Simpan siapa yang menyetujui/menolak, kapan, alasan, dan keputusan yang dibuat.
- Eksekusi hanya setelah approval valid.
- Simpan status dan hasil eksekusi.
- Gunakan idempotency (`idempotency_keys` / `idempotency_key`) untuk mencegah aksi ganda saat retry.
- Jangan mengubah status menjadi berhasil sebelum hasilnya dikonfirmasi.

Audit log (`audit_logs` dan `platform.platform_audit_logs`) bersifat *append-only* (tidak dapat diubah/dihapus pengguna) dan untuk aktivitas penting minimal mencatat:

- Actor/user, identitas sistem, atau `platform_admin_break_glass` (`actor_type` + `actor_id`).
- Tenant context.
- Jenis aksi.
- Resource yang terdampak (`entity_type`, `entity_id`).
- Waktu kejadian.
- Hasil aksi (`success`, `failure`, `denied`).
- Correlation/request ID (`request_id`) jika tersedia.

Jangan mencatat password, token, secret, atau payload pribadi secara penuh. Batasi akses audit log dan lindungi dari perubahan yang tidak berwenang.

## 12. Keamanan File, Object Storage, dan Export (`INF-02` / `LCK-39`)

Seluruh penyimpanan file menggunakan **Supabase Storage** dengan **4 private buckets** (`onboarding-documents`, `return-evidence`, `data-imports`, `report-exports`) dan **0 public bucket** (bedakan *public-intake* pendaftaran dari *public bucket*; seluruh perilaku runtime Supabase Storage & Upstash Redis berstatus **`BELUM DIUJI LIVE`** hingga acceptance test scaffolding lulus):

- **Storage RLS & Anti-Direct-Upload:** Terapkan **`0 policy` `INSERT`/`UPDATE`/`DELETE`** bagi `anon` dan `authenticated` di seluruh 4 bucket pada `storage.objects` (mencegah *direct upload bypass* terhadap rate limit & kuota). Penerbitan Signed Upload URL wajib melalui 3 REST presign endpoints (`/api/v1/uploads/presign`, `/api/v1/applications/uploads/presign`, `/api/v1/applications/{id}/uploads/presign`). Untuk download pada 3 bucket tenant, gunakan **`createServerClient` (User JWT)** + **`SELECT` Storage RLS** (termasuk helper `public.can_access_return_evidence(text)` dengan **`SET search_path = ''`** agar Cashier hanya bisa membaca bukti retur transaksi `sales.cashier_id = auth.uid()` tanpa mengubah helper `LCK-33`); `onboarding-documents` memiliki **`0 policy`** bagi `anon` & `authenticated`.
- **Upload Protocol & Batas Waktu Eksklusif (`now < quotaReleaseAt`):**
  - Upload `<= 6 MB` memakai Standard Signed Upload (`PUT`, `upsert: false`); upload `> 6 MB` (termasuk video retur `25 MB`) memakai Resumable TUS (**`tus-js-client@4.3.1`**, header `x-signature`, chunk `6 MB`).
  - Signed Upload Token berlaku tetap **2 jam** (`upsert: false`). Client berhenti resume pada `1 jam 59 menit` dan wajib melakukan *clean restart* (`upload_id` & `pendingPath` baru) bila token expired atau menerima `401`/`403`/`InvalidJWT` pada `HEAD` maupun `PATCH`.
  - **Batas Commit Eksklusif Ketat:** Endpoint commit hanya menerima upload ketika **`now < quotaReleaseAt`** (`quotaReleaseAt = issuedAt + 2 jam 10 mnt`, *in-flight grace* `600 dtk`; **dilarang `now <= quotaReleaseAt`**), konsisten dengan pelepasan kuota Redis `ZSET` (`ZREMRANGEBYSCORE key -inf now`, plus `ZREM` seketika saat `consumed`/`rejected`). State machine upload di Redis (`issued → committing → promoted → consumed | rejected`, TTL `>= 2,5 jam`) dijalankan secara atomik via Lua script `redis.createScript()`.
- **Immutable UUIDv4 Object Paths & Validasi Berlapis:**
  - Object key 100% server-generated UUIDv4 (nama file asli tidak pernah dipakai sebagai path, mencegah path traversal & ekstensi ganda): `applications/{appId}/r{round}/{docType}/{file_uuid}.{ext}`, `{tenant_id}/returns/{return_id}/{file_uuid}.{ext}`, `{tenant_id}/imports/{import_id}/...`, `{tenant_id}/exports/{export_id}/...`.
  - Wajib validasi eksistensi objek final, **`actualSizeBytes === declaredSizeBytes`**, batas ukuran & jumlah file (onboarding `PDF`/`JPEG`/`PNG` maks `10 MB/file`, maks `5 file`; CSV/XLSX maks `10 MB` & `10.000 baris`; foto retur maks `10 MB/file`, video maks `25 MB/file`, maks `3 file`), **magic bytes**, SHA-256, larangan `.svg`/`.html`/`.xls`/`.xlsm`, anti-zip-bomb XLSX (`exceljs`), serta sanitasi **CSV Formula Injection** pada seluruh output ekspor & error report.
- **Signed Download URL & Keterbatasan Revocation:** Gunakan TTL singkat (`60–120 dtk` untuk unduhan `report-exports`/`data-imports` error/`onboarding-documents` dengan `Content-Disposition: attachment`; `120–300 dtk` untuk preview `return-evidence`), redaksi `?token=` dari seluruh log, dan pahami bahwa satu Signed URL tidak dapat dicabut secara individual (pencabutan darurat: `move`/`delete` objek atau rotasi global URL Signing Key).
- **Disjoint Time-Epoch Cleanup & Kepatuhan `LCK-35`:**
  - **0 external HTTP call di dalam transaksi PostgreSQL (`LCK-35`)** — seluruh operasi `move`/`remove`/verifikasi Storage berjalan di luar transaksi DB.
  - Keselamatan konkurensi Resubmit vs Cleanup dijamin secara struktural oleh **Disjoint Time-Epoch Separation** (`<= 2 jam 30 mnt` batas commit/retry vs `>= 24 jam` syarat usia cleanup) + immutable UUIDv4 paths + append-only `business_documents` (**jangan mengandalkan Redis heartbeat atau `AbortController` sebagai satu-satunya jaminan keselamatan**), diperkuat lock `lock:onboarding:app:{application_id}` (fail-closed bila Redis down) & batch `remove()` kecil (`1–5` objek, timeout `10 dtk`).
  - Cleanup **hanya** menghapus objek yang **tidak direferensikan oleh `business_documents` (`active` maupun `superseded`)** dan memenuhi syarat usia, menggunakan **Supabase Storage API `remove()`** (dilarang `DELETE` SQL langsung ke `storage.objects`) + `platform.platform_audit_logs`.
- **Retensi & Hardening Pra-Production:**
  - Retensi sementara: `_pending/` orphan **`24 jam`**; `report-exports` **`24–72 jam`** (metadata DB utuh); `data-imports` **`7–30 hari`** setelah status terminal (metadata DB utuh). **`return-evidence` & `onboarding-documents`** tidak dihapus otomatis di MVP dan mengikuti keputusan legal retention **`DBM-08`**.
  - Antivirus eksternal & CAPTCHA/anti-bot ditunda sampai **pre-production**; kuota storage per paket & biaya egress video dievaluasi dalam **`PBR-12`**.
- Pastikan export hanya berisi data tenant dan periode yang diminta serta tidak memasukkan secret atau field internal.

## 13. Logging, Monitoring, dan Penanganan Error

- Gunakan logging terstruktur.
- Sertakan timestamp, severity, service, dan correlation ID bila tersedia.
- Redact token, secret, password, dan data pribadi.
- Pisahkan log aplikasi dari audit log bisnis.
- Jangan tampilkan stack trace kepada pengguna akhir.
- Monitor kegagalan autentikasi, akses ditolak, error integrasi, dan lonjakan request.
- Buat alert untuk pola aktivitas yang tidak biasa.
- Pastikan log hanya dapat diakses pihak berwenang.
- Tetapkan retensi log sesuai kebutuhan dan kebijakan yang berlaku.

Pesan error kepada pengguna harus menjelaskan tindakan yang dapat dilakukan tanpa membocorkan detail internal.

## 14. Keamanan Deployment

- Gunakan HTTPS untuk seluruh akses aplikasi production.
- Pisahkan environment development, staging, dan production.
- Batasi akses dashboard provider, database, dan server deployment.
- Jangan membuka port atau layanan yang tidak diperlukan.
- Terapkan patch dependency dan runtime secara berkala.
- Lindungi pipeline deployment dan secret CI/CD.
- Jalankan pemeriksaan dependency dan build sebelum release.
- Jangan menaruh data production pada preview deployment yang aksesnya terlalu luas.
- Sediakan backup dan prosedur pemulihan.
- Batasi akses administratif dan tinjau secara berkala.

Detail langkah deployment harus dijelaskan lebih lanjut di `DEPLOYMENT.md`.

## 15. Dependency dan Supply Chain

- Gunakan dependency yang diperlukan saja.
- Tinjau reputasi, pemeliharaan, lisensi, dan risiko dependency baru.
- Gunakan lockfile dan review perubahan dependency.
- Perbarui dependency dengan pengujian.
- Jangan menjalankan script atau binary yang tidak dipercaya.
- Hindari memasukkan package hanya untuk kebutuhan kecil jika implementasi sederhana sudah cukup.
- Periksa vulnerability yang diketahui melalui tooling yang tersedia.

## 16. Backup dan Incident Response

### 16.1 Backup

- Tetapkan jadwal backup database berdasarkan kebutuhan pemulihan.
- Lindungi backup dengan kontrol akses dan enkripsi yang sesuai.
- Pisahkan lokasi backup dari sumber data utama.
- Tentukan target RPO dan RTO sebelum production.
- Uji restore, bukan hanya memastikan file backup terbentuk.
- Dokumentasikan siapa yang boleh melakukan restore dan bagaimana persetujuannya.

### 16.2 Jika Terjadi Insiden

Prosedur awal:

1. Identifikasi sistem, tenant, dan data yang terdampak.
2. Batasi akses atau integrasi yang diduga disalahgunakan.
3. Rotasi credential yang mungkin bocor.
4. Simpan bukti log yang relevan tanpa menyebarkan data sensitif.
5. Pulihkan layanan dengan prosedur yang terkontrol.
6. Evaluasi dampak terhadap pengguna dan data.
7. Lakukan pemberitahuan sesuai kewajiban hukum dan kebijakan yang berlaku.
8. Dokumentasikan akar masalah dan tindakan pencegahan.

Jangan menghapus bukti atau melakukan perubahan destruktif saat investigasi tanpa prosedur yang jelas.

## 17. Security Testing Checklist

Sebelum release, verifikasi:

- [ ] Halaman dan API privat menolak pengguna tanpa sesi valid.
- [ ] MFA wajib aktif untuk Owner dan System Administrator; panjang password minimum 12 karakter diterapkan (`LCK-21`).
- [ ] System Administrator menggunakan autentikasi terpisah, tidak memiliki akses otomatis ke data tenant, dan akses break-glass tercatat lengkap (`LCK-14`).
- [ ] API memeriksa role, batas delegasi, dan permission di server (Cashier ditolak untuk stock adjustment, void transaksi terbayar, penerimaan barang `goods_receipts`, approval retur, dan approval PO; Cashier tidak menerima field `purchase_price`/`unit_cost`/`unit_cost_snapshot`, browser tidak memiliki akses Supabase Data API langsung ke tabel biaya sensitif, dan Cashier hanya melihat transaksi miliknya sendiri via `sales.cashier_id`; Owner ditolak jika mencoba fallback void transaksi terbayar; fallback approval retur oleh Owner tercatat di `audit_logs`; Manager dapat mengelola akun Cashier namun ditolak bila menyentuh Owner/Manager lain atau mencoba menaikkan hak aksesnya sendiri, dan seluruh perubahan role/status akun tercatat di `audit_logs`).
- [ ] `GET /api/v1/applications/{id}` menolak permintaan tanpa token valid, menolak token aplikasi lain/kedaluwarsa/dicabut, dan tidak membocorkan dokumen bisnis atau data tenant (`LOW-03`).
- [ ] Pencatatan pembayaran POS membedakan `qris_manual` / `manual_cashier` dari `payment_gateway_verified` di backend dan menolak klaim verifikasi otomatis dari client (`LCK-22`).
- [ ] RLS aktif pada seluruh tabel tenant-owned, composite FK (termasuk `data_imports`, `report_exports`, `subscription_payments`) menolak relasi lintas tenant, dan `CHECK (quantity >= 0)` menolak stok negatif tanpa pengecualian (`LCK-28`, `HIGH-02`).
- [ ] Pengujian lintas tenant (minimal 2 tenant) berhasil menolak akses yang tidak sah.
- [ ] `tenant_id` dari client tidak dipercaya tanpa validasi.
- [ ] Secret (termasuk token WhatsApp per tenant) tidak masuk ke frontend bundle, Git, log, atau kolom terbaca client.
- [ ] Input API divalidasi di server.
- [ ] Rate limit dan batas ukuran diterapkan pada endpoint yang relevan.
- [ ] Webhook WhatsApp memverifikasi `GET` challenge serta signature `POST` (`X-Hub-Signature-256`), memetakan ke tenant yang benar, dan mendeduplikasi event.
- [ ] Output Gemini divalidasi dan tidak dieksekusi sebagai perintah.
- [ ] Approval wajib untuk tindakan operasional yang ditentukan (termasuk persetujuan ulang saat PO disetujui diubah).
- [ ] Retry tidak membuat transaksi, inventory movement, atau purchase order ganda.
- [ ] Error response tidak membocorkan stack trace atau secret.
- [ ] Export dan file storage menerapkan isolasi tenant.
- [ ] Backup dapat dipulihkan melalui prosedur yang diuji.
- [ ] Dependency dan konfigurasi production telah ditinjau.

## 18. Keputusan Keamanan yang Masih Terbuka

> **Catatan:** Model membership (`1 akun = 1 tenant`, `LCK-13`), pemisahan System Administrator & break-glass (`LCK-14`), akun WhatsApp per tenant (`LCK-15`), MFA wajib Owner/System Admin & password min. 12 karakter (`LCK-21`), serta seluruh keputusan keamanan/RBAC Batch 1 & tambahannya (`LCK-22`–`LCK-30`, termasuk metode pembayaran POS/QRIS manual, delegasi pengelolaan akun Cashier oleh Manager dengan larangan eskalasi hak akses, void eksklusif Manager, fallback retur Owner teraudit, larangan Cashier melihat harga beli & menerima barang, verifikasi email Owner, token undangan 72 jam, dan `CHECK (quantity >= 0)` mutlak) telah **dikunci (`LOCKED`)** pada `drafts/DECISION_LOG_DRAFT.md`.

Sebelum production, tim harus mengunci sisa item berikut *(catatan: spesifikasi `DBM-02` telah dikunci di `LCK-33`, `DBM-04` di `LCK-34`, `DBM-05` di `LCK-35`, `API-03` di `LCK-36`, `AIB-01` di `LCK-37`, `INF-01` di `LCK-38`, dan `INF-02` di `LCK-39`, namun eksekusi migrasi SQL, 18 skenario test RLS, 10 tes keamanan Storage `STG-T01`–`STG-T10`, penentuan header trusted proxy `INF-03`, evaluasi biaya Upstash Redis/egress video, antivirus/CAPTCHA pra-production, serta uji keamanan API wajib diverifikasi sebelum staging/production)*:

1. Kebijakan session idle/max lifetime dan daftar aksi *step-up authentication* tambahan (`URT-05`).
2. Retensi data bisnis, pesan WhatsApp, data pasca-berakhirnya langganan, audit log, log aplikasi, serta **retensi legal `return-evidence` & `onboarding-documents`** (`DBM-08`).
3. Kebijakan backup, RPO, dan RTO (`INF-06`).
4. Pemilihan secret manager / KMS untuk environment, rotasi `INTEGRATION_ENCRYPTION_KEY` & `CURSOR_SIGNING_SECRET`, serta TTL cursor (`INF-05`).
5. Prosedur incident response dan PIC teknis/bisnis (`INF-06`), serta aktivasi antivirus eksternal & CAPTCHA pra-production untuk `onboarding-documents` (`LCK-39`).

Dokumen ini berstatus **Baseline v1.0 (Pra-Implementasi)** dan telah diselaraskan dengan `drafts/DECISION_LOG_DRAFT.md` (`LCK-01`–`LCK-39`), remediation Final Audit (`HIGH-01`–`LOW-03`), `TECH_SPEC.md`, `DATABASE_SCHEMA.md`, dan `API_SPEC.md`. Implementasi final harus ditinjau terhadap konfigurasi Supabase (PostgreSQL + Auth + Storage), Next.js (`16.5.3` + `proxy.ts`), Gemini (`@google/genai@3.12.0`), `tus-js-client@4.3.1`, WhatsApp, Upstash Redis, dan environment deployment yang benar-benar digunakan.
