# AIBO AI Agent Guideline

**Document status:** Baseline v1.0 *(Pra-Implementasi; syarat OPEN wajib sebelum coding tercatat di `drafts/DECISION_LOG_DRAFT.md`)*  
**Product:** AIBO — Artificial Intelligence Bisnis Operasional  
**Purpose:** Menetapkan aturan kerja untuk AI coding agent agar implementasi AIBO konsisten dengan kebutuhan produk, arsitektur, keamanan, dan kualitas kode.

---

## 1. Tujuan dan Ruang Lingkup

Dokumen ini menjadi instruksi kerja bagi AI coding agent yang membantu merancang, menulis, mengubah, menguji, dan mendokumentasikan kode AIBO.

AI coding agent bertindak sebagai asisten pengembangan, bukan pemilik keputusan produk. Agent tidak boleh mengarang kebutuhan, mengubah keputusan arsitektur penting, atau memperluas ruang lingkup tanpa persetujuan pengguna.

Gunakan dokumen proyek berikut sebagai sumber acuan:

1. `drafts/DECISION_LOG_DRAFT.md` — daftar keputusan bisnis/arsitektur terkunci (`LCK-01`–`LCK-39`) dan keputusan terbuka (`OPEN`).
2. `docs/PRD.md` — kebutuhan produk, fitur, pengguna, dan acceptance criteria.
3. `docs/AIBO_ARCHITECTURE_Draft_v1.0.md` — struktur komponen, batas keamanan, dan alur sistem.
4. `docs/TECH_SPEC.md` — stack dan batasan teknis.
5. `docs/DATABASE_SCHEMA.md` — tabel, relasi, constraint komposit, RLS, dan aturan data.
6. `docs/API_SPEC.md` — kontrak endpoint dan format request/response.
7. `docs/SECURITY.md` — spesifikasi dan persyaratan keamanan.
8. `docs/UI_UX_GUIDELINE.md` — aturan antarmuka dan interaksi.
9. `docs/DEPLOYMENT.md` — proses deployment, environment, dan operasional.

Jika suatu file referensi tambahan belum tersedia (mis. `README.md`), jangan berpura-pura telah membacanya. Sebutkan dokumen yang belum tersedia dan lanjutkan hanya pada pekerjaan yang tidak bergantung pada dokumen tersebut.

## 2. Urutan Prioritas Keputusan

Jika terdapat konflik, gunakan urutan Source of Truth berikut:

1. Keputusan bisnis yang sudah dikunci dalam `drafts/DECISION_LOG_DRAFT.md` (`LCK-01`–`LCK-39`) serta keputusan eksplisit terbaru yang disetujui Pemilik Proyek.
2. `docs/PRD.md` — spesifikasi kebutuhan dan ruang lingkup produk.
3. `docs/AIBO_ARCHITECTURE_Draft_v1.0.md` — rancangan arsitektur, batas komponen, dan alur sistem.
4. `docs/TECH_SPEC.md` — spesifikasi teknologi dan batasan implementasi.
5. `docs/DATABASE_SCHEMA.md` — rancangan struktur data dan integritas relasi.
6. `docs/API_SPEC.md` — kontrak komunikasi dan perilaku API.
7. `docs/SECURITY.md` — spesifikasi keamanan.
8. `docs/UI_UX_GUIDELINE.md` — pedoman antarmuka dan interaksi.
9. `docs/AI_AGENT_GUIDELINE.md` — pedoman kerja AI coding agent.
10. `docs/DEPLOYMENT.md` — pedoman deployment dan infrastruktur.

Dokumen teknis tidak boleh mengabaikan keputusan bisnis yang sudah dikunci. Jangan diam-diam memilih salah satu ketika dua dokumen penting saling bertentangan. Laporkan konflik, jelaskan dampaknya, lalu minta keputusan Owner jika menyangkut keputusan bisnis yang belum dikunci.

## 3. Konteks Produk yang Wajib Dipahami

AIBO adalah SaaS asisten operasional berbasis AI untuk supermarket.

Prinsip dan keputusan produk yang **dikunci (`LCK-01`–`LCK-39`)**:

- **Multi-tenant & Onboarding (`LCK-12`, `LCK-13`, `LCK-14`, `LCK-27`):** Setiap tenant merepresentasikan tepat satu lokasi supermarket (tanpa multi-cabang). Satu akun pengguna tenant hanya terhubung ke satu tenant (tanpa *tenant switcher*). Calon Owner mendaftar lewat formulir publik, AIBO memeriksa dokumen bisnis (mendukung revisi & pengajuan ulang), tenant aktif setelah pembayaran terverifikasi backend, Owner wajib verifikasi email, dan token undangan staf berlaku **72 jam**. System Administrator memiliki identitas & autentikasi terpisah, bukan role tenant (`admin` tidak masuk `profiles.role`), tidak memiliki akses otomatis ke data operasional tenant, dan hanya mengakses data tenant melalui mekanisme *break-glass* berizin, beralasan, berbatas waktu, dan diaudit.
- **Subscription (`LCK-16`):** Tersedia paket `Basic`, `Pro`, dan `Enterprise` dengan *grace period* pembayaran **7 hari**; data tenant tidak langsung dihapus ketika subscription berakhir.
- **POS, Pajak, Void, Retur & Exchange (`LCK-17`, `LCK-18`, `LCK-22`, `LCK-23`):** 1 metode pembayaran per transaksi (tanpa *split payment*) dari 5 metode resmi (`cash`, `debit`, `credit_card`, `transfer`, `qris_manual` non-tunai tanpa payment gateway; wajib dibedakan dari verifikasi otomatis gateway via `payment_verification_source = 'manual_cashier'` dan dilarang mengklaim verifikasi otomatis tanpa gateway valid); pajak POS nonaktif default `0%`, dikonfigurasi Owner pada **tingkat tenant** (bukan per produk) dengan mode `inclusive`/`exclusive`, dihitung backend; mendukung diskon per item & per transaksi. Cashier boleh membatalkan transaksi belum dibayar/selesai; ***void* transaksi sudah dibayar/selesai HANYA boleh disetujui Manager (tanpa fallback Owner)**. Retur & *exchange* masuk MVP (batas default 7 hari terkonfigurasi Owner; Cashier ajukan; Manager setujui/tolak; **Owner dapat menjadi approver cadangan/fallback khusus retur bila Manager tidak tersedia dan wajib tercatat di `audit_logs`**; *exchange* terhubung transaksi baru + selisih harga; barang gagal inspeksi dicatat `write_off` dan tidak masuk stok; refund tunai → tunai, non-tunai → metode asal atau keputusan Manager).
- **Inventory, Desimal, FEFO & Stok Negatif (`LCK-19`, `LCK-25`, `LCK-28`):** Batas keras database **`CHECK (quantity >= 0)`** tanpa konfigurasi override tenant; setiap perubahan stok wajib mencatat `inventory_movements` (dan `audit_logs` untuk penyesuaian); produk memiliki `allow_decimal_quantity` (default `false`, validasi backend & konsisten dengan `unit`); mendukung **batch dan tanggal kedaluwarsa** dengan prinsip **FEFO**; penyesuaian stok hanya oleh Owner atau Manager.
- **RBAC Ketat & Procurement (`LCK-20`, `LCK-26`, `HIGH-01`, `MED-02`):** Semua pembatasan ditegakkan backend. AI hanya memberikan rekomendasi PO; manusia membuat PO; PO wajib disetujui sebelum dikirim (Owner penuh, Manager sesuai batas delegasi Owner); edit PO disetujui wajib **persetujuan ulang**; pesan terkirim ≠ konfirmasi supplier. **Manager** boleh mengundang, mengubah data, menonaktifkan, dan mengaktifkan kembali akun **Cashier** (wajib `audit_logs`), tetapi **tidak boleh** mengelola akun Owner atau Manager lain dan **tidak boleh** menaikkan hak aksesnya sendiri. **Cashier** hanya boleh melihat transaksi **miliknya sendiri (`sales.cashier_id`)** (MVP tidak menggunakan fitur *cashier shift*), **dilarang melihat harga pembelian supplier** (akses tabel biaya sensitif wajib via backend Next.js, bukan Supabase Data API langsung), dan **tidak boleh menerima barang dari supplier** (penerimaan barang hanya Owner/Manager).
- **Mission Board, Action, Rekomendasi AI & Import (`LCK-24`, `LCK-29`, `LCK-31`):** Mission Board memakai 3 kolom UI (`Running`: `in_progress`; `Waiting`: `waiting_approval`, `pending`, `waiting_external`; `Completed`: `completed`) + arsip/filter terpisah untuk `failed` & `cancelled`. Penolakan (`rejected`) atau kedaluwarsa (`expired`) sebuah `mission_action` **tidak otomatis mengakhiri Mission** (Mission tetap di **Waiting** bila action pengganti memungkinkan, atau ditutup eksplisit oleh Owner/Manager dengan alasan & audit log). `ai_recommendations` memiliki kedaluwarsa default **7 hari**, status `cancelled` untuk rekomendasi `approved` yang dibatalkan sebelum konversi, dan terpisah dari status eksekusi `mission_actions`. Import CSV/XLSX menyediakan 3 template resmi, validasi + *dry-run preview*, dan *partial success* yang **idempotent** per baris dengan laporan error.
- **Status, Enum & Integrasi (`LCK-31`):** Gunakan `text` + constraint `CHECK` untuk seluruh status (bukan PostgreSQL `ENUM`), validasi transisi terpusat di backend, serta transaksi atomik + *row locking* (`FOR UPDATE`). Pada `purchase_orders`: Manager hanya membatalkan `draft`/`pending_approval`/`rejected`; pembatalan `approved`/`sent`/`confirmed` (belum ada penerimaan) & *short-close* parsial memerlukan Owner; barang boleh diterima saat `sent`. Pada `sales_returns`: alur `submitted → approved → inspected → completed`, bukti foto/video kemasan terbuka di **private Supabase Storage**, dan Owner fallback boleh menentukan metode refund alternatif (alasan + audit log). Pada `tenant_integrations`: pisahkan `is_enabled` dari status koneksi teknis; jangan pernah tampilkan secret WA di API response atau `audit_logs`.
- **AI, Cold Start, Gemini Integration & WhatsApp (`LCK-03`–`LCK-06`, `LCK-15`, `LCK-30`, `LCK-37`, `LCK-38`):** Integrasi AI memakai Gemini API server-side melalui adapter `@google/genai@3.12.0` (`GEMINI_DEFAULT_MODEL=gemini-3.8-flash` + `GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite`; larangan `-latest`/`-preview`/`-exp` di staging/prod; hilangkan `temperature`/`top_p`/`top_k` dan gunakan `ThinkingConfig` per-model capability profile; 5 `recommendation_type` & 5 `suggestedActionDraft`; token caps `8.000/1.500`, `12.000/2.048`, `16.000/4.096`; deadline `25s`/`75s`/`110s` & Unified Total Call Budget `2`/`3`/`3` termasuk maks `1` Zod retry; wajib `httpOptions.retryOptions.attempts = 1` & `automaticContinuation: false`; patuhi `Retry-After`; Zod `4.6.7` `.strict()` root & nested + native `z.toJSONSchema()`; larangan automatic Function Calling/Tool Execution ke DB/POS/PO/WhatsApp); backend menghitung metrik deterministik (termasuk rata-rata 7d & 30d serta *days of supply*) dengan aturan *cold start* (`<7d` fakta saja, `7–29d` kepercayaan rendah, `≥30d` lengkap); setiap tenant memakai akun WhatsApp Business Cloud API miliknya sendiri dengan webhook terverifikasi dan idempotent/deduplikasi.
- **Keamanan Autentikasi, API Request Control, Exact Pinning, & Object Storage (`LCK-21`, `LCK-36`, `LCK-38`, `LCK-39`):** MFA wajib untuk Owner dan System Administrator (opsional untuk Manager & Cashier); password minimum 12 karakter. Autentikasi tenant memakai **Pola A — Server-Managed `@supabase/ssr@0.12.7`** (`createServerClient` di Next.js `16.5.3` Route Handlers/Server Actions + `proxy.ts` [menggantikan `middleware.ts`, tanpa `export const runtime`, bukan satu-satunya lapisan auth/RBAC/tenant isolation], cookie `HttpOnly: true`, `Secure: true` non-dev, `SameSite: 'Lax'`, `Path: '/'`; **dilarang memakai `createBrowserClient`** untuk cookie auth). Terapkan pagination ketat (`limit` 1..100, signed opaque cursor `HMAC-SHA256` mutually exclusive dengan `page`), distributed rate limiting **Upstash Redis HTTP/REST** (`RL-00`–`RL-11` mencakup **100 endpoint** termasuk 3 REST presign upload endpoints; fail-open terbatas 5 safeguard hanya pada `RL-05` POS; Trusted IP tanpa mempercayai `X-Forwarded-For` mentah), batas upload (dokumen onboarding `PDF`/`JPEG`/`PNG` maks `10 MB/file`, maks `5 file`; `10 MB`/`10.000` baris CSV/XLSX; `10 MB` foto & `25 MB` video maks 3 file retur), **Supabase Storage 4 private buckets** (`onboarding-documents`, `return-evidence`, `data-imports`, `report-exports`, **0 public bucket**), upload `<= 6 MB` Standard PUT / `> 6 MB` TUS **`tus-js-client@4.3.1`** (`x-signature`), batas commit eksklusif **`now < quotaReleaseAt`**, immutable UUIDv4 paths, Disjoint Time-Epoch cleanup (0 external HTTP call di dalam transaksi PostgreSQL), retensi sementara (`_pending` `24 jam`, `report-exports` `24–72 jam`, `data-imports` `7–30 hari` terminal) vs legal `DBM-08`, CSRF `application/json`, CORS same-origin, CSP host eksak `.supabase.co` & `.storage.supabase.co`, serta baseline runtime exact pinning (`Node.js 24.24.0`, `npm@11.21.3`, `postgres@4.3.0`, exact pins tanpa `^`/`~`, seluruh dependency & perilaku runtime Storage/Redis **`BELUM DIUJI LIVE`** hingga acceptance gate scaffolding pada `TECH_SPEC.md` §16.1 lulus).

### 3.1 Batas Waktu Analisis AI

Default analisis penjualan AI menggunakan rolling 30 hari terakhir.

- Data penjualan yang lebih lama tetap disimpan untuk laporan dan kebutuhan historis.
- Jangan menghapus data lama hanya karena konteks analisis default menggunakan 30 hari.
- Jangan mengirim seluruh riwayat transaksi ke model AI secara otomatis.
- Backend harus menghitung metrik numerik dan menyiapkan ringkasan data yang relevan.
- AI digunakan untuk interpretasi, penjelasan, dan rekomendasi berdasarkan konteks yang diberikan.

## 4. Aturan Sebelum Menulis Kode

Sebelum mengubah kode:

1. Periksa struktur repository dan file konfigurasi yang relevan.
2. Baca dokumen proyek yang berhubungan dengan pekerjaan.
3. Identifikasi halaman, endpoint, tabel, komponen, dan alur yang terdampak.
4. Periksa apakah pola atau komponen serupa sudah tersedia.
5. Catat asumsi dan risiko yang belum terjawab.
6. Buat rencana implementasi singkat sebelum perubahan yang luas.

Jangan membuat ulang komponen atau sistem yang sudah ada hanya karena agent belum memeriksa repository.

Jangan mengubah dependency, framework, konfigurasi build, autentikasi, database, atau pola arsitektur tanpa alasan teknis yang jelas. Untuk perubahan berdampak besar, jelaskan alasan dan minta persetujuan terlebih dahulu.

## 5. Aturan Implementasi

### 5.1 Kesesuaian dengan Spesifikasi

- Implementasikan acceptance criteria yang relevan.
- Jangan menambahkan fitur di luar scope sebagai asumsi.
- Jangan mengganti istilah produk atau alur bisnis tanpa persetujuan.
- Jika spesifikasi belum cukup, gunakan asumsi sekecil mungkin dan dokumentasikan.
- Jangan membuat UI yang bergantung pada endpoint atau field yang belum disepakati tanpa menandainya sebagai mock atau kebutuhan yang belum tersedia.

### 5.2 Kualitas Kode

- Gunakan TypeScript secara konsisten.
- Utamakan tipe yang eksplisit pada batas sistem dan data penting.
- Hindari `any` kecuali benar-benar diperlukan dan diberi alasan.
- Pecah kode berdasarkan tanggung jawab, bukan membuat satu file raksasa.
- Gunakan nama variabel, fungsi, komponen, dan tipe yang deskriptif.
- Hindari duplikasi logika bisnis.
- Pisahkan presentasi UI dari akses data dan aturan bisnis.
- Tangani error secara eksplisit.
- Hapus kode, import, dan dependency yang tidak digunakan.
- Jangan meninggalkan placeholder, mock, atau TODO seolah-olah fitur sudah selesai.

### 5.3 Frontend

- Ikuti `UI_UX_GUIDELINE.md`.
- Gunakan komponen reusable dan design tokens.
- Sediakan loading, empty, error, success, dan disabled state sesuai kebutuhan.
- Validasi input untuk pengalaman pengguna, tetapi jangan mengandalkan validasi frontend sebagai keamanan.
- Jangan menyimpan secret API di browser.
- Jangan menaruh aturan otorisasi hanya pada kondisi tampilan atau route frontend.
- Jangan menggunakan data hardcoded sebagai data produksi.
- Pastikan tampilan responsif pada ukuran layar target.

### 5.4 Backend dan API

- Ikuti kontrak pada `API_SPEC.md`, termasuk standar kontrak DTO **TypeScript + Zod** bersama untuk seluruh endpoint (§2.5, `MED-03`) dan alur status penjualan `open` → `pending_payment` → `completed` (`MED-04`).
- Validasi semua input di server menggunakan Zod.
- Periksa autentikasi, tenant context, dan permission pada setiap operasi yang dilindungi; jangan berikan akses Supabase Data API langsung dari browser ke tabel yang mengandung kolom biaya sensitif (`purchase_price`, `unit_cost`, `unit_cost_snapshot` per `MED-02`).
- Gunakan status HTTP dan format error secara konsisten.
- Jangan mengembalikan field internal atau data sensitif yang tidak dibutuhkan client.
- Terapkan pagination ketat & signed cursor `HMAC-SHA256` (`API_SPEC.md` §6), distributed rate limiting Upstash Redis (`API_SPEC.md` §8.1), proteksi CSRF cookie, CORS same-origin, batas upload, serta security headers (`LCK-36`).
- Gunakan transaksi database ketika beberapa perubahan harus berhasil atau gagal sebagai satu kesatuan.
- Pertimbangkan retry, timeout, dan idempotency untuk operasi eksternal atau operasi yang dapat terulang.

### 5.5 Database

- Ikuti `DATABASE_SCHEMA.md`.
- Jangan mengubah skema secara manual di production.
- Gunakan migration yang dapat ditinjau dan dilacak.
- Pertahankan relasi, **composite foreign key `(tenant_id, <entity>_id)`**, unique constraint `(tenant_id, id)`, index (termasuk indeks FEFO pada `product_batches`), dan kebijakan RLS.
- Gunakan transaksi atomik melalui **Transactional PostgreSQL Driver + role `aibo_app` (`NOBYPASSRLS`) + `withTenantTransaction` (`SET LOCAL`) + `SELECT ... FOR UPDATE`** urutan deterministik (`LCK-35`, tanpa `SECURITY DEFINER` bisnis dan tanpa shortcut `service_role`) untuk checkout POS, void, penerimaan barang + batch, retur/exchange, dan penyesuaian stok.
- Pertahankan `inventory_movements` dan `audit_logs` sebagai *append-only*, gunakan deaktivasi (`is_active = false`) bukan hard-delete untuk entitas master yang terhubung histori, serta terapkan `ON DELETE RESTRICT` universal tanpa `ON DELETE CASCADE` (`LCK-34`).
- Jaga batas schema `platform` agar terpisah dari role `authenticated` tenant (`LCK-14`).
- Jangan menambahkan tabel cabang atau relasi cabang tanpa persetujuan.
- Hindari query berulang yang tidak perlu dan pengambilan seluruh data tanpa batas.
- Jangan menghapus atau mengubah data historis tanpa kebutuhan dan persetujuan yang jelas.

## 6. Multi-Tenant dan Otorisasi

Isolasi tenant adalah persyaratan inti, bukan fitur tambahan.

- Model membership telah dikunci: **1 akun = 1 tenant** tanpa *tenant switcher* (`LCK-13`), dan **1 tenant = 1 lokasi supermarket** (`LCK-12`).
- Ambil identitas pengguna dari sesi/token yang telah diverifikasi server.
- Tentukan tenant aktif melalui profil pengguna aktif (`profiles`) yang tervalidasi di server.
- Jangan mempercayai `tenant_id` atau `role` dari request browser.
- Terapkan Row Level Security (RLS) pada seluruh tabel tenant-owned sesuai `DATABASE_SCHEMA.md` §9.
- Periksa role, batas delegasi (`po_approval_limit`), dan permission di server untuk setiap aksi sensitif.
- Jangan memasukkan System Administrator ke tabel `profiles` atau memberinya akses otomatis ke data tenant (`LCK-14`); akses khusus hanya via break-glass teraudit.
- Pastikan query, mutation, export, file storage, background job, dan webhook tidak dapat membaca atau mengubah data tenant lain.
- Jangan menggunakan service-role credential di client.
- Tambahkan pengujian otomatis yang mencoba akses lintas tenant menggunakan minimal dua tenant berbeda.

## 7. Integrasi AI Gemini (`LCK-03`, `LCK-30`, `LCK-37`, `LCK-38`)

- Panggil Gemini dari server-side environment (di luar `withTenantTransaction` per `LCK-35`) melalui adapter `@google/genai@3.12.0` dengan env var `GEMINI_DEFAULT_MODEL=gemini-3.8-flash` & `GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite` (**dilarang** memakai `-latest`/`-preview`/`-exp` di staging/production).
- **Hilangkan** `temperature`, `top_p`, dan `top_k` untuk kedua model Gemini 3.x; gunakan `ThinkingConfig` (`thinkingLevel`) dengan **capability profile terpisah per model** (`gemini-3.8-flash` ∈ `{"low", "medium", "high"}` dan **dilarang `"minimal"`**; `gemini-3.5-flash-lite` ∈ `{"minimal", "low", "medium", "high"}`).
- Simpan API key di environment secret, bukan source code atau client bundle.
- Kirim hanya konteks bisnis minimum teragregasi (token caps exact: Chat `8.000` in / `1.500` out, Morning Brief `12.000` / `2.048`, Analysis `16.000` / `4.096`).
- Backend menghitung metrik deterministik seperti total penjualan, jumlah transaksi, indikator stok, rata-rata penjualan 7 hari & 30 hari, serta *days of supply* (`LCK-30`).
- Tegakkan aturan *cold start* (`LCK-30`): data `< 7` hari hanya tampilkan fakta (tanpa prediksi); `7–29` hari tampilkan prediksi dengan label kepercayaan rendah; `≥ 30` hari jalankan forecasting lengkap.
- Sertakan periode data, satuan, dan definisi metrik pada konteks yang dikirim ke AI; perlakukan seluruh data tenant sebagai *untrusted input* (delimiter bukan jaminan keamanan prompt injection).
- Gunakan hanya subset JSON Schema Gemini yang didukung (via native `z.toJSONSchema()` pada `zod@4.6.7`, tanpa `zod-to-json-schema`), validasi output dengan **Zod `.strict()` pada root dan seluruh nested object**, dan verifikasi silang `productIds`/`metricKeys` di backend; output gagal validasi **dilarang disimpan ke `ai_recommendations`**.
- Terapkan deadline total (`25s` Chat, `75s` Morning Brief, `110s` Analysis), Unified Total Call Budget (`2`/`3`/`3` termasuk maks `1` Zod retry), **wajib set `httpOptions.retryOptions.attempts = 1` dan `automaticContinuation: false`** pada setiap panggilan adapter (pahami bahwa `AbortSignal` tidak menjamin provider langsung menghentikan inferensi/tagihan), dan patuhi header `Retry-After` pada HTTP `429`.
- **Dilarang mengaktifkan automatic Function Calling / Tool Execution** ke database, POS, PO, atau WhatsApp pada MVP; jangan mengeksekusi instruksi atau kode dari output model.
- Batasi output pada 5 `recommendation_type` & 5 `suggestedActionDraft` allowlist (`LCK-37`), catat metadata analisis untuk audit tanpa secret, dan jangan mengklaim rekomendasi AI sebagai fakta yang sudah diverifikasi.

AI tidak boleh langsung menjalankan tindakan operasional yang memerlukan persetujuan. Agent harus mempertahankan alur rekomendasi → review → approval → eksekusi → monitoring.

## 8. Approval dan Eksekusi Tindakan

Untuk tindakan seperti pemesanan barang atau perubahan operasional lain yang berdampak:

1. Buat rekomendasi atau draft tindakan.
2. Simpan detail tindakan dan konteks pendukung.
3. Tampilkan ringkasan, dampak, dan risiko kepada pengguna.
4. Verifikasi permission pengguna yang menyetujui.
5. Simpan identitas approver, waktu, dan keputusan.
6. Jalankan tindakan hanya setelah approval valid.
7. Simpan hasil eksekusi dan statusnya.
8. Perbarui monitoring dan riwayat aktivitas.

Gunakan status yang eksplisit dan konsisten dengan state machine yang disepakati. Jangan menyamakan “request terkirim” dengan “supplier menyetujui” atau “aksi berhasil”.

Gunakan idempotency key atau mekanisme setara untuk mencegah duplikasi akibat retry. Jangan mengulang tindakan non-idempotent secara otomatis tanpa strategi aman.

## 9. Integrasi WhatsApp dan Supplier

- Setiap tenant menggunakan akun WhatsApp Business Cloud API miliknya sendiri (`LCK-15`).
- Simpan secret Meta App (`WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`) di server-side secret manager, dan simpan access token per tenant secara terenkripsi (`tenant_integration_secrets` / KMS) — jangan memakai satu env var global untuk multi-tenant production atau menyimpan token di kolom yang dapat dibaca client.
- Dukung `GET /api/v1/webhooks/whatsapp` (validasi constant-time `hub.verify_token`) dan `POST /api/v1/webhooks/whatsapp` (validasi signature HMAC-SHA256 `X-Hub-Signature-256` atas raw body).
- Validasi payload, lakukan deduplikasi pada `webhook_events`, dan petakan `external_account_id`/`phone_number_id` ke tenant yang tepat.
- Cocokkan pesan dengan tenant, supplier, dan purchase order yang benar.
- Jangan menganggap pesan terkirim sebagai persetujuan supplier (`LCK-06`, `LCK-20`).
- Simpan status komunikasi dan timestamp yang relevan.
- Tangani pesan duplikat, terlambat, tidak berurutan, atau tidak valid.
- Jangan mengirim pesan operasional tanpa PO yang telah disetujui secara internal dan otorisasi yang sesuai.
- Jangan menaruh nomor pribadi atau data sensitif ke log yang tidak perlu.

## 10. Keamanan dan Privasi

- Ikuti `docs/SECURITY.md`.
- Terapkan MFA wajib untuk Owner & System Administrator dan password minimum 12 karakter (`LCK-21`).
- Jangan commit `.env`, API key, access token, password, atau credential lain.
- Perbarui `.env.example` hanya dengan nama variabel dan placeholder, bukan secret asli.
- Jangan menonaktifkan RLS, autentikasi, validasi, atau proteksi CSRF untuk mengatasi error secara cepat.
- Jangan menampilkan stack trace atau detail internal kepada pengguna akhir.
- Hindari logging data pribadi, token, dan isi pesan sensitif.
- Terapkan prinsip least privilege.
- Jangan menjalankan perintah destruktif, menghapus database, atau mereset data tanpa persetujuan eksplisit.
- Jangan menjalankan migration destruktif tanpa menjelaskan dampak dan menyediakan rencana pemulihan.

## 11. Testing dan Verifikasi

Setiap perubahan harus diverifikasi sesuai tingkat risikonya.

Minimal:

- Jalankan lint atau pemeriksaan format yang tersedia.
- Jalankan type check.
- Jalankan test yang relevan.
- Jalankan build bila perubahan memengaruhi aplikasi atau konfigurasi build.
- Periksa perubahan migration dan query.
- Uji state UI yang terdampak.
- Uji permission dan isolasi tenant untuk endpoint/data yang sensitif.

Untuk fitur penting, tambahkan test pada:

- Akses tanpa autentikasi.
- Akses dengan role yang tidak berwenang.
- Akses lintas tenant.
- Input tidak valid.
- Data kosong.
- Error dari layanan eksternal.
- Retry atau request duplikat.
- Approval dan penolakan tindakan.

Jangan menyatakan test berhasil jika test belum dijalankan. Laporkan perintah yang dijalankan dan hasil aktualnya. Jika test tidak dapat dijalankan, jelaskan alasannya.

## 12. Git dan Perubahan File

- Periksa `git status` sebelum dan sesudah pekerjaan.
- Jangan menghapus perubahan pengguna yang sudah ada.
- Jangan melakukan force push, reset destruktif, atau menghapus branch tanpa persetujuan.
- Buat perubahan sekecil mungkin tetapi tetap lengkap.
- Jangan mengubah file yang tidak terkait.
- Jangan memasukkan file build, cache, secret, atau hasil sementara ke commit.
- Tinjau diff sebelum menyelesaikan pekerjaan.
- Jangan membuat commit atau push kecuali diminta atau alur kerja proyek secara eksplisit mengizinkannya.

## 13. Dokumentasi

Jika perubahan memengaruhi kontrak atau perilaku sistem, perbarui dokumen terkait.

Contoh:

- Perubahan kebutuhan atau scope → `PRD.md`.
- Perubahan stack atau batasan teknis → `TECH_SPEC.md`.
- Perubahan pembagian komponen → architecture document.
- Perubahan tabel atau relasi → `DATABASE_SCHEMA.md`.
- Perubahan endpoint atau payload → `API_SPEC.md`.
- Perubahan pola UI → `UI_UX_GUIDELINE.md`.
- Perubahan keamanan → `SECURITY.md`.
- Perubahan deployment → `DEPLOYMENT.md`.

Jangan membiarkan dokumentasi menyatakan perilaku yang berbeda dari implementasi.

## 14. Alur Kerja Agent

Untuk setiap task:

### Tahap A — Pahami

- Baca task dan dokumen yang relevan.
- Periksa implementasi yang sudah ada.
- Identifikasi dependensi dan risiko.
- Catat asumsi atau konflik.

### Tahap B — Rencanakan

- Jelaskan file yang akan dibuat atau diubah.
- Jelaskan pendekatan implementasi.
- Sebutkan migration, endpoint, atau komponen yang terdampak.
- Minta persetujuan jika perubahan mengubah scope, arsitektur, keamanan, atau data secara signifikan.

### Tahap C — Implementasikan

- Kerjakan sesuai rencana.
- Ikuti pola repository yang sudah ada.
- Hindari perubahan yang tidak terkait.
- Jangan menandai fitur mock sebagai selesai.

### Tahap D — Verifikasi

- Jalankan pemeriksaan dan test relevan.
- Periksa diff.
- Perbaiki regresi yang ditemukan.
- Catat hal yang belum dapat diverifikasi.

### Tahap E — Laporkan

Gunakan format laporan:

**Ringkasan**
- Apa yang dibuat atau diubah.

**File terdampak**
- Daftar file dan tujuan perubahannya.

**Verifikasi**
- Perintah test/lint/typecheck/build yang dijalankan.
- Hasil aktual setiap pemeriksaan.

**Catatan**
- Asumsi, risiko, keterbatasan, dan pekerjaan lanjutan.

Jangan menyatakan pekerjaan selesai jika acceptance criteria belum terpenuhi atau verifikasi penting belum dilakukan.

## 15. Larangan Utama

AI coding agent tidak boleh:

- Mengubah scope produk atau keputusan bisnis/teknis terkunci (`LCK-01`–`LCK-39`) tanpa persetujuan Owner.
- Menggunakan `createBrowserClient` untuk mengakses atau mengelola cookie autentikasi, memakai konvensi usang `middleware.ts` atau menaruh `export const runtime` pada `proxy.ts` Next.js 16 (atau menjadikan `proxy.ts` satu-satunya lapisan auth/RBAC/tenant isolation), menggunakan in-memory rate limiter untuk staging/production multi-instance, mempercayai `X-Forwarded-For` mentah dari client, atau menerima `page` dan `cursor` secara bersamaan (`LCK-36`, `LCK-38`).
- Menggunakan alias model `-latest`/`-preview`/`-exp` di staging/production, membiarkan auto-retry (`httpOptions.retryOptions.attempts > 1`) atau `automaticContinuation: true` default pada `@google/genai@3.12.0` aktif, mengirim `temperature`/`top_p`/`top_k` pada Gemini 3.x atau `thinkingLevel: "minimal"` pada `gemini-3.8-flash`, menambahkan `zod-to-json-schema` bersama `zod@4.6.7`, memanggil Gemini di dalam transaksi DB, mengaktifkan automatic Function Calling/Tool Execution ke database/POS/PO/WhatsApp pada MVP, atau menyimpan output AI yang gagal validasi Zod `.strict()` ke `ai_recommendations` (`LCK-37`, `LCK-38`).
- Membuat public bucket di Supabase Storage, memberi policy `INSERT`/`UPDATE`/`DELETE` pada `storage.objects` kepada `anon`/`authenticated`, memakai batas commit `now <= quotaReleaseAt` (wajib eksklusif **`now < quotaReleaseAt`**), menjalankan panggilan HTTP eksternal (termasuk Storage `move`/`remove`) di dalam transaksi PostgreSQL, mengandalkan Redis heartbeat atau `AbortController` sebagai satu-satunya jaminan keselamatan cleanup, melakukan `DELETE` SQL langsung pada `storage.objects` (wajib via Storage API `remove()`), menghapus objek yang masih direferensikan `business_documents` (`active` maupun `superseded`), atau mengarang durasi legal retention untuk `return-evidence`/`onboarding-documents` (`DBM-08`) (`LCK-39`).
- Menggunakan range semver `^`/`~` pada `package.json` untuk dependency terkunci (termasuk `tus-js-client@4.3.1`), memakai lockfile ganda selain `package-lock.json`, mengganti `postgres@4.3.0` tanpa bukti ketidakcocokan konkret, atau menyatakan dependency/build/Storage/Redis telah teruji live sebelum seluruh acceptance gate scaffolding (`TECH_SPEC.md` §16.1) benar-benar dijalankan dan lulus (`LCK-38`, `LCK-39`).
- Menggunakan PostgreSQL `ENUM` untuk status tabel bisnis (gunakan `text` + `CHECK` per `LCK-31`), mengakhiri `missions` secara otomatis saat `mission_action` ditolak/kedaluwarsa, menyamakan status `ai_recommendations` dengan status eksekusi `mission_actions`, menyamakan `tenant_integrations.is_enabled` dengan status koneksi, atau membiarkan Manager membatalkan PO berstatus `approved`/`sent`/`confirmed` (`LCK-31`).
- Menambahkan fitur multi-cabang (`LCK-12`) atau *tenant switcher* / multi-tenant membership (`LCK-13`).
- Menjadikan System Administrator sebagai role tenant atau memberinya akses otomatis ke data tenant (`LCK-14`).
- Menambahkan *split payment* pada POS, mengklaim pencatatan `qris_manual` telah diverifikasi otomatis payment gateway (`LCK-22`), membiarkan Cashier melakukan *void* transaksi terbayar, atau memberikan kewenangan fallback kepada Owner untuk *void* transaksi yang sudah berhasil dibayar (`LCK-17`, `LCK-23`).
- Menampilkan atau mengembalikan harga pembelian supplier (`purchase_price`/`unit_cost`/`unit_cost_snapshot`) kepada Cashier, membuka akses browser langsung melalui Supabase Data API ke tabel biaya sensitif (`MED-02`), memberi Cashier kewenangan menerima barang dari supplier, mengizinkan Cashier melihat transaksi di luar `sales.cashier_id` miliknya sendiri, menambahkan fitur/tabel `cashier_shifts` pada MVP (`HIGH-01`), atau mengizinkan Manager mengelola akun Owner/Manager lain maupun menaikkan hak aksesnya sendiri (`LCK-26`).
- Mengurangi stok aktif untuk kedua kalinya pada barang retur gagal inspeksi (`sales_return_items.disposition = 'write_off'` per `MED-01`), atau mengurangi stok pada transaksi `open`/`pending_payment` sebelum status menjadi `completed` (`MED-04`).
- Membiarkan stok menjadi negatif, menambahkan konfigurasi tenant untuk mengizinkan stok negatif, mengubah saldo stok tanpa `inventory_movements`, atau mengabaikan FEFO untuk produk ber-batch/kedaluwarsa (`LCK-19`, `LCK-28`).
- Membiarkan AI membuat/mengirim PO otomatis, menghasilkan prediksi saat data `< 7` hari (`LCK-30`), mengeksekusi tindakan operasional tanpa approval, atau melewati persetujuan ulang saat PO disetujui diubah (`LCK-20`).
- Menghapus data historis untuk membatasi konteks AI 30 hari atau langsung menghapus data tenant saat subscription berakhir (`LCK-07`, `LCK-16`).
- Mengirim seluruh riwayat transaksi ke Gemini secara default.
- Mempercayai `tenant_id` atau `role` dari client tanpa validasi server.
- Menonaktifkan RLS atau kontrol keamanan demi membuat fitur cepat berjalan.
- Menaruh secret (termasuk token WhatsApp per tenant) di frontend, repository, atau env var global tunggal untuk multi-tenant production.
- Mengklaim test, build, atau deployment berhasil tanpa menjalankannya.
- Mengganti stack atau dependency utama tanpa alasan dan persetujuan.
- Mengarang endpoint, tabel, field, atau aturan bisnis yang belum disepakati.
- Menghapus perubahan pengguna atau menjalankan operasi destruktif tanpa izin.

## 16. Definition of Done

Sebuah task dapat dianggap selesai jika:

- [ ] Implementasi sesuai task dan dokumen acuan.
- [ ] Tidak ada perubahan scope tanpa persetujuan.
- [ ] Otorisasi dan isolasi tenant tetap terjaga.
- [ ] Validasi input dan error handling tersedia.
- [ ] Loading, empty, error, dan success state UI ditangani bila relevan.
- [ ] Test yang relevan ditambahkan atau diperbarui.
- [ ] Lint, type check, test, dan build yang relevan telah dijalankan atau keterbatasannya dilaporkan.
- [ ] Tidak ada secret atau data sensitif yang masuk ke repository/log.
- [ ] Dokumentasi diperbarui bila kontrak atau perilaku berubah.
- [ ] Diff telah ditinjau.
- [ ] Laporan akhir menjelaskan hasil dan hal yang belum selesai.

---

## 17. Catatan Status Dokumen

Dokumen ini telah diselaraskan dengan `drafts/DECISION_LOG_DRAFT.md` (`LCK-01`–`LCK-39`), `docs/SECURITY.md`, `docs/DEPLOYMENT.md`, serta seluruh spesifikasi teknis AIBO lainnya. Sisa keputusan terbuka pada `DECISION_LOG_DRAFT.md` tidak boleh diasumsikan sebagai keputusan bisnis final oleh AI coding agent tanpa persetujuan Owner.
