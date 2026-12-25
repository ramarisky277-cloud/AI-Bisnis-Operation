# AIBO — Technical Specification

**Status:** Baseline v1.0 *(Pra-Implementasi; syarat OPEN wajib sebelum coding tercatat di `drafts/DECISION_LOG_DRAFT.md`)*  
**Product:** AIBO — Artificial Intelligence Bisnis Operasional

## 1. Tujuan dokumen

Dokumen ini menetapkan pilihan teknologi awal, tanggung jawab komponen, dan prinsip implementasi teknis AIBO. Dokumen ini menjadi acuan tim pengembang. Detail yang belum diputuskan ditandai sebagai keputusan terbuka dan tidak boleh dianggap final.

## 2. Technology stack

| Area | Teknologi | Tanggung jawab |
|---|---|---|
| Frontend | Next.js | Antarmuka web dan routing aplikasi |
| Language | TypeScript | Type safety pada frontend dan backend |
| Styling | Tailwind CSS | Sistem styling dan layout UI |
| Backend | Next.js server-side / Route Handlers | API, validasi, business logic, dan integrasi |
| Database | PostgreSQL | Penyimpanan data relasional |
| Backend platform | Supabase | Database hosting, API platform, dan **Supabase Storage (4 private buckets, 0 public bucket per `LCK-39`)** |
| Authentication | Supabase Auth untuk pengguna tenant; autentikasi terpisah untuk System Administrator | Autentikasi dengan batas identitas dan sesi yang terpisah |
| Authorization | Role checks + PostgreSQL RLS | Pembatasan akses berdasarkan tenant, role, dan permission |
| AI provider | Gemini API | Analisis dan pembuatan rekomendasi berbasis konteks |
| Supplier messaging | WhatsApp Business Cloud API | Komunikasi dengan supplier |

**Baseline Runtime & Exact Dependency Versions (`INF-01` / `LCK-38` & addendum `INF-02` / `LCK-39` — seluruhnya berstatus `BELUM DIUJI LIVE` hingga lulus acceptance gate scaffolding):**
- **Runtime & Package Manager:** Node.js exact pin **`24.24.0`** (`.nvmrc` & `.node-version`; `engines.node: ">=24.24.0 <25.0.0"`), npm exact pin **`packageManager: "npm@11.21.3"`** (`engines.npm: ">=11.21.3 <12.0.0"`), `package-lock.json` tunggal, `.npmrc` (`save-exact=true`, `engine-strict=true`), CI/CD wajib `npm ci`.
- **Exact Dependency Pins (tanpa `^` / `~`):** `next@16.5.3` (App Router, menggunakan **`proxy.ts`** tanpa `export const runtime` config — bukan `middleware.ts`), `react@19.3.1`, `react-dom@19.3.1`, `typescript@5.9.3`, `tailwindcss@4.3.5`, `@tailwindcss/postcss@4.3.5`, **`@google/genai@3.12.0`**, `zod@4.6.7` (native `z.toJSONSchema()`, tanpa `zod-to-json-schema`), **`postgres@4.3.0`** (`LCK-35`), `@supabase/supabase-js@2.121.0`, `@supabase/ssr@0.12.7`, `@upstash/ratelimit@2.2.4`, `@upstash/redis@1.41.1`, `papaparse@5.7.2` (`@types/papaparse@5.5.3`), `exceljs@4.4.0`, serta addendum exact pin **`tus-js-client@4.3.1`** (MIT, untuk resumable upload `> 6 MB` via `x-signature` per `LCK-39`, tanpa mengubah 15 dependency utama yang telah ditetapkan pada LCK-38). Layanan hosting final tetap dikunci di `INF-03`.

## 3. Gambaran arsitektur

AIBO menggunakan aplikasi web berbasis Next.js. Browser berkomunikasi dengan server-side Next.js untuk operasi yang membutuhkan otorisasi atau akses data sensitif. Server mengakses PostgreSQL melalui Supabase, memanggil Gemini API untuk analisis AI, dan berkomunikasi dengan WhatsApp Business Cloud API untuk pesan supplier.

```mermaid
flowchart TD
    subgraph TENANT["Tenant Application"]
        U[Owner / Manager / Cashier] --> FE[Next.js Web App]
        FE --> BE[Next.js Server-side]
        BE --> AUTH[Supabase Auth]
        BE --> DB[("Tenant Operational Data - Logical")]
    end

    subgraph PLATFORM["Platform Administration"]
        SA[System Administrator] --> AFE[Admin Interface]
        AFE --> ABE[Admin Backend]
        ABE --> AAUTH[Separate Admin Auth]
        ABE --> ADB[("Platform Admin Data - Logical")]
    end

    BE --> AI[Gemini API]
    BE --> WA[WhatsApp Business Cloud API]
    WA --> WH[Webhook Endpoint]
    WH --> BE

    ABE -.->|Controlled break-glass access| DB
```

> **Catatan Batas Data:** Pemisahan `Tenant Operational Data` dan `Platform Admin Data` pada diagram menunjukkan batas identitas, akses, dan skema logis (mis. schema `public` + RLS vs schema `platform` dalam PostgreSQL Supabase), **bukan** keharusan untuk memisahkan database fisik atau project Supabase (lihat §15 #3 dan `AIBO_ARCHITECTURE_Draft_v1.0.md` §4.4).

Autentikasi pengguna tenant dan System Administrator harus memiliki batas identitas dan sesi yang terpisah. System Administrator tidak menjadi anggota tenant dan tidak memperoleh akses otomatis ke data operasional tenant.

Akses administratif terhadap data tenant hanya dapat dilakukan melalui mekanisme break-glass yang memiliki alasan, batas waktu, otorisasi, dan audit trail.

## 4. Frontend

Frontend menggunakan Next.js, TypeScript, dan Tailwind CSS.

Tanggung jawab:
- Menyediakan halaman Dashboard, Inventory, Kasir, Sales, Missions, Reports, dan Settings.
- Menampilkan data sesuai role pengguna.
- Menyediakan form dan interaksi untuk transaksi serta persetujuan rekomendasi AI.
- Melakukan validasi input dasar untuk pengalaman pengguna.

Frontend bukan batas keamanan. Semua validasi otorisasi, tenant access, dan business rules wajib diperiksa kembali di server.

## 5. Backend dan API

Backend awal menggunakan kemampuan server-side Next.js dan Route Handlers.

Tanggung jawab:
- Memvalidasi sesi pengguna dan input request menggunakan **TypeScript + Zod** sebagai standar kontrak DTO bersama untuk seluruh endpoint (`API_SPEC.md` §2.5, `MED-03`).
- Menentukan tenant dan role berdasarkan identitas yang terautentikasi.
- Menjalankan business logic dan proyeksi respons berdasarkan role (termasuk menyaring kolom biaya sensitif `purchase_price`, `unit_cost`, dan `unit_cost_snapshot` dari `Cashier`; perlindungan ditegakkan hingga level database melalui pencabutan Data API grants `REVOKE ALL` atas 7 tabel biaya/procurement dari `anon`/`authenticated` per `MED-02` & `LCK-33`, bukan hanya projection Next.js atau UI).
- Validasi transisi status dipusatkan di backend (`assertValidTransition`) berdasarkan matriks transisi terkunci (`LCK-31`, `DATABASE_SCHEMA.md`, `API_SPEC.md`).
- Seluruh kolom status di PostgreSQL menggunakan tipe `text` dengan constraint `CHECK` (bukan PostgreSQL `ENUM`, `LCK-31`).
- Mengakses database.
- Memanggil Gemini API dan WhatsApp API.
- Mencatat audit log untuk tindakan penting.

Jangan mempercayai `tenant_id`, `role`, harga, total transaksi, atau status persetujuan yang dikirim langsung oleh browser. Nilai tersebut harus ditentukan atau diverifikasi oleh server.

## 6. Database dan multi-tenancy

Database menggunakan PostgreSQL melalui Supabase.

Prinsip:
- Setiap supermarket direpresentasikan sebagai satu `tenant`.
- Setiap tenant merepresentasikan satu lokasi supermarket.
- Pengelolaan multi-cabang tidak termasuk ruang lingkup rancangan saat ini.
- Tabel yang menyimpan data tenant harus memiliki relasi tenant yang jelas.
- Row Level Security (`ENABLE` + `FORCE ROW LEVEL SECURITY`) harus aktif pada seluruh tabel tenant-owned dengan helper function tanpa parameter `public.current_tenant_id()` dan `public.current_user_role()` (`SECURITY DEFINER`, `SET search_path = public, pg_temp`, *fail-closed* `NULL`, `EXECUTE` hanya untuk `authenticated` per `DATABASE_SCHEMA.md` §9 & `LCK-33`).
- Pemeriksaan akses di server tetap diperlukan meskipun RLS aktif.
- Foreign key komposit `(tenant_id, <entity>_id)` dan 18 parent `UNIQUE (tenant_id, id)` wajib mencegah relasi data lintas tenant pada seluruh tabel tenant-owned (termasuk `data_imports`, `report_exports`, dan `subscription_payments` → `tenant_subscriptions` per `HIGH-02`, `LCK-32`).
- **Data API Grants & Kolom Biaya Sensitif (`MED-02`, `LCK-33`):** `REVOKE ALL` diterapkan bagi `anon` pada seluruh 41 tabel, `REVOKE USAGE ON SCHEMA platform` dari `PUBLIC`/`anon`/`authenticated`, dan `REVOKE ALL` bagi `authenticated` atas 7 tabel biaya/procurement (`products`, `product_batches`, `sale_items`, `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items`), 6 tabel server-only (`Tier C`), serta 5 tabel append-only/integrasi/billing; seluruh akses kolom biaya sensitif wajib melalui jalur backend Next.js terotorisasi (dan *safe view* `security_invoker = true` tanpa kolom biaya bila diperlukan untuk query POS), sementara RLS tetap aktif sebagai lapisan tambahan.
- Satu akun pengguna hanya dapat terikat pada satu tenant.
- Setiap pengguna tenant memiliki satu `tenant_id`.
- Tenant tidak menyediakan fitur berpindah tenant atau memilih tenant setelah login.
- System Administrator menggunakan identitas terpisah dan tidak memiliki `tenant_id` sebagai anggota tenant.
- Calon Owner mendaftar melalui formulir publik; dokumen bisnis diperiksa AIBO (mendukung alur revisi dan pengajuan ulang dokumen); tenant dibuat/diaktifkan setelah aplikasi disetujui dan pembayaran berhasil diverifikasi oleh backend; Owner wajib melakukan verifikasi email; token undangan staf berlaku **72 jam** (`LCK-27`).
- Data aplikasi pendaftaran beserta dokumen bisnis harus dapat disimpan sebelum tenant operasional dibuat.
- Subscription menggunakan paket `Basic`, `Pro`, dan `Enterprise` dengan *grace period* pembayaran **7 hari**. Upgrade dan downgrade mengikuti kebijakan subscription yang ditetapkan, dan data tenant tidak langsung dihapus ketika subscription berakhir.
- Database menegakkan batas mutlak `CHECK (quantity >= 0)` pada stok tanpa konfigurasi override tenant (`LCK-28`).

Skema tabel rinci didefinisikan pada `DATABASE_SCHEMA.md`.

## 7. Authentication dan authorization

Supabase Auth digunakan untuk autentikasi pengguna tenant dengan **Pola A — Server-Managed Authentication (`@supabase/ssr@0.12.7`, `LCK-36`, `LCK-38`)**: login, logout, MFA verification, dan session refresh dikelola melalui Next.js Route Handlers / Server Actions dan **`proxy.ts`** (Next.js 16 — menggantikan `middleware.ts`, tanpa `runtime` config, dan bukan satu-satunya lapisan auth/RBAC/tenant isolation) memakai `createServerClient`, dengan cookie sesi **`HttpOnly: true`**, **`Secure: true`** (staging/production), **`SameSite: 'Lax'`**, **`Path: '/'`**. **Dilarang menggunakan `createBrowserClient`** untuk mengakses atau mengelola cookie autentikasi; browser mengakses seluruh data melalui `/api/v1/*`.

System Administrator menggunakan sistem identitas dan autentikasi terpisah dari pengguna tenant. Pemisahan ini harus berlaku pada sesi, proses autentikasi, dan batas otorisasi.

### 7.1 Tenant roles

Role pengguna tenant terdiri dari:

- `owner`: pengelolaan penuh tenant, konfigurasi bisnis & pajak tingkat tenant, pengguna, laporan, penerimaan barang, persetujuan PO penuh, serta approver cadangan (*fallback*) khusus pengembalian barang (*retur/exchange*) dengan audit log wajib bila Manager tidak tersedia (**tidak** memiliki fallback untuk void transaksi terbayar per `LCK-23`).
- `manager`: pengelolaan operasional, inventory, penerimaan barang, procurement/PO sesuai batas delegasi Owner, pengelolaan akun `Cashier` (mengundang, mengubah data sesuai kewenangan, menonaktifkan, dan mengaktifkan kembali akun `Cashier` tanpa menyentuh Owner/Manager lain atau menaikkan hak akses sendiri), laporan, missions, persetujuan retur/exchange, serta persetujuan **eksklusif** untuk void transaksi sudah dibayar/selesai (`LCK-23`, `LCK-26`).
- `cashier`: fungsi POS, melihat produk/stok dasar (**tanpa harga pembelian supplier**), mengajukan retur, melihat **hanya riwayat transaksi miliknya sendiri (`sales.cashier_id`)** (MVP tidak menggunakan fitur cashier shift per `HIGH-01`), dan mengerjakan mission yang ditugaskan. Cashier **tidak** memiliki kewenangan menerima barang dari supplier (`LCK-26`).

Role `admin` tidak termasuk dalam role tenant.

### 7.2 System Administrator

System Administrator merupakan administrator platform AIBO, bukan pengguna operasional tenant.

Ketentuan:

- Menggunakan identitas dan autentikasi terpisah.
- Mengelola aplikasi pendaftaran, tenant, subscription, konfigurasi platform, dan dukungan.
- Tidak memiliki akses otomatis terhadap data operasional tenant.
- Akses khusus terhadap data tenant harus menggunakan mekanisme break-glass.
- Setiap akses break-glass wajib memiliki alasan, otorisasi, batas waktu, dan audit trail.

### 7.3 Authorization

- Authorization wajib diperiksa di backend pada setiap request dan tindakan sensitif.
- Tenant ID harus ditentukan berdasarkan sesi pengguna yang terautentikasi, bukan input client.
- Role dan permission tidak boleh dipercaya jika dikirim langsung oleh browser.
- RLS wajib diterapkan pada tabel tenant-owned.
- Permission harus mengikuti prinsip least privilege dan RBAC granular.
- Owner tidak dapat mengambil alih kewenangan keamanan platform.
- Manager boleh mengundang, mengubah data, menonaktifkan, dan mengaktifkan kembali akun Cashier sesuai kewenangannya, tetapi **tidak dapat mengelola atau mengubah akun Owner maupun Manager lain**, dan **tidak dapat menaikkan hak aksesnya sendiri** (`LCK-26`).
- Perubahan role, permission, dan status akun wajib dicatat dalam `audit_logs`.

### 7.4 Authentication security

- MFA wajib untuk Owner dan System Administrator.
- MFA opsional untuk Manager dan Cashier.
- Password minimum 12 karakter.
- Session harus dapat berakhir dan dicabut.
- Login dari perangkat baru dan aktivitas berisiko harus dapat memicu verifikasi tambahan.
- Pemulihan akun harus menggunakan metode yang telah diverifikasi.

## 8. Integrasi AI — Gemini API

Gemini digunakan untuk menganalisis ringkasan data bisnis dan menghasilkan rekomendasi.

Prinsip implementasi:
1. Backend mengambil data yang diperlukan dari database.
2. Backend menghitung metrik numerik seperti total penjualan, tren, dan indikator stok.
3. Backend membentuk ringkasan konteks yang relevan.
4. Backend mengirim konteks terpilih ke Gemini.
5. Output AI divalidasi dan disimpan sebagai rekomendasi.
6. Pengguna berwenang meninjau dan menyetujui atau menolak tindakan.
7. Tindakan yang disetujui dieksekusi melalui backend dan hasilnya dipantau.

Default periode analisis penjualan AI adalah rolling 30 hari terakhir. Data yang lebih lama tetap disimpan untuk laporan historis. Jangan mengirim seluruh riwayat transaksi tanpa kebutuhan yang jelas.

**Forecasting deterministik & cold start (`LCK-30`):**
- Backend menghitung secara deterministik rata-rata penjualan 7 hari, rata-rata penjualan 30 hari, serta *days of supply*.
- Data `< 7` hari: hanya tampilkan fakta, belum memberikan prediksi.
- Data `7–29` hari: prediksi dapat ditampilkan dengan label kepercayaan rendah (*low confidence*).
- Data `≥ 30` hari: forecasting menggunakan analisis lebih lengkap.
- Gemini hanya bertugas melakukan interpretasi, rekomendasi, dan penyusunan draft tindakan (tetap mematuhi *Data Before AI* dan *Human in the Loop*).

**Spesifikasi Integrasi Gemini (`AIB-01` / `LCK-37` & `INF-01` / `LCK-38`):**
- **Exact Stable Model IDs & Capability Profile (`LCK-38`):** Gunakan SDK **`@google/genai@3.12.0`** dengan **`GEMINI_DEFAULT_MODEL=gemini-3.8-flash`** dan **`GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite`** melalui adapter server-side; **dilarang** memakai alias dinamis `-latest`, `-preview`, atau `-exp` di staging/production. Adapter wajib memisahkan konfigurasi berdasarkan *capability profile* tiap model: **hilangkan `temperature`, `top_p`, dan `top_k`** untuk kedua model Gemini 3.x dan gunakan **`ThinkingConfig` (`thinkingLevel`)** — `gemini-3.8-flash` hanya `{"low", "medium", "high"}` (melarang `"minimal"`), sedangkan `gemini-3.5-flash-lite` mendukung `{"minimal", "low", "medium", "high"}`.
- **Batas Token & Konteks per Request (`LCK-37`):**
  - `POST /ai/chat`: maks **`8.000`** input / **`1.500`** output token (pertanyaan maks `1.000` char, histori maks `8` turn).
  - `morning_brief`: maks **`12.000`** input / **`2.048`** output token (maks `5` rekomendasi).
  - `POST /ai/analyses` (`sales_analysis`, `inventory_analysis`, `business_profiling`): maks **`16.000`** input / **`4.096`** output token (maks `10` rekomendasi, agregasi Top-50 produk rolling 30 hari).
- **Deadline Total, Timeout, `AbortSignal`, & Unified Retry Budget (Di Luar Transaksi DB per `LCK-35`):**
  - `POST /ai/chat`: deadline total **`25 dtk`** (`10 dtk`/attempt; abort jika sisa `< 4 dtk`; **Unified Total Call Budget: maks `2` panggilan**). *(Batas timeout hosting Next.js terhadap deadline `25 dtk` diverifikasi pada `INF-03`.)*
  - `morning_brief`: deadline total **`75 dtk`** (`20 dtk`/attempt; abort jika sisa `< 10 dtk`; **Unified Total Call Budget: maks `3` panggilan**). *(Dieksekusi melalui queue/worker pada `INF-04`.)*
  - `POST /ai/analyses`: deadline total **`110 dtk`** (`30 dtk`/attempt; abort jika sisa `< 10 dtk`; **Unified Total Call Budget: maks `3` panggilan**). *(Dieksekusi asynchronous melalui queue/worker pada `INF-04`.)*
  - **Aturan Retry, `automaticContinuation`, `AbortSignal`, & `429` (`LCK-37`, `LCK-38`):** Maks **`1` corrective Zod retry termasuk di dalam total budget** (tidak ditumpuk di atas transient retry); setiap panggilan adapter wajib menyetel **`httpOptions: { retryOptions: { attempts: 1 }, timeout: attemptTimeoutMs }`** dan **`config: { automaticContinuation: false, abortSignal }`** agar auto-retry & continuation tersembunyi SDK nonaktif penuh (`1` panggilan adapter = tepat `1` HTTP request). Catatan: `AbortSignal` memutus penungguan di sisi AIBO namun **tidak menjamin** provider langsung menghentikan inferensi atau biaya. Untuk HTTP `429`, wajib patuhi header `Retry-After` (`actualWait = max(retryAfterMs, exponentialBackoff + fullJitter)`) dan abort bila melampaui sisa deadline. Fallback ke `GEMINI_FALLBACK_MODEL` hanya untuk `502`/`503`/`504` atau `429` per-model saat sisa deadline cukup; hentikan segera (0 retry, 0 fallback) untuk `401`/`403`, `429` account/billing quota exhausted, `400`, atau safety block.
- **Structured Output & Larangan Eksekusi Langsung:** Gunakan native Gemini `responseMimeType: 'application/json'` + `responseJsonSchema: z.toJSONSchema(schema)` (Zod `4.6.7`, hanya **subset JSON Schema yang didukung provider**, tanpa `z.record`/`oneOf`/`allOf`/`not`/`z.tuple`/regex rumit), dilanjutkan validasi server-side **Zod `.strict()` pada root dan seluruh nested object** + verifikasi silang `productIds`/`metricKeys`/cold start. **Automatic Function Calling / Tool Execution ke database, POS, PO, dan WhatsApp dilarang mutlak pada MVP.** Output gagal validasi dilarang disimpan ke `ai_recommendations`.
- **Allowlist Resmi MVP:** `recommendation_type` ∈ `{restock_order, stock_check, expiry_alert, price_review, slow_moving_alert}`; `suggestedActionDraft.actionType` ∈ `{create_po_draft, schedule_stock_opname, review_expiring_batch, review_product_price, review_slow_moving}`.

Gemini API key hanya boleh berada di server-side environment/secret manager. Output AI harus diperlakukan sebagai masukan tidak tepercaya dan tidak boleh langsung menjalankan operasi database.

## 9. Integrasi WhatsApp

Supplier messaging menggunakan WhatsApp Business Cloud API (Meta). Setiap tenant menggunakan akun WhatsApp Business miliknya sendiri dengan konfigurasi dan kredensial terisolasi per tenant (`LCK-15`).

Backend bertanggung jawab untuk:
- Membuat pesan berdasarkan Purchase Order yang telah disetujui secara internal sesuai batas kewenangan (Owner penuh; Manager sesuai delegasi; perubahan PO disetujui wajib persetujuan ulang).
- Memastikan integrasi WhatsApp tenant aktif (`tenant_integrations.is_enabled = true AND status = 'connected'`, terpisah antara aktivasi fitur dan status koneksi teknis per `LCK-31`) sebelum mengirim pesan.
- Mengirim pesan melalui API provider menggunakan kredensial akun WhatsApp milik tenant terkait; PO berpindah ke status `sent` hanya setelah Meta API mengembalikan `provider_message_id`.
- Mencatat ID pesan dan status pengiriman tanpa pernah menampilkan secret WhatsApp pada API response maupun `audit_logs`.
- Mendukung verifikasi webhook (`GET /api/v1/webhooks/whatsapp`) dan penerimaan event (`POST /api/v1/webhooks/whatsapp`) dengan validasi signature HMAC-SHA256 (`X-Hub-Signature-256`).
- Melakukan deduplikasi dan idempotency event webhook sebelum diproses.
- Menghubungkan balasan dengan tenant, supplier, dan purchase order yang benar.

Pesan berhasil dikirim tidak sama dengan supplier menyetujui pesanan. Balasan supplier perlu diproses sebagai peristiwa terpisah dan status pesanan hanya diperbarui setelah validasi.

Token WhatsApp per tenant disimpan secara terenkripsi di server-side/secret storage (tidak pernah di kolom yang dapat dibaca client atau dikirim ke browser). Secret tingkat Meta App (`WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`) disimpan di server-side environment/secret manager.

## 10. Background processing

Beberapa proses berpotensi berjalan di luar request pengguna, misalnya:
- Pembuatan Morning Brief terjadwal.
- Analisis AI berkala.
- Pemantauan Missions.
- Pemrosesan webhook WhatsApp.
- Retry untuk operasi integrasi yang gagal.

Teknologi queue, scheduler, dan worker belum diputuskan. Jangan menjalankan pekerjaan panjang atau retry tanpa batas di dalam request web biasa.

## 11. Keamanan

Persyaratan minimum:
- HTTPS untuk seluruh akses aplikasi.
- Secret API hanya tersedia di server.
- RLS pada tabel tenant-owned.
- Server-side authorization untuk setiap operasi sensitif.
- Validasi input di server.
- Audit log untuk perubahan penting dan tindakan AI.
- Distributed rate limiting multi-instance menggunakan **Upstash Redis HTTP/REST** (`RL-00`–`RL-11` mencakup seluruh **100 endpoint** pada `API_SPEC.md` §8.1; endpoint terautentikasi menerapkan dimensi limit sesuai profilnya seperti `user`, `tenant`, dan `concurrency`, dengan `RL-09` memakai `tenant` + `concurrency`; fail-open terbatas 5 safeguard hanya untuk `RL-05` POS; fail-closed `503` untuk **85 endpoint** sensitif/publik/presign/AI/import/admin; Trusted IP dari proxy terpercaya per `INF-03`, bukan `X-Forwarded-For` mentah per `LCK-36`, `LCK-39`).
- Proteksi CSRF (`SameSite=Lax` + `HttpOnly` + `Origin`/`Referer`/`Sec-Fetch-Site` + `Content-Type: application/json`), CORS default same-origin (tanpa wildcard `*`, tanpa `DELETE`), pagination ketat + signed cursor `HMAC-SHA256`, batas upload (dokumen onboarding `PDF`/`JPEG`/`PNG` maks `10 MB/file`, maks `5 file`; CSV/XLSX `10 MB`/`10.000` baris; `10 MB` foto & `25 MB` video maks 3 file retur), serta Security Headers (CSP `connect-src` host eksak `https://<project-ref>.supabase.co` & `https://<project-ref>.storage.supabase.co`) & `Cache-Control: no-store, private` melalui **`proxy.ts`** (Next.js 16, tanpa `runtime` config) / `next.config` (`LCK-36`, `LCK-38`, `LCK-39`).
- **Object Storage (`INF-02` / `LCK-39` — seluruh perilaku runtime `BELUM DIUJI LIVE`):** **Supabase Storage** dengan **4 private buckets** (`onboarding-documents`, `return-evidence`, `data-imports`, `report-exports`) dan **0 public bucket**. Upload via 3 REST presign endpoints (`<= 6 MB` Standard PUT `upsert: false`; `> 6 MB` TUS **`tus-js-client@4.3.1`** via `x-signature`), state machine Redis Lua atomik (`issued → committing → promoted → consumed | rejected`, TTL `>= 2,5 jam`), **batas commit eksklusif ketat `now < quotaReleaseAt`** (`2 jam 10 mnt`, konsisten dengan pelepasan kuota Redis `ZSET`), immutable UUIDv4 object paths, **Disjoint Time-Epoch Separation** (`<= 2h30m` batas commit/retry vs `>= 24h` syarat usia cleanup — tanpa mengandalkan Redis heartbeat/`AbortController` sebagai satu-satunya jaminan keselamatan), **0 external HTTP call di dalam transaksi PostgreSQL (`LCK-35`)**, cleanup hanya via Supabase Storage API `remove()` untuk objek tidak direferensikan `business_documents` (`active`+`superseded`) yang memenuhi syarat usia (`_pending` `24 jam`, `report-exports` `24–72 jam`, `data-imports` `7–30 hari` terminal; `return-evidence` & `onboarding-documents` mengikuti legal retention `DBM-08`), Storage RLS `0 INSERT/UPDATE/DELETE` bagi `anon`/`authenticated` + `SELECT` RLS (`can_access_return_evidence` `SET search_path = ''`), AV/CAPTCHA ditunda pre-production, serta kuota/egress video dievaluasi di `PBR-12`.
- Verifikasi webhook sesuai spesifikasi provider.
- Idempotency untuk operasi yang dapat terulang, seperti pembuatan pesanan atau pencatatan pergerakan stok.
- Hindari menyimpan secret atau data sensitif di log.

## 12. Reliability dan konsistensi data

- Operasi yang mengubah beberapa tabel wajib menggunakan transaksi database atomik melalui **Transactional PostgreSQL Driver dari backend Next.js** (terhubung ke **Supabase Supavisor Transaction Pooling** port `6543`, TLS `sslmode=require`, `prepare: false`) memakai role khusus **`aibo_app` (`NOSUPERUSER`, `NOBYPASSRLS`)** + wrapper `withTenantTransaction` (`SET LOCAL` konteks sesi Supabase Auth terverifikasi, `lock_timeout = '5s'`, `statement_timeout = '15s'`, `SELECT ... FOR UPDATE` dengan urutan lock deterministik, tanpa `SECURITY DEFINER` bisnis dan tanpa shortcut `service_role` per `LCK-35`). Panggilan HTTP eksternal (Meta WhatsApp, Google Gemini, dan **Supabase Storage API `move`/`remove`/verifikasi objek** per `LCK-39`) **dilarang dilakukan di dalam transaksi DB terbuka** (gunakan pola dua fase / *Validate → Idempotent Move → All-or-Nothing DB Commit*).
- Checkout mengikuti alur status terkontrol (`POST /sales` berstatus `open` → `PATCH /sales/{id}` saat terbuka → `POST /sales/{id}/pay` memindahkan ke `pending_payment` lalu `completed` setelah pembayaran valid; pengurangan stok & batch FEFO dilakukan **secara atomik hanya saat `completed`**; transaksi belum selesai tidak dianggap lunas dan tidak mengurangi stok per `MED-04`), 1 metode pembayaran (`cash`, `debit`, `credit_card`, `transfer`, `qris_manual` non-tunai dengan `payment_verification_source = 'manual_cashier'` yang dibedakan dari verifikasi otomatis payment gateway per `LCK-22`), pajak tingkat tenant default 0% mode `inclusive`/`exclusive` dihitung backend, diskon item/transaksi, validasi `allow_decimal_quantity`, pembatalan/void (void transaksi terbayar **eksklusif Manager**, tanpa fallback Owner), penerimaan barang (Owner/Manager, diizinkan sejak PO berstatus `sent` tanpa menunggu konfirmasi WA supplier, serta mekanisme *short-close* oleh Owner dengan alasan & audit log tanpa status baru per `LCK-31`), retur/exchange (alur `submitted → approved → inspected → completed`, 7 hari kalender terkonfigurasi, bukti foto/video kemasan terbuka di **private Supabase Storage** + struk + alasan, fallback Owner termasuk metode refund alternatif wajib alasan & audit, tautan transaksi baru + selisih harga, inspeksi dengan `sales_return_items.disposition = 'write_off'` tanpa pengurangan stok ganda per `MED-01`), dan penyesuaian stok (Owner/Manager, tercatat di `inventory_movements` + `audit_logs`) harus menjaga konsistensi saldo stok, alokasi **batch/expiry/FEFO**, serta histori pergerakan.
- Stok **tidak boleh negatif** (`CHECK (quantity >= 0)` mutlak di database tanpa konfigurasi override tenant per `LCK-28`); transaksi POS dan penerimaan barang tidak boleh menghasilkan stok negatif.
- Import CSV/XLSX menyediakan 3 template resmi, validasi pra-import, *dry-run preview*, dan pemrosesan *partial success* yang **idempotent per baris** (savepoint per baris + kunci idempotensi deterministik agar retry tidak menduplikasi pergerakan stok) dengan laporan baris gagal (`LCK-29`, `LCK-31`).
- Rekomendasi AI (`ai_recommendations`) memiliki masa kedaluwarsa default **7 hari** bila tidak ditinjau serta status `cancelled` untuk rekomendasi `approved` yang dibatalkan sebelum konversi, dan terpisah dari status eksekusi `mission_actions`. Penolakan (`rejected`) atau kedaluwarsa (`expired`) sebuah `mission_action` tidak otomatis mengakhiri `missions` — Mission tetap di **Waiting** bila action pengganti memungkinkan, atau ditutup eksplisit oleh Owner/Manager dengan alasan & audit log (`LCK-31`).
- Perubahan terhadap Purchase Order yang telah disetujui wajib mengembalikan status ke persetujuan ulang dan mencatat revisi.
- Status proses AI, pesan supplier, purchase order, dan mission harus disimpan agar proses dapat dilanjutkan atau diperiksa.
- Retry integrasi harus aman terhadap duplikasi melalui `idempotency_key` dan deduplikasi `webhook_events`.
- Kegagalan layanan eksternal tidak boleh menyebabkan status internal berpura-pura sukses.

## 13. Environment dan konfigurasi

Gunakan environment terpisah untuk development, staging, dan production.

Contoh nama variabel environment (nilai rahasia tidak boleh dimasukkan ke repository):

```env
# Application
NODE_ENV=development
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Database Transactional Pooler (Dedicated NOBYPASSRLS backend role `aibo_app`, Supavisor port 6543, TLS required — LCK-35)
DATABASE_URL=

# Gemini (Exact stable model IDs per LCK-38; larangan alias -latest/-preview/-exp)
GEMINI_API_KEY=
GEMINI_DEFAULT_MODEL=gemini-3.8-flash
GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite

# WhatsApp Business Cloud API (Platform-level Meta App secrets; kredensial akun per tenant disimpan terenkripsi server-side)
WHATSAPP_WEBHOOK_VERIFY_TOKEN=
WHATSAPP_APP_SECRET=

# Optional dev/test single-tenant fallback (JANGAN gunakan untuk multi-tenant production)
# WHATSAPP_ACCESS_TOKEN=
# WHATSAPP_PHONE_NUMBER_ID=
# WHATSAPP_BUSINESS_ACCOUNT_ID=

# Server-side encryption key untuk token integrasi per tenant (atau gunakan Vault/KMS)
INTEGRATION_ENCRYPTION_KEY=

# Distributed Rate Limiting & Request Control (Upstash Redis HTTP/REST + Signed Cursor — LCK-36)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
CURSOR_SIGNING_SECRET=
ALLOWED_CORS_ORIGINS=

# Background Jobs
CRON_SECRET=
```

`DATABASE_URL` (kredensial role `aibo_app` `NOBYPASSRLS`), `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `INTEGRATION_ENCRYPTION_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `CURSOR_SIGNING_SECRET`, dan `CRON_SECRET` hanya boleh digunakan di server-side. Karena setiap tenant menggunakan akun WhatsApp Business miliknya sendiri (`LCK-15`), `access_token`, `phone_number_id`, dan `business_account_id` milik tenant disimpan terenkripsi per tenant di server-side storage/KMS, bukan satu variabel global production.

Jangan memberi prefix `NEXT_PUBLIC_` pada credential atau secret. Variabel dengan prefix `NEXT_PUBLIC_` dapat terekspos ke browser.

- Jangan menyimpan credential asli di repository.
- Gunakan `.env.example` sebagai template tanpa nilai rahasia.
- Gunakan secret management dari hosting provider untuk production.
- Validasi environment variables saat aplikasi dijalankan.
- Aplikasi harus gagal secara jelas apabila konfigurasi wajib tidak tersedia.

## 14. Struktur proyek awal

Struktur berikut merupakan usulan awal dan dapat disesuaikan saat implementasi:

```text
AIBO/
├── docs/
│   ├── AI_AGENT_GUIDELINE.md
│   ├── AIBO_ARCHITECTURE_Draft_v1.0.md
│   ├── API_SPEC.md
│   ├── DATABASE_SCHEMA.md
│   ├── DEPLOYMENT.md
│   ├── PRD.md
│   ├── SECURITY.md
│   ├── TECH_SPEC.md
│   └── UI_UX_GUIDELINE.md
└── drafts/
    └── DECISION_LOG_DRAFT.md
```

## 15. Keputusan implementasi teknis yang belum ditetapkan

Keputusan berikut merupakan detail implementasi yang perlu ditetapkan sebelum atau selama tahap pembangunan. Keputusan bisnis yang sudah dikunci dalam Decision Log tidak boleh dibuka kembali tanpa proses perubahan keputusan.

1. Platform hosting frontend/backend dan strategi deployment untuk development, staging, dan production (`INF-03`; versi runtime & exact dependency pins sudah `LOCKED` di `LCK-38` — berstatus `BELUM DIUJI LIVE` hingga lulus acceptance gate scaffolding).
3. Implementasi autentikasi System Administrator yang terpisah dari autentikasi pengguna tenant. Pemisahan batas identitas dan sesi wajib, tetapi tidak otomatis mengharuskan penggunaan project atau database Supabase terpisah.
4. Teknologi dan arsitektur queue, scheduler, serta background worker (`INF-04`).
5. Strategi pengelolaan secret dan environment, termasuk pemilihan secret manager/KMS untuk kredensial integrasi per tenant (`INF-05`).
6. *(Sudah `LOCKED` di `LCK-39` / `INF-02`: Supabase Storage 4 private buckets, 0 public bucket, +3 REST presign endpoints [total 100], `tus-js-client@4.3.1`, `now < quotaReleaseAt`, & Disjoint Time-Epoch cleanup — sisa retensi legal di `DBM-08`, kuota/egress di `PBR-12`, AV/CAPTCHA di pre-production.)*
7. Strategi backup, restore, monitoring, logging, alerting, serta pengujian pemulihan (`INF-05`, `INF-06`).
8. Detail implementasi RPO dan RTO sesuai kebutuhan operasional (`INF-06`).
9. Batas penggunaan AI per paket, allowlist field prompt & retensi, serta jadwal Morning Brief (`AIB-03`, `AIB-04`; spesifikasi model/token/timeout/retry/Zod structured output sudah `LOCKED` di `LCK-37` dan metode forecasting & cold start sudah `LOCKED` di `LCK-30`).
10. Detail teknis onboarding akun WhatsApp Business Cloud API per tenant, verifikasi webhook, idempotensi, dan mekanisme retry (`PBR-08`, `INF-04`).
11. Strategi pengujian otomatis, termasuk unit test, integration test, authorization test, RLS test, dan end-to-end test.


## 16. Kriteria kesiapan implementasi

Sebelum pengembangan fitur utama dimulai, kriteria berikut wajib dipenuhi:

### 16.1 Fondasi teknis
- Stack teknologi, exact runtime pin (Node.js 24.24.0, npm@11.21.3), dan exact dependency pins (LCK-38 + addendum tus-js-client@4.3.1 per LCK-39) telah ditetapkan. Seluruh kelompok acceptance gate scaffolding masih berstatus BELUM DIUJI LIVE dan wajib dijalankan sebelum pengembangan fitur operasional dimulai: (1) npm ci/tsc --noEmit/next build dengan proxy.ts, (2) Gemini live contract smoke test kedua model, (3) DB/Auth driver postgres@4.3.0 + @supabase/ssr@0.12.7 + 18 RLS tests RLS-T01–RLS-T18, serta (4) Upstash Redis, parsing file, dan Supabase Storage live tests STG-T01–STG-T10.
- Struktur proyek dan standar coding telah ditentukan.
- Skema database dan migration telah direview.
- Kontrak API, format respons, dan format error telah didokumentasikan.

### 16.2 Keamanan dan authorization
- RLS diterapkan pada seluruh tabel tenant-owned sesuai spesifikasi `DBM-02` (`LCK-33`) dan pencabutan Data API grants telah diterapkan.
- Authorization backend diuji untuk setiap role dan tindakan sensitif.
- Suite automated RLS & tenant isolation tests minimal 2 tenant (`RLS-T01`–`RLS-T18` pada `DATABASE_SCHEMA.md` §9) telah **dieksekusi dan lulus 100%** pada database Supabase sebelum fitur operasional dibangun.
- Autentikasi pengguna tenant dan System Administrator memiliki batas identitas serta sesi yang terpisah.
- Mekanisme break-glass memiliki kontrol otorisasi dan audit trail.
- Secret dipastikan tidak terekspos ke browser, repository, maupun log.

### 16.3 Integritas proses dan data
- Alur persetujuan untuk tindakan operasional telah ditetapkan.
- Idempotency diterapkan pada operasi yang berisiko menghasilkan duplikasi.
- Transaksi database dan pencatatan audit diuji untuk operasi kritis.
- Mekanisme validasi input dan penanganan kegagalan telah ditentukan.

### 16.4 Integrasi dan background processing
- Integrasi Gemini memiliki validasi output, batas penggunaan, dan penanganan kegagalan.
- Webhook WhatsApp memiliki verifikasi, deduplikasi, dan mekanisme retry.
- Queue, scheduler, dan background worker memiliki rancangan implementasi.
- Proses eksternal tidak boleh menyebabkan transaksi operasional utama kehilangan integritas.

### 16.5 Reliability dan testing
- Strategi backup dan restore telah ditentukan.
- Monitoring, logging, dan alerting telah dirancang.
- Unit test, integration test, authorization test, RLS test, dan end-to-end test direncanakan.
- Pengujian pemulihan data dilakukan sebelum production release.

Dokumen ini merupakan spesifikasi teknis awal. Perubahan arsitektur, stack, atau keputusan implementasi wajib dicatat dan diselaraskan dengan PRD, AIBO Architecture, Database Schema, API Specification, Security, dan Deployment.
