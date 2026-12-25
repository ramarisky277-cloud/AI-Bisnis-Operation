# AIBO — API Specification

**Status:** Baseline v1.0 *(Pra-Implementasi; syarat OPEN wajib sebelum coding tercatat di `drafts/DECISION_LOG_DRAFT.md`)*  
**Product:** AIBO — Artificial Intelligence Bisnis Operasional  
**Backend:** Next.js Server-side / Route Handlers  
**Database:** PostgreSQL via Supabase

> Dokumen ini merupakan baseline kontrak API AIBO yang diselaraskan dengan `LCK-01`–`LCK-39` (termasuk `DBM-01`–`DBM-06`, `API-03`, `AIB-01`, `INF-01`, dan `INF-02` dengan total **100 endpoint**), `PRD.md`, `DATABASE_SCHEMA.md`, dan remediation Final Audit. Endpoint di bawah adalah spesifikasi kontrak (belum diimplementasikan); **0 item `OPEN` wajib sebelum coding tersisa** (18 item `OPEN` `Boleh Ditunda` tercatat di `drafts/DECISION_LOG_DRAFT.md`).

## 1. Tujuan dan prinsip

API menjadi jalur resmi untuk membaca dan mengubah data AIBO. Browser tidak boleh mengakses operasi sensitif dengan melewati business logic backend.

Prinsip:
- Gunakan REST API dengan prefix `/api/v1`.
- Gunakan JSON untuk seluruh request dan response `/api/v1/*`; transfer file biner dilakukan langsung ke private Supabase Storage melalui Signed Upload URL (`<= 6 MB` Standard PUT; `> 6 MB` TUS `tus-js-client@4.3.1` via `x-signature` per `LCK-39`).
- Autentikasi menggunakan sesi Supabase Auth.
- Tenant aktif ditentukan dari sesi dan profil pengguna di server, bukan dipercaya dari `tenant_id` yang dikirim client.
- Otorisasi role diperiksa pada setiap operasi.
- RLS tetap aktif sebagai lapisan perlindungan database.
- Operasi yang mengubah beberapa tabel harus konsisten dan transaksional.
- Operasi yang dapat diulang harus mendukung idempotency.
- Secret Gemini dan WhatsApp hanya digunakan server-side.

## 2. Konvensi umum

### 2.1 Base path

```text
/api/v1
```

### 2.2 Format response sukses

Response tunggal:

```json
{
  "data": {
    "id": "uuid",
    "name": "Contoh"
  }
}
```

Response daftar:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0,
    "hasNextPage": false,
    "hasPrevPage": false,
    "nextCursor": null
  }
}
```

*(Field `nextCursor` hanya digunakan pada mode cursor untuk 4 endpoint stream append-only di §6; dalam mode cursor, `page`/`total`/`totalPages` bernilai `null`.)*

Untuk operasi asynchronous, API dapat mengembalikan `202 Accepted` dengan ID proses yang dapat dipantau.

### 2.3 Format response error

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data yang dikirim tidak valid.",
    "details": [
      {
        "field": "name",
        "message": "Nama wajib diisi."
      }
    ],
    "requestId": "request-id"
  }
}
```

Jangan mengirim stack trace, query SQL, token, atau detail internal sensitif ke client.

### 2.4 HTTP status

| Status | Penggunaan |
|---|---|
| `200 OK` | Request berhasil |
| `201 Created` | Resource berhasil dibuat |
| `202 Accepted` | Proses diterima dan berjalan asynchronous |
| `204 No Content` | Berhasil tanpa response body |
| `400 Bad Request` | Request tidak valid secara umum |
| `401 Unauthorized` | Belum login atau sesi tidak valid |
| `403 Forbidden` | Tidak memiliki izin |
| `404 Not Found` | Resource tidak ditemukan atau tidak dapat diakses |
| `409 Conflict` | Konflik status, duplikasi, atau idempotency |
| `422 Unprocessable Entity` | Validasi business rule gagal |
| `429 Too Many Requests` | Batas request terlampaui |
| `500 Internal Server Error` | Kesalahan internal |
| `502 Bad Gateway` | Provider eksternal gagal merespons |
| `503 Service Unavailable` | Layanan sementara tidak tersedia |

### 2.5 Standar Kontrak DTO API (TypeScript & Zod — `MED-03`)

Seluruh endpoint pada §4 menggunakan **TypeScript + Zod** sebagai standar kontrak DTO bersama antara frontend dan backend:

1. **Cakupan penuh:** Setiap endpoint (seluruh **100 endpoint** pada §4) wajib memiliki definisi schema Zod untuk `request` (path params, query params, dan request body) serta `response` (sukses `data`/`meta` dan format error §2.3).
2. **Spesifikasi request:** Setiap schema request mendefinisikan nama field (camelCase), tipe data, sifat wajib/opsional, rentang/presisi angka (termasuk validasi `allow_decimal_quantity`), panjang string, dan allowlist nilai (`status`, `sort`, `order`, `paymentMethod`).
3. **Spesifikasi response & proyeksi keamanan:** Setiap schema response mendefinisikan struktur data yang dikembalikan secara eksplisit; untuk tabel yang mengandung kolom biaya sensitif (`purchase_price`, `unit_cost`, `unit_cost_snapshot`), wajib tersedia DTO terpisah tanpa kolom biaya tersebut untuk role `Cashier` (`MED-02`). Secret WhatsApp tidak boleh muncul dalam response API mana pun maupun `audit_logs` (`LCK-31`).
4. **Validasi wajib di backend:** Setiap Route Handler wajib mem-parse dan memvalidasi input menggunakan Zod di server sebelum menjalankan business logic, termasuk validasi transisi status terpusat (`LCK-31`).
5. **Single source of truth & organisasi schema:** Schema DTO dikelompokkan per domain pada direktori kontrak bersama (mis. `src/contracts/<domain>.schema.ts`: `applications`, `auth`, `uploads`, `onboarding`, `dashboard`, `notifications`, `inventory`, `sales`, `returns`, `purchasing`, `analytics`, `ai`, `missions`, `reports`, `settings`, `webhooks`) agar tipe TypeScript di-infer langsung (`z.infer<...>`) oleh frontend dan backend.
6. **Efisiensi dokumentasi:** §5 mendokumentasikan perilaku, aturan bisnis, dan contoh kunci untuk alur utama; contoh JSON panjang untuk seluruh 100 endpoint tidak perlu diduplikasi di dokumen ini selama setiap endpoint diturunkan ke schema DTO Zod sebelum coding handler terkait.

## 3. Autentikasi, tenant, dan otorisasi

### 3.1 Autentikasi (Server-Managed `@supabase/ssr` — `LCK-36`, `LCK-38`)

Gunakan **Supabase Auth** dengan **Pola A (Server-Managed Authentication menggunakan `@supabase/ssr@0.12.7`)**:
- Seluruh alur autentikasi (`login`, `logout`, `MFA verification`, dan `session refresh`) dikelola melalui **Next.js Route Handlers / Server Actions** dan **`proxy.ts`** (konvensi Next.js 16 menggantikan `middleware.ts`, tanpa `runtime` config, dan bukan satu-satunya lapisan auth/RBAC/tenant isolation) menggunakan **`createServerClient`**.
- Cookie sesi autentikasi wajib memakai atribut **`HttpOnly: true`**, **`Secure: true`** pada staging/production, **`SameSite: 'Lax'`**, dan **`Path: '/'`**.
- **Dilarang menggunakan `createBrowserClient`** untuk mengakses atau mengelola cookie autentikasi di browser.
- Browser mengakses seluruh data operasional secara eksklusif melalui `/api/v1/*` (tidak mengakses PostgREST Data API langsung per `LCK-33`), dan request ke endpoint privat membawa cookie sesi `HttpOnly` yang tervalidasi di server. Route aplikasi menyediakan `GET /api/v1/me` untuk membaca profil, tenant, role, dan status subscription.

### 3.2 Tenant context

Server melakukan langkah berikut pada setiap request privat:
1. Validasi sesi pengguna.
2. Ambil profil pengguna dari sumber tepercaya.
3. Pastikan profil aktif.
4. Ambil `tenant_id` dan role dari profil/keanggotaan.
5. Jalankan query dengan pembatasan tenant.
6. Terapkan RLS sebagai lapisan perlindungan tambahan.

Client tidak boleh menentukan tenant aktif hanya dengan mengirim UUID pada body atau query string.

### 3.3 Matriks izin RBAC (Ditegakkan Backend)

Matriks berikut mencerminkan kebijakan RBAC ketat yang **sudah dikunci hingga `LCK-31` (`LCK-14`, `LCK-17`–`LCK-20`, `LCK-23`, `LCK-26`, `LCK-31`)**. Seluruh pembatasan wajib ditegakkan di backend (termasuk *field projection* untuk menyembunyikan harga pembelian supplier dari Cashier), bukan hanya melalui tampilan UI.

| Modul/aksi | Owner | Manager | Cashier |
|---|---:|---:|---:|
| Dashboard dan laporan | Baca | Baca | **Tidak** *(hanya ringkasan transaksi kasir miliknya sendiri bila disediakan)* |
| Lihat produk, stok & batch/expiry | Ya | Ya | Ya (**hanya via backend Next.js**; backend menyaring kolom biaya sensitif `purchase_price`/`unit_cost` per `LCK-26` & `MED-02`) |
| Lihat harga pembelian supplier | Ya | Ya | **Tidak** (`LCK-26`, `MED-02`) |
| Kelola produk, kategori & batch | Ya | Ya | **Tidak** |
| Penyesuaian stok (`adjustment`) | Ya | Ya | **Tidak** (`LCK-19`, `LCK-28`) |
| Transaksi kasir (1 metode bayar, pajak tenant, diskon) | Ya | Ya | Ya |
| Lihat riwayat transaksi (`GET /sales`) | Semua transaksi tenant | Semua transaksi tenant | **Hanya transaksi miliknya sendiri (`sales.cashier_id = auth.uid()`)** (`LCK-26`, `LCK-32`; **MVP tanpa cashier shift**) |
| Batal transaksi belum dibayar/selesai | Ya | Ya | **Ya** (tanpa persetujuan Manager, `LCK-17`) |
| **Void transaksi sudah dibayar/selesai** | **Pantau saja (TIDAK ada fallback)** (`LCK-23`) | **Setujui/Tolak (Eksklusif)** (`LCK-17`, `LCK-23`) | Ajukan saja (**tidak** boleh void sendiri) |
| Penerimaan barang dari supplier (`goods_receipts`) | **Ya** | **Ya** | **Tidak** (`LCK-26`) |
| **Retur & *exchange* produk** | **Pantau + Approver cadangan (fallback wajib audit log jika Manager tidak tersedia)** (`LCK-23`) | **Setujui/Tolak (Utama)** (`LCK-18`) | **Ajukan saja** (`LCK-18`) |
| Inspeksi barang retur & catat `write_off` | Ya | Ya | **Tidak** |
| Refund non-tunai metode alternatif | Pantau + **Tentukan saat bertindak sebagai fallback approver Manager** (wajib alasan & audit log per `LCK-31`) | **Setujui/Tentukan** (`LCK-18`) | **Tidak** |
| Lihat sales analytics | Ya | Ya | **Tidak** |
| Buat/review rekomendasi AI & AI Chat | Ya | Ya | **Tidak** |
| Buat Purchase Order (draft manusia) | Ya | Ya | **Tidak** |
| Setujui Purchase Order | **Penuh** (`LCK-20`) | **Sesuai batas delegasi Owner (`po_approval_limit`)** (`LCK-20`, `LCK-26`) | **Tidak** |
| Batalkan Purchase Order (`draft`/`pending_approval`/`rejected`) | Ya | Ya (`LCK-31`) | **Tidak** |
| Batalkan Purchase Order (`approved`/`sent`/`confirmed` tanpa barang diterima) & *short-close* PO | **Ya (Eksklusif; wajib alasan & audit log per `LCK-31`)** | **Tidak** | **Tidak** |
| Kelola supplier | Ya | Ya | **Tidak** |
| Kelola pengguna tenant (undangan berlaku 72 jam) | Ya (penuh) | **Hanya akun Cashier** (undang, ubah data, nonaktifkan/aktifkan kembali); **dilarang** mengelola Owner/Manager lain atau menaikkan hak akses sendiri; wajib `audit_logs` (`LCK-26`) | **Tidak** |
| Pengaturan bisnis, pajak tenant, batas retur, & delegasi | Ya | **Tidak** | **Tidak** |
| Pengaturan integrasi WhatsApp tenant | Ya | **Tidak** | **Tidak** |
| Lihat subscription & status grace period | Ya | Baca terbatas | **Tidak** |

`System Administrator` platform **bukan** role operasional tenant (`LCK-14`). Ia menggunakan identitas, sesi, dan antarmuka backend yang terpisah serta tidak otomatis memiliki akses ke data operasional tenant (hanya melalui mekanisme *break-glass* berizin, beralasan, berbatas waktu, dan diaudit).

## 4. Endpoint map

Semua endpoint di bawah berada di bawah `/api/v1`.

| Area | Method | Endpoint | Auth / Role | Fungsi |
|---|---|---|---|---|
| Health | GET | `/health` | Publik | Health check layanan (tanpa data sensitif) |
| Applications | POST | `/applications/uploads/presign` | Publik (rate-limited Trusted IP) | Menerbitkan `uploadSessionId`, `uploadSessionToken`, & Signed Upload URL ke `onboarding-documents` (`_pending/intake/...`; `PDF`/`JPEG`/`PNG` maks `10 MB`, maks `5 file` per `LCK-39`) |
| Applications | POST | `/applications` | Publik (rate-limited) | Mengajukan pendaftaran tenant baru & mempromosikan `documentUploadIds[]` dokumen bisnis sebelum tenant dibuat; menerbitkan token akses aplikasi (`LCK-27`, `LOW-03`, `LCK-39`) |
| Applications | GET | `/applications/{id}` | Publik (token akses aplikasi valid) | Memeriksa status pendaftaran aplikasi tanpa akses ke dokumen bisnis maupun data operasional tenant (`LOW-03`) |
| Applications | POST | `/applications/{id}/uploads/presign` | Publik (token akses aplikasi valid) | Menerbitkan Signed Upload URL ke `onboarding-documents` (`_pending/resubmit/{id}/...`) saat status `revision_requested` (`LCK-39`) |
| Applications | POST | `/applications/{id}/resubmit` | Publik (token akses aplikasi valid) | Mempromosikan `documentUploadIds[]` & mengajukan revisi ulang dokumen bisnis bila berstatus `revision_requested` (`LCK-27`, `LCK-39`) |
| Uploads | POST | `/uploads/presign` | Privat (Owner, Manager, Cashier*) | Menerbitkan Signed Upload URL (`upsert: false`, Standard `<= 6 MB` / TUS `> 6 MB`) ke `_pending/` pada `return-evidence` (*semua role*) atau `data-imports` (*Owner/Manager saja*) + tracking kuota Redis `ZSET` (`LCK-39`) |
| Session | GET | `/me` | Privat (semua) | Profil, tenant, role, dan status subscription |
| Onboarding | POST | `/onboarding` | Owner | Melengkapi profil bisnis & `setupMode` setelah tenant diaktifkan |
| Onboarding | GET | `/onboarding/imports/templates/{type}` | Owner, Manager | Mengunduh 1 dari 3 template resmi CSV/XLSX (`products`, `suppliers`, `sales_history`) (`LCK-29`) |
| Onboarding | POST | `/onboarding/imports/preview` | Owner, Manager | Mengunggah file, memvalidasi sebelum import, & menghasilkan *dry-run preview* (`LCK-29`) |
| Onboarding | POST | `/onboarding/imports/{id}/commit` | Owner, Manager | Memproses baris valid dari preview secara idempotent (*partial success*, `202 Accepted`, `LCK-29`, `LCK-31`) |
| Onboarding | POST | `/onboarding/imports/{id}/cancel` | Owner, Manager | Membatalkan sesi import sebelum diproses (`uploaded`/`preview_ready` → `cancelled`, `LCK-31`) |
| Onboarding | GET | `/onboarding/imports/{id}` | Owner, Manager | Melihat status, ringkasan baris valid/gagal, dan hasil impor |
| Onboarding | GET | `/onboarding/imports/{id}/errors` | Owner, Manager | Memeriksa atau mengunduh laporan baris gagal beserta alasan kegagalannya (`LCK-29`) |
| Dashboard | GET | `/dashboard/overview` | Owner, Manager | KPI dan ringkasan dashboard (deterministik backend) |
| Dashboard | GET | `/dashboard/brief` | Owner, Manager | Today's Brief / Morning Brief |
| Dashboard | GET | `/dashboard/alerts` | Owner, Manager | Peringatan stok rendah, expiry, dan operasional |
| Notifications | GET | `/notifications` | Privat (semua) | Daftar notifikasi milik pengguna |
| Notifications | POST | `/notifications/{id}/read` | Privat (semua) | Menandai satu notifikasi sudah dibaca |
| Notifications | POST | `/notifications/read-all` | Privat (semua) | Menandai seluruh notifikasi sudah dibaca |
| Inventory | GET | `/categories` | Privat (semua) | Daftar kategori produk |
| Inventory | POST | `/categories` | Owner, Manager | Membuat kategori produk |
| Inventory | PATCH | `/categories/{id}` | Owner, Manager | Memperbarui / menonaktifkan kategori (`is_active`) |
| Inventory | GET | `/products` | Privat (semua*) | Daftar produk (*Cashier: backend menyaring `purchase_price` per `LCK-26`*) |
| Inventory | POST | `/products` | Owner, Manager | Membuat produk (termasuk `allow_decimal_quantity`, default `false`) |
| Inventory | GET | `/products/{id}` | Privat (semua*) | Detail produk (*Cashier: tanpa `purchase_price`*) |
| Inventory | PATCH | `/products/{id}` | Owner, Manager | Memperbarui / menonaktifkan produk (`is_active`) |
| Inventory | GET | `/products/{id}/batches` | Privat (semua*) | Daftar batch & tanggal kedaluwarsa urutan FEFO (*Cashier: tanpa `unit_cost`*) |
| Inventory | GET | `/inventory` | Privat (semua) | Daftar saldo stok |
| Inventory | GET | `/inventory/expiring` | Owner, Manager | Daftar batch mendekati/melewati kedaluwarsa |
| Inventory | GET | `/inventory/movements` | Owner, Manager | Riwayat perubahan stok (*append-only*) |
| Inventory | POST | `/inventory/adjustments` | Owner, Manager | Penyesuaian stok atomik (`idempotencyKey`, `CHECK (quantity >= 0)`, audit log) |
| Kasir | POST | `/sales` | Owner, Manager, Cashier | Membuat transaksi penjualan baru berstatus `open` (`payment_status = 'unpaid'`; belum mengurangi stok per `MED-04`) |
| Kasir | PATCH | `/sales/{id}` | Owner, Manager, Cashier | Menambah/mengubah item & diskon selama transaksi berstatus `open` (menghitung ulang subtotal/diskon/pajak/total; belum mengurangi stok per `MED-04`) |
| Kasir | POST | `/sales/{id}/pay` | Owner, Manager, Cashier | Memulai & memvalidasi pembayaran (`open` → `pending_payment` → `completed`, 1 metode bayar per `LCK-22`, lalu mengurangi stok & batch FEFO secara atomik saat `completed` per `MED-04`) |
| Kasir | GET | `/sales` | Owner, Manager, Cashier* | Riwayat transaksi (*Cashier: hanya transaksi miliknya sendiri berdasarkan `cashier_id` per `LCK-26` & `HIGH-01`*) |
| Kasir | GET | `/sales/{id}` | Owner, Manager, Cashier* | Detail transaksi/struk (*Cashier: terbatas transaksi miliknya sendiri & tanpa `unit_cost_snapshot` per `MED-02`*) |
| Kasir | POST | `/sales/{id}/cancel` | Owner, Manager, Cashier | Membatalkan transaksi berstatus `open` atau `pending_payment` (`unpaid` → `cancelled`, tanpa persetujuan Manager) |
| Kasir | POST | `/sales/{id}/void` | **Manager saja** | Void transaksi berstatus `completed` (**eksklusif Manager, tanpa fallback Owner** per `LCK-23`; wajib alasan & audit; kembalikan stok `void_reversal`) |
| Kasir | GET | `/sales/{id}/returns` | Owner, Manager, Cashier* | Daftar pengajuan retur/*exchange* (*Cashier: terbatas transaksi miliknya sendiri*) |
| Kasir | POST | `/sales/{id}/returns` | Cashier, Manager | Mengajukan retur atau *exchange* (cek batas `return_window_days`) |
| Kasir | POST | `/sales/{id}/returns/{returnId}/approve` | Manager *(utama)*, Owner *(fallback)* | Menyetujui pengajuan retur/*exchange* (jika Owner fallback: wajib alasan & audit log per `LCK-23`) |
| Kasir | POST | `/sales/{id}/returns/{returnId}/reject` | Manager *(utama)*, Owner *(fallback)* | Menolak pengajuan retur/*exchange* (jika Owner fallback: wajib alasan & audit log per `LCK-23`) |
| Kasir | POST | `/sales/{id}/returns/{returnId}/inspect` | Owner, Manager | Mencatat hasil inspeksi fisik (`approved` → `inspected`), `restock`, atau `write_off` (`LCK-23`, `LCK-31`) |
| Kasir | POST | `/sales/{id}/returns/{returnId}/complete` | Manager *(utama)*, Owner *(fallback)* | Menyelesaikan refund/*exchange* (`inspected` → `completed`, tautan transaksi baru + selisih harga; Owner fallback dapat menentukan metode refund alternatif dengan alasan & audit log per `LCK-31`) |
| Kasir | POST | `/sales/{id}/returns/{returnId}/cancel` | Cashier *(saat `submitted`)*, Manager, Owner | Membatalkan pengajuan retur sebelum selesai (`submitted`/`approved`/`inspected` → `cancelled`, wajib alasan & audit log per `LCK-31`) |
| Purchasing | GET | `/suppliers` | Owner, Manager | Daftar supplier |
| Purchasing | POST | `/suppliers` | Owner, Manager | Membuat supplier |
| Purchasing | PATCH | `/suppliers/{id}` | Owner, Manager | Memperbarui / menonaktifkan supplier (`is_active`) |
| Purchasing | POST | `/purchase-orders` | Owner, Manager | Membuat PO draft (oleh manusia, bukan AI) |
| Purchasing | GET | `/purchase-orders` | Owner, Manager | Daftar purchase order |
| Purchasing | GET | `/purchase-orders/{id}` | Owner, Manager | Detail purchase order & riwayat status |
| Purchasing | PATCH | `/purchase-orders/{id}` | Owner, Manager | Mengedit PO (jika status `approved`, wajib memicu **persetujuan ulang**) |
| Purchasing | POST | `/purchase-orders/{id}/submit` | Owner, Manager | Mengajukan persetujuan PO |
| Purchasing | POST | `/purchase-orders/{id}/approve` | Owner, Manager* | Menyetujui PO (*Manager sesuai `po_approval_limit`*) |
| Purchasing | POST | `/purchase-orders/{id}/reject` | Owner, Manager* | Menolak PO (wajib alasan) |
| Purchasing | POST | `/purchase-orders/{id}/send` | Owner, Manager | Mengirim PO `approved` ke supplier via WA tenant (wajib `is_enabled = true AND connected`; `sent` hanya setelah `provider_message_id` diterima, `LCK-31`) |
| Purchasing | POST | `/purchase-orders/{id}/confirm` | Owner, Manager | Mencatat konfirmasi supplier yang tervalidasi |
| Purchasing | POST | `/purchase-orders/{id}/cancel` | Owner, Manager* | Membatalkan PO (*Manager hanya `draft`/`pending_approval`/`rejected`; `approved`/`sent`/`confirmed` wajib Owner; `confirmed` hanya jika 0 barang diterima + alasan & audit log per `LCK-31`*) |
| Purchasing | POST | `/purchase-orders/{id}/short-close` | **Owner saja** | Menutup paksa PO berstatus `partially_received` → `received` (`is_short_closed = true`, wajib alasan & audit log, tanpa status baru per `LCK-31`) |
| Purchasing | GET | `/purchase-orders/{id}/receipts` | Owner, Manager | Riwayat penerimaan barang (parsial/penuh) |
| Purchasing | POST | `/purchase-orders/{id}/receipts` | Owner, Manager | Mencatat penerimaan barang + batch/expiry secara atomik (diizinkan dari status `sent`, `confirmed`, atau `partially_received` tanpa menunggu konfirmasi WA per `LCK-31`) |
| Sales analytics | GET | `/analytics/sales` | Owner, Manager | Ringkasan dan tren penjualan |
| Sales analytics | GET | `/analytics/products` | Owner, Manager | Produk terlaris/terendah |
| AI | GET | `/ai/conversations` | Owner, Manager | Daftar riwayat percakapan AI Chat |
| AI | GET | `/ai/conversations/{id}/messages` | Owner, Manager | Riwayat pesan satu percakapan AI |
| AI | POST | `/ai/chat` | Owner, Manager | Mengirim pertanyaan ke AI (rate-limited) |
| AI | POST | `/ai/analyses` | Owner, Manager | Memulai analisis AI (`202 Accepted`) |
| AI | GET | `/ai/analyses/{id}` | Owner, Manager | Status/hasil analisis |
| AI | GET | `/ai/recommendations` | Owner, Manager | Daftar rekomendasi |
| AI | POST | `/ai/recommendations/{id}/approve` | Owner, Manager | Menyetujui rekomendasi |
| AI | POST | `/ai/recommendations/{id}/reject` | Owner, Manager | Menolak rekomendasi |
| AI | POST | `/ai/recommendations/{id}/cancel` | Owner, Manager | Membatalkan rekomendasi `approved` sebelum dikonversi menjadi Mission (`approved` → `cancelled`, wajib alasan & audit log per `LCK-31`) |
| Missions | GET | `/missions` | Privat (semua*) | Daftar mission (*Cashier hanya yang ditugaskan*) |
| Missions | POST | `/missions` | Owner, Manager | Membuat mission manual |
| Missions | GET | `/missions/{id}` | Privat (semua*) | Detail mission |
| Missions | PATCH | `/missions/{id}` | Owner, Manager, Cashier* | Memperbarui detail/assignment (*Owner/Manager*) atau progres misi yang ditugaskan (*Cashier*) |
| Missions | POST | `/missions/{id}/actions` | Owner, Manager | Membuat action pengganti pada Mission (mis. ketika action sebelumnya `rejected`/`expired` sementara Mission tetap di Waiting per `LCK-31`) |
| Missions | POST | `/missions/{id}/approve` | Owner, Manager | Menyetujui mission/tindakan |
| Missions | POST | `/missions/{id}/cancel` | Owner, Manager | Menutup/membatalkan mission secara eksplisit (wajib alasan & audit log per `LCK-31`) |
| Missions | GET | `/missions/{id}/timeline` | Privat (semua*) | Timeline dan action history |
| Reports | GET | `/reports` | Owner, Manager | Daftar/metadata laporan |
| Reports | GET | `/reports/sales` | Owner, Manager | Laporan penjualan |
| Reports | GET | `/reports/inventory` | Owner, Manager | Laporan persediaan & expiry |
| Reports | POST | `/reports/exports` | Owner, Manager | Memulai ekspor laporan (CSV/XLSX) |
| Reports | GET | `/reports/exports/{id}` | Owner, Manager | Status dan signed URL hasil ekspor |
| Settings | GET | `/settings/business` | Owner, Manager (read) | Membaca konfigurasi bisnis, `return_window_days`, dll. |
| Settings | PATCH | `/settings/business` | Owner | Memperbarui konfigurasi bisnis |
| Settings | GET | `/settings/subscription` | Owner, Manager (read) | Membaca paket aktif (`Basic`/`Pro`/`Enterprise`) & status *grace period* |
| Settings | GET | `/settings/employees` | Owner, Manager | Daftar pengguna tenant |
| Settings | POST | `/settings/employees/invitations` | Owner, Manager* | Mengundang pengguna (*Manager hanya untuk `role = 'cashier'`, token berlaku 72 jam, wajib audit log per `LCK-26`/`LCK-27`*) |
| Settings | POST | `/settings/employees/invitations/accept` | Publik/Auth | Menerima undangan dengan token valid |
| Settings | PATCH | `/settings/employees/{id}` | Owner, Manager* | Mengubah data/status/role/`po_approval_limit` (*Manager hanya untuk akun Cashier: ubah data, nonaktifkan/aktifkan kembali; dilarang menyentuh Owner/Manager lain atau menaikkan role sendiri/Cashier; wajib audit log per `LCK-26`*) |
| Settings | GET | `/settings/integrations` | Owner, Manager (read) | Status koneksi teknis & toggle fitur `is_enabled` non-rahasia (tanpa secret per `LCK-31`) |
| Settings | PUT | `/settings/integrations/whatsapp` | Owner | Mengatur/memperbarui kredensial akun WhatsApp Business milik tenant & memverifikasi koneksi (tanpa mengembalikan secret) |
| Settings | PATCH | `/settings/integrations/whatsapp` | Owner | Mengaktifkan/menonaktifkan toggle fitur WhatsApp (`is_enabled`; `true` mensyaratkan status koneksi `connected` per `LCK-31`) |
| Settings | POST | `/settings/integrations/whatsapp/disconnect` | Owner | Memutus koneksi WhatsApp tenant (`status = 'disconnected'`, `is_enabled = false`, wajib audit log per `LCK-31`) |
| Webhooks | GET | `/webhooks/whatsapp` | Publik (Meta verify) | Handshake verifikasi webhook Meta (`hub.mode`, `hub.verify_token`, `hub.challenge`) |
| Webhooks | POST | `/webhooks/whatsapp` | Publik (HMAC-SHA256) | Menerima event & status WhatsApp (`X-Hub-Signature-256`) |

> **Catatan Arsitektur Admin & Kebijakan Penghapusan (`LCK-14`, `LCK-34` / `DBM-04`, `LCK-39`):** Endpoint administrasi platform (review `tenant_applications`, verifikasi pembayaran subscription, konfigurasi paket, manajemen `platform_admins`, serta aktivasi *break-glass*) berjalan pada backend/route administrasi terpisah dengan autentikasi System Administrator. **Seluruh 100 endpoint `/api/v1/*` tidak menyediakan metode HTTP `DELETE` fisik** atas entitas master maupun histori (`405 Method Not Allowed`); deaktivasi dilakukan melalui `PATCH` (`isActive: false`) atau toggle/transisi status eksplisit (`/cancel`, `/void`, `/disconnect`) sesuai aturan §7.1.

## 5. Kontrak endpoint penting

### 5.1 `GET /me`

Mengembalikan identitas dan konteks akses pengguna.

Response contoh:

```json
{
  "data": {
    "user": {
      "id": "user-uuid",
      "fullName": "Nama Pengguna"
    },
    "tenant": {
      "id": "tenant-uuid",
      "name": "Supermarket Contoh"
    },
    "role": "owner"
  }
}
```

Jangan mengembalikan secret integrasi.

### 5.1.1 Pendaftaran, Presign Dokumen, & Pemeriksaan Status Aplikasi (`POST /applications/uploads/presign`, `POST /applications`, `GET /applications/{id}`, `POST /applications/{id}/uploads/presign`, `POST /applications/{id}/resubmit` — `LCK-27`, `LOW-03`, `LCK-39`)

Alur upload dokumen bisnis onboarding menggunakan bucket privat `onboarding-documents` (**0 public bucket**; `PDF`/`JPEG`/`PNG`, maks `10 MB/file`, maks `5 file` per aplikasi per `LCK-39`):
- **Intake Baru:** `POST /applications/uploads/presign` (dilindungi `RL-01`) menerbitkan `uploadSessionId`, `uploadSessionToken` (disimpan sebagai hash SHA-256 di Redis, TTL `2,5 jam`), dan Signed Upload URL (`<= 6 MB` Standard PUT; `> 6 MB` TUS `tus-js-client@4.3.1` via `x-signature`) ke `_pending/intake/{uploadSessionId}/{upload_id}/{file_uuid}.{ext}`. `POST /applications` menerima JSON `uploadSessionToken` + `documentUploadIds[]`, memvalidasi eksklusif `now < quotaReleaseAt`, ukuran aktual (`actualSizeBytes === declaredSizeBytes`), magic bytes, dan SHA-256, mempromosikan seluruh file secara idempotent ke `applications/{applicationId}/r0/{docType}/{file_uuid}.{ext}` **sebelum** commit DB atomik (all-or-nothing, 0 external HTTP call di dalam transaksi DB per `LCK-35`).
- **Resubmit:** `POST /applications/{id}/uploads/presign` (mewajibkan `X-Application-Token` & status `revision_requested`, `RL-02`) menerbitkan Signed Upload URL ke `_pending/resubmit/{id}/{upload_id}/{file_uuid}.{ext}`; `POST /applications/{id}/resubmit` memvalidasi, mempromosikan ke `applications/{id}/r{round}/{docType}/{file_uuid}.{ext}` di luar transaksi DB, lalu memperbarui `tenant_applications.business_documents` (menandai dokumen lama `superseded`, dokumen baru `active`) di dalam transaksi DB singkat (`FOR UPDATE` + `NOW() < commitDeadlineAt`).

`GET /api/v1/applications/{id}` memungkinkan calon Owner memeriksa status pendaftaran tenant tanpa memperoleh akses apa pun ke data operasional tenant maupun dokumen bisnis.

**Mekanisme Token Akses Aplikasi:**
- **Penerbitan:** Saat `POST /api/v1/applications` berhasil menyimpan aplikasi pendaftaran, backend menghasilkan token akses khusus menggunakan sumber random aman secara kriptografis (CSPRNG, minimal 32 byte), terikat ketat pada satu `application_id`. Database hanya menyimpan hash SHA-256 (`application_access_tokens.token_hash`), bukan plaintext.
- **Pengiriman:** Token plaintext dikembalikan sekali saja saat pendaftaran dan/atau dikirimkan ke email calon Owner yang didaftarkan (selaras dengan kewajiban verifikasi email Owner pada `LCK-27`).
- **Pengiriman pada Request:** Client mengirimkan token melalui header `Authorization: Bearer <token>` atau `X-Application-Token` (bukan query string agar tidak tercatat pada URL/access log).
- **Validasi Backend:** Backend memvalidasi hash token (*constant-time comparison*), memverifikasi kecocokan `application_id` dengan `{id}` pada path (token satu aplikasi tidak pernah dapat mengakses aplikasi lain), serta memastikan token belum kedaluwarsa dan belum dicabut (`revoked_at IS NULL`). ID aplikasi (`{id}`) saja **tidak boleh** dianggap autentikasi.
- **Respons Terbatas (Minim Data):** `GET /api/v1/applications/{id}` hanya mengembalikan informasi status pendaftaran yang diperlukan (`applicationId`, `status`, `submittedAt`, `updatedAt`, `revisionNotes` apabila `status = 'revision_requested'`, serta instruksi tahap selanjutnya). Endpoint ini **tidak boleh** mengembalikan dokumen bisnis (`business_documents`), detail sensitif, atau data tenant.
- **Kedaluwarsa, Pencabutan & Penggantian:** Token memiliki masa berlaku terbatas (`expires_at`; durasi spesifik tercatat pada item `OPEN` terkait konfigurasi token), dapat dicabut kapan saja (`revoked_at`), otomatis dicabut saat aplikasi mencapai status akhir (`provisioned` atau `rejected`), dan token lama dicabut otomatis apabila calon Owner meminta penerbitan ulang token baru melalui verifikasi email terdaftar.
- **Penanganan Token Tidak Valid / Kedaluwarsa:** Mengembalikan `401 Unauthorized` (tanpa membocorkan keberadaan `{id}` untuk mencegah enumerasi) disertai panduan meminta tautan/token baru melalui email terdaftar (terproteksi rate limit).

### 5.2 `POST /onboarding`

Melengkapi profil bisnis dan mode setup setelah aplikasi pendaftaran disetujui, pembayaran diverifikasi, dan tenant diaktifkan oleh backend (`TECH_SPEC.md` §6, `LCK-16`).

Request contoh:

```json
{
  "business": {
    "name": "Supermarket Contoh",
    "businessType": "supermarket",
    "operatingDuration": "1-3-years",
    "employeeCount": 12,
    "timezone": "Asia/Jakarta",
    "currency": "IDR"
  },
  "setupMode": "new_business"
}
```

`setupMode` dapat bernilai `new_business` atau `existing_business`. Untuk existing business, proses impor dilakukan melalui endpoint import terpisah.

### 5.3 Onboarding Imports (`templates`, `preview`, `commit`, `errors` — `LCK-29`)

Alur impor CSV/XLSX wajib mengikuti tahapan berikut:
1. **Unduh template resmi:** `GET /onboarding/imports/templates/{type}` menyediakan 3 template resmi (`products` untuk Produk + Stok Awal, `suppliers`, dan `sales_history`).
2. **Presign, validasi & dry-run preview (`LCK-29`, `LCK-39`):** Client terlebih dahulu meminta Signed Upload URL via `POST /uploads/presign` (`purpose: "data_import"`, `Owner`/`Manager` saja) lalu mengunggah biner langsung ke bucket privat `data-imports` (`_pending/imports/{upload_id}/{file_uuid}.{ext}`; Standard `<= 6 MB` atau TUS `tus-js-client@4.3.1` `> 6 MB`). Kemudian `POST /onboarding/imports/preview` menerima JSON `{ uploadId, importType }`, memvalidasi batas eksklusif `now < quotaReleaseAt`, ukuran aktual (`<= 10 MB`), magic bytes, anti-zip-bomb XLSX, batas `<= 10.000 baris`, mempromosikan ke `{tenant_id}/imports/{import_id}/source/{file_uuid}.{ext}`, menjalankan validasi bisnis tanpa mengubah data produksi, lalu mengembalikan `importId`, status `preview_ready`, jumlah baris valid vs gagal, dan ringkasan error per baris.
3. **Commit (*partial success* & idempotent — `LCK-29`, `LCK-31`):** `POST /onboarding/imports/{id}/commit` (dengan `idempotencyKey`) memproses baris yang valid secara asynchronous (`202 Accepted`) dan **tidak** membatalkan seluruh file hanya karena terdapat baris gagal. Transisi `preview_ready` → `processing` menggunakan *row locking* (`FOR UPDATE`), dan pemrosesan tiap baris bersifat idempotent per `(import_id, row_number)` sehingga retry worker tidak pernah menyebabkan duplikasi produk, batch, atau `inventory_movements`.
4. **Pembatalan sebelum commit:** `POST /onboarding/imports/{id}/cancel` membatalkan sesi impor yang masih berstatus `uploaded` atau `preview_ready` (`→ cancelled`, tercatat pada `audit_logs`). Setelah `processing`, impor tidak dapat dibatalkan di tengah jalan.
5. **Laporan hasil & baris gagal:** `GET /onboarding/imports/{id}` menampilkan status (`completed`, `completed_with_errors`, `failed`) dan ringkasan jumlah baris; `GET /onboarding/imports/{id}/errors` memungkinkan pengguna memeriksa dan mengunduh baris gagal beserta alasan kegagalannya.

Response awal setelah commit:

```json
{
  "data": {
    "importId": "import-uuid",
    "status": "queued"
  }
}
```

### 5.4 `GET /dashboard/overview`

Query parameter yang disarankan:
- `period`: `today`, `7d`, `30d`, atau rentang yang didukung.
- `from`: tanggal awal opsional.
- `to`: tanggal akhir opsional.

Response berisi nilai KPI, tren, jumlah alert, rekomendasi aktif, dan mission aktif. Seluruh angka dihitung backend. Endpoint ini tidak meminta Gemini menghitung KPI.

### 5.5 Alur Transaksi Penjualan (`POST /sales`, `PATCH /sales/{id}`, `POST /sales/{id}/pay`, `POST /sales/{id}/cancel`, `POST /sales/{id}/void` — `MED-04`)

Alur transaksi penjualan mengikuti state machine `DBM-03` dan `LCK-22` secara ketat:

1. **Buat transaksi terbuka (`POST /sales`):** Membuat transaksi baru dengan `status = 'open'`, `payment_status = 'unpaid'`, dan `cashier_id` dari sesi tervalidasi. **Belum mengurangi stok** dan **tidak dianggap lunas**.
2. **Ubah item selama terbuka (`PATCH /sales/{id}`):** Menambah, mengubah kuantitas, menghapus item, atau menerapkan diskon per item/per transaksi selama `status = 'open'`. Backend menghitung ulang subtotal, diskon, pajak tingkat tenant (`tax_enabled` default `false`/`0%`, `tax_rate`, mode `inclusive`/`exclusive` per `LCK-22`), serta `grand_total`, dan memvalidasi kuantitas terhadap `products.allow_decimal_quantity` (`LCK-25`). **Belum mengurangi stok.**
3. **Mulai & validasi pembayaran (`POST /sales/{id}/pay`):**
   - Mengubah status dari `open` → `pending_payment` (mengunci item & total).
   - Memvalidasi tepat **1 metode pembayaran** (`cash`, `debit`, `credit_card`, `transfer`, atau `qris_manual` non-tunai; tanpa *split payment* per `LCK-17` & `LCK-22`) serta menetapkan `paymentVerificationSource = "manual_cashier"` di backend (menolak klaim `"payment_gateway_verified"` dari client tanpa integrasi & konfirmasi gateway yang valid).
   - Jika validasi pembayaran gagal, status tetap `pending_payment` (`payment_status = 'unpaid'`), transaksi **tidak dianggap lunas**, dan **stok tidak berkurang**.
   - Jika validasi pembayaran berhasil, dalam **satu transaksi database atomik**: backend memvalidasi batas keras `CHECK (quantity >= 0)` (`LCK-28`), mengalokasikan batch berurutan **FEFO** (`FOR UPDATE`, `LCK-19`), mengurangi saldo `inventory` & `product_batches`, mencatat `inventory_movements` tipe `sale`, memperbarui `payment_status = 'paid'`, `status = 'completed'`, `sold_at = NOW()`, serta mencatat `audit_logs`.
   - Pengulangan request dengan `idempotencyKey` yang sama tidak boleh memotong stok atau menyelesaikan pembayaran dua kali.

Contoh request `POST /sales/{id}/pay`:

```json
{
  "payment": {
    "method": "qris_manual",
    "amountReceived": 50000,
    "reference": "QRIS-REF-001"
  },
  "idempotencyKey": "client-generated-unique-key"
}
```

Aturan pembatalan, void, dan transisi:
- Transisi status **tidak boleh melompati tahapan** yang diizinkan (`open` → `pending_payment` → `completed`, `open`/`pending_payment` → `cancelled`, `completed` → `voided`). Transisi ilegal ditolak dengan `409 Conflict` / `422 Unprocessable Entity`.
- Transaksi yang belum selesai (`open` atau `pending_payment`, `payment_status = 'unpaid'`) dapat dibatalkan oleh Cashier (`POST /sales/{id}/cancel`) tanpa persetujuan Manager dan tanpa mutasi stok.
- **Void transaksi yang sudah berhasil dibayar/selesai (`POST /sales/{id}/void`) HANYA memerlukan persetujuan Manager (tidak ada kewenangan fallback Owner per `LCK-23`)**, wajib menyertakan alasan, tercatat pada `audit_logs`, serta mengembalikan stok secara atomik (`void_reversal`).
- **Scoping riwayat Cashier (`LCK-26`, `LCK-32`, `HIGH-01`):** `GET /sales`, `GET /sales/{id}`, dan `GET /sales/{id}/returns` untuk Cashier hanya mengembalikan transaksi dengan `sales.cashier_id = auth.uid()` (**MVP tidak menggunakan fitur cashier shift** dan tidak menyediakan endpoint buka/tutup shift).

### 5.5.1 Retur & Exchange (`POST /sales/{id}/returns` dan sub-endpoint)

Mendukung retur (*refund*) dan penukaran barang (*exchange*) sebagai bagian dari scope MVP (`LCK-18`, `LCK-23`, `LCK-31`):
- **Alur status resmi (`LCK-31`):** `submitted` → `approved` → `inspected` → `completed` (dengan jalur terminal `rejected` dari `submitted` dan `cancelled` dari `submitted`/`approved`/`inspected`). Seluruh transisi divalidasi terpusat di backend dan dieksekusi dengan transaksi atomik + *row locking* (`FOR UPDATE`).
- **Batas waktu & bukti kemasan terbuka (`LCK-23`, `LCK-31`, `LCK-39`):** Server memvalidasi usia transaksi terhadap `tenants.return_window_days` (default **7 hari kalender**, dapat dikonfigurasi Owner). Untuk barang dengan **kemasan sudah dibuka (`is_packaging_opened = true`)**, client mengunggah bukti foto/video melalui `POST /uploads/presign` (`purpose: "return_evidence"`, Standard `<= 6 MB` atau TUS `tus-js-client@4.3.1` `> 6 MB`) ke bucket privat `return-evidence` lalu mengirimkan `evidenceUploadIds[]` pada `POST /sales/{id}/returns` (bersama referensi struk & alasan). Backend memvalidasi batas eksklusif `now < quotaReleaseAt`, `actualSizeBytes === declaredSizeBytes`, magic bytes, mempromosikan ke `{tenant_id}/returns/{return_id}/{file_uuid}.{ext}` di luar transaksi DB (`LCK-35`), dan hanya menyediakan akses baca melalui *signed URL* berbatas waktu (`120–300 dtk`) setelah verifikasi RBAC & kepemilikan `sales.cashier_id = auth.uid()` (ditambah Storage RLS `can_access_return_evidence`).
- **Otorisasi alur & fallback Owner (`LCK-23`, `LCK-31`):** `Cashier` mengajukan retur (`POST /sales/{id}/returns`) dan dapat membatalkan selama masih `submitted`; `Manager` menyetujui atau menolak (`/approve`, `/reject`); `Owner` memantau seluruh daftar/status retur (`GET /sales/{id}/returns`) dan **dapat menjadi approver cadangan (*fallback approver*) khusus retur/exchange apabila Manager tidak tersedia**. Setiap penggunaan fallback Owner wajib menyertakan alasan dan tercatat eksplisit pada `sales_returns.is_owner_fallback_approval = true` serta `audit_logs`.
- **Penukaran barang (*exchange*):** wajib terhubung dengan transaksi penjualan pengganti (`exchange_sale_id`, unik per tenant). Backend menghitung **selisih harga** (`price_difference` dan `exchange_settlement_type`: pelanggan membayar selisih kurang, toko mengembalikan selisih lebih, atau impas) (`LCK-23`).
- **Inspeksi wajib & semantik `write_off` (`LCK-23`, `MED-01`):** Sebelum barang dikembalikan ke stok, hasil pemeriksaan kondisi wajib dicatat melalui `/inspect` (`approved` → `inspected`; `passed`, `damaged`, `expired`). Barang hanya menambah `inventory` (dan mencatat `inventory_movements` tipe `return`) saat `/complete` (`inspected` → `completed`) bila `inspection_status = 'passed'` dan `restock = true`. Barang retur yang tidak layak dijual kembali dicatat dengan `sales_return_items.disposition = 'write_off'`, `restock = false`, dan **tidak masuk stok tersedia** — serta **tidak boleh membuat `inventory_movements` pengurangan stok** (karena stok barang tersebut sudah berkurang saat penjualan awal; mencegah pengurangan stok ganda).
- **Aturan refund & kewenangan fallback Owner (`LCK-18`, `LCK-31`):** Transaksi tunai di-refund menggunakan uang tunai (`cash`). Transaksi non-tunai di-refund menggunakan metode pembayaran asal jika memungkinkan; penggunaan metode alternatif membutuhkan keputusan eksplisit **Manager**, atau **Owner ketika bertindak sebagai approver pengganti (*fallback approver*) Manager**, beserta `refund_method_override_reason` yang wajib dicatat dalam `audit_logs`.
- **Integritas kuantitas:** Akumulasi jumlah retur untuk satu `sale_item_id` tidak boleh melebihi `sale_items.quantity` (divalidasi dengan `FOR UPDATE` pada baris `sale_items`).

### 5.6 `POST /inventory/adjustments`

Mencatat penyesuaian stok yang dilakukan pengguna berwenang.

Request contoh:

```json
{
  "productId": "product-uuid",
  "quantityDelta": -3,
  "reason": "Stock opname"
}
```

Server wajib memvalidasi role dan kewenangan pengguna, memastikan produk berasal dari tenant yang sama, serta memvalidasi alasan penyesuaian.

Hanya Owner dan Manager yang berwenang melakukan penyesuaian stok. Cashier tidak memiliki akses ke endpoint ini.

Perubahan saldo inventory (dengan batas mutlak `CHECK (quantity >= 0)` tanpa override tenant per `LCK-28`), pencatatan `inventory_movements`, dan pencatatan `audit_logs` harus dilakukan secara atomik.

### 5.7 `POST /purchase-orders`

Membuat draft pesanan pembelian.

Request contoh:

```json
{
  "supplierId": "supplier-uuid",
  "items": [
    {
      "productId": "product-uuid",
      "quantity": 25,
      "unitCost": 12000
    }
  ],
  "notes": "Permintaan restock"
}
```

Server memvalidasi supplier dan produk berada pada tenant yang sama, menghitung subtotal, lalu menyimpan purchase order berstatus `draft`. Pembuatan draft tidak mengirim pesan ke supplier.

### 5.8 Approval dan pengiriman purchase order

Urutan dan aturan status resmi (`LCK-20`, `LCK-31`):

1. Draft diajukan melalui `POST /purchase-orders/{id}/submit` (`draft`/`rejected` → `pending_approval`).
2. Pengguna berwenang menyetujui melalui `POST /purchase-orders/{id}/approve` (`pending_approval` → `approved`) atau menolak melalui `/reject` (`→ rejected`, wajib alasan).
3. Setelah status `approved`, pengiriman dilakukan melalui `POST /purchase-orders/{id}/send` (syarat: integrasi WhatsApp tenant memiliki `is_enabled = true` **dan** `status = 'connected'`). Status berubah menjadi `sent` **hanya setelah** API Meta mengembalikan `provider_message_id` yang valid.
4. Respons konfirmasi supplier yang tervalidasi dicatat menjadi `confirmed` (melalui `/confirm` atau alur verifikasi webhook).
5. **Penerimaan barang (`POST /purchase-orders/{id}/receipts`):** Barang **boleh diterima ketika PO berstatus `sent`**, `confirmed`, atau `partially_received` — **tanpa harus menunggu konfirmasi WhatsApp supplier** (`LCK-31`). Penerimaan penuh memindahkan status ke `received`; penerimaan sebagian memindahkan ke `partially_received` (atomik + `FOR UPDATE` pada PO, item PO, `inventory`, dan `product_batches`).
6. **Short-close oleh Owner (`POST /purchase-orders/{id}/short-close`):** Jika PO berstatus `partially_received` tidak akan menerima sisa barang, hanya **Owner** yang dapat melakukan *short-close* (`partially_received` → `received`, `is_short_closed = true`) dengan alasan wajib (`short_close_reason`) dan pencatatan `audit_logs` — **tanpa menambahkan status baru** (`LCK-31`).

Ketentuan otorisasi & pembatalan (`LCK-20`, `LCK-31`):

- Owner dapat menyetujui purchase order tanpa batas delegasi internal.
- Manager dapat menyetujui purchase order sesuai batas kewenangan yang diberikan Owner (`po_approval_limit`).
- Cashier tidak dapat membuat, menyetujui, membatalkan, atau menerima barang untuk purchase order.
- Perubahan terhadap purchase order yang sudah `approved` (`PATCH /purchase-orders/{id}`) harus melalui proses **persetujuan ulang** (`approved` → `pending_approval`).
- **Pembatalan PO (`POST /purchase-orders/{id}/cancel`):**
  - **Manager** hanya dapat membatalkan PO berstatus `draft`, `pending_approval`, dan `rejected`.
  - Pembatalan PO berstatus `approved` atau `sent` memerlukan **persetujuan Owner**.
  - **Owner** dapat membatalkan PO berstatus `confirmed` **selama belum ada barang yang diterima** (`SUM(quantity_received) = 0`), dengan alasan pembatalan wajib dicatat.
  - PO berstatus `partially_received` atau `received` **dilarang** dibatalkan (gunakan *short-close* oleh Owner untuk `partially_received`).
- Setiap persetujuan, pembatalan, *short-close*, dan perubahan status harus dicatat dalam `audit_logs`.

Jangan menganggap status `sent` sebagai `confirmed`. Konfirmasi supplier dan penerimaan barang adalah kejadian yang berbeda.

### 5.9 `POST /ai/chat`

Request contoh:

```json
{
  "message": "Apa masalah operasional yang paling perlu diperhatikan?",
  "conversationId": "conversation-uuid"
}
```

Backend mengambil konteks hanya dari tenant aktif (`withTenantTransaction` per `LCK-35`, panggilan Gemini berjalan **di luar transaksi DB**), menghitung metrik deterministik, membatasi pertanyaan maks **`1.000` karakter** dan riwayat maks **`8` turn**, lalu mengirim ringkasan teragregasi (`<= 8.000` input token, `maxOutputTokens: 1.500`) ke Gemini (`LCK-37`).

Response divalidasi dengan **Zod `.strict()` pada root dan seluruh nested object** (`AiChatResponseSchema`) dan membedakan:
- `answer` (`1..3000` char): jawaban dalam Bahasa Indonesia yang mudah dipahami.
- `facts` (maks 15 item `{label, value, sourceMetricKey}`): fakta yang berasal dari `metrics_snapshot` backend.
- `estimates` (maks 10 item `{label, value, confidence, basis}`): estimasi bila tersedia (`[]` wajib saat `< 7` hari dan `confidence: 'low'` saat `7–29` hari per `LCK-30`).
- `recommendations` (maks 5 item `{title, rationale, recommendationType, priority}`): saran tindakan sesuai allowlist `recommendation_type` (`restock_order`, `stock_check`, `expiry_alert`, `price_review`, `slow_moving_alert`).
- `limitations` (`1..10` item): keterbatasan data atau analisis.

Deadline total HTTP **`25 detik`** (`10 dtk`/attempt; Unified Total Call Budget maks **`2` panggilan** termasuk maks `1` corrective Zod retry; SDK auto-retry nonaktif; batas hosting terhadap deadline `25 dtk` diverifikasi pada `INF-03`). Bila Gemini tidak tersedia atau output gagal validasi, kembalikan `503 AI_PROVIDER_UNAVAILABLE` atau fallback faktual deterministik. AI Chat tidak boleh menggunakan automatic Function Calling/Tool Execution ke database, POS, PO, atau WhatsApp (`LCK-37`).

### 5.10 Rekomendasi AI

`POST /ai/analyses` memulai proses analisis. Proses dapat berjalan asynchronous dan menghasilkan record `ai_analysis_runs` serta `ai_recommendations`.

Persyaratan:
- Default analisis penjualan menggunakan rolling 30 hari terakhir.
- Data historis lebih lama tetap tersedia untuk laporan.
- **Forecasting deterministik & cold start (`LCK-30`):** Backend menghitung rata-rata penjualan 7 hari, rata-rata penjualan 30 hari, dan *days of supply*. Data `< 7` hari (`insufficient`) hanya menampilkan fakta tanpa prediksi; `7–29` hari (`limited`) menampilkan prediksi dengan label kepercayaan rendah; `≥ 30` hari (`sufficient`) menggunakan analisis forecasting lebih lengkap.
- Gemini hanya melakukan interpretasi, rekomendasi, dan penyusunan draft tindakan (`AiAnalysisOutputSchema`: `summary`, `highlights`, `limitations`, maks `10` `recommendations` dengan `recommendation_type` ∈ `{restock_order, stock_check, expiry_alert, price_review, slow_moving_alert}` dan `suggestedActionDraft.actionType` pasif ∈ `{create_po_draft, schedule_stock_opname, review_expiring_batch, review_product_price, review_slow_moving}`). Output divalidasi dengan **Zod `.strict()` pada root dan seluruh nested object** + verifikasi silang `productIds` & `metricKeys` terhadap `input_summary`/`metrics_snapshot` tenant aktif (`LCK-37`). Output gagal validasi **dilarang disimpan ke `ai_recommendations`**.
- **Eksekusi Asynchronous & Budget (`LCK-37`):** `POST /ai/analyses` merespons `202 Accepted` dan dijalankan oleh queue/worker (`INF-04`) dengan budget token (`12.000/2.048` untuk `morning_brief`; `16.000/4.096` untuk `sales_analysis`/`inventory_analysis`/`business_profiling`), deadline total **`75 detik`** (`morning_brief`, `20 dtk`/attempt) atau **`110 detik`** (`analyses`, `30 dtk`/attempt), serta **Unified Total Call Budget maks `3` panggilan** (termasuk maks `1` corrective Zod retry; SDK auto-retry nonaktif; patuhi `Retry-After` pada HTTP `429`).
- Rekomendasi yang berdampak pada operasional memerlukan persetujuan manusia.
- **Siklus hidup & 6 status (`LCK-31`):** `pending` (awal, dengan masa kedaluwarsa default **7 hari** pada `expires_at`), `approved`, `rejected`, `converted`, `expired` (otomatis oleh scheduler jika tidak ditinjau melewati `expires_at`), dan **`cancelled`** (untuk rekomendasi yang sudah `approved` namun dibatalkan oleh Owner/Manager melalui `POST /ai/recommendations/{id}/cancel` sebelum dikonversi menjadi Mission, wajib alasan & audit log).
- Persetujuan, penolakan, dan pembatalan harus mencatat pengguna, waktu, alasan (bila relevan), dan `audit_logs`.

Endpoint approve/reject/cancel hanya mengubah status rekomendasi (`ai_recommendations`). Status rekomendasi **tidak boleh disamakan** dengan status eksekusi tindakan (`mission_actions`), yang berjalan melalui alur Mission tervalidasi (`LCK-31`).

### 5.11 Missions

Mission menyimpan pekerjaan yang perlu dijalankan dan dipantau (`LCK-24`).

Pemetaan status backend ke UI Mission Board:
- **Kolom Running:** `in_progress`
- **Kolom Waiting:** `waiting_approval`, `pending`, `waiting_external`
- **Kolom Completed:** `completed`
- **Arsip / Filter Terpisah (bukan kolom utama):** `failed`, `cancelled`

Seluruh 7 status backend `missions` tetap tersimpan dan dapat dilacak. Setiap Mission dapat memiliki satu atau lebih `mission_actions` dengan 10 status resmi (`draft`, `waiting_approval`, `pending`, `in_progress`, `waiting_external`, `completed`, `failed`, `rejected`, `cancelled`, `expired` per `LCK-31`):
- **Aturan non-auto-terminasi (`LCK-31`):** Penolakan (`rejected`) atau kedaluwarsanya (`expired`) sebuah AI/mission action **tidak otomatis mengakhiri Mission**. Mission tetap berada pada kolom **Waiting** (`pending` / `waiting_approval`) selama action pengganti masih memungkinkan; Owner/Manager dapat membuat action pengganti melalui `POST /missions/{id}/actions`. Jika action pengganti tidak memungkinkan, Owner/Manager wajib menutup atau membatalkan Mission secara eksplisit (`POST /missions/{id}/cancel`) dengan alasan dan pencatatan `audit_logs`.
- Seluruh validasi transisi status dipusatkan di backend (menggunakan `text` + `CHECK` pada DB, bukan PostgreSQL `ENUM`) dengan transaksi atomik dan *row locking* (`FOR UPDATE`). Setiap perubahan status penting harus tercatat pada action history dan `audit_logs`. Endpoint cancel harus memeriksa apakah tindakan eksternal sudah berjalan dan apakah pembatalan masih aman.

### 5.12 `GET` & `POST /webhooks/whatsapp`

Endpoint publik khusus webhook Meta WhatsApp Business Cloud API.

**`GET /webhooks/whatsapp` (Verifikasi Handshake):**
- Memeriksa `hub.mode === 'subscribe'` dan mencocokkan `hub.verify_token` dengan `WHATSAPP_WEBHOOK_VERIFY_TOKEN` menggunakan perbandingan *constant-time*.
- Jika valid, kembalikan `200 OK` dengan body plaintext `hub.challenge`; jika tidak valid, kembalikan `403 Forbidden`.

**`POST /webhooks/whatsapp` (Penerimaan Event):**
- Verifikasi signature HMAC-SHA256 (`X-Hub-Signature-256`) menggunakan `WHATSAPP_APP_SECRET` atas raw request body sebelum parsing. Tolak dengan `401`/`403` jika tidak valid.
- Validasi struktur event dan simpan ke `webhook_events` dengan kunci unik `(provider, external_event_id)` untuk deduplikasi.
- Petakan `phone_number_id` / `external_account_id` ke `tenant_integrations` untuk menentukan tenant yang benar (`LCK-15`).
- Cocokkan nomor pengirim dan konteks pesan dengan supplier serta purchase order pada tenant tersebut.
- Jangan mempercayai isi pesan sebagai instruksi sistem.
- Jangan mengubah purchase order menjadi `confirmed` tanpa aturan verifikasi yang eksplisit.
- Balas cepat (`200 OK`) ke provider dan proses pekerjaan lanjutan secara asynchronous bila diperlukan.

## 6. Filter, pagination, dan sorting (`API-03` / `LCK-36`)

### 6.1 Standar Pagination & Mutual Exclusivity

- **Mode Default (Offset Pagination — 23 endpoint daftar):**
  - `page`: integer `>= 1`, default `1`.
  - `limit`: integer `1..100`, default `20`. Nilai di luar rentang (`limit < 1`, `limit > 100`, `page < 1`) **wajib ditolak ketat dengan `400 VALIDATION_ERROR`** melalui Zod (bukan dipangkas diam-diam).
- **Mode Cursor Opsional (4 endpoint stream *append-only*):** `GET /inventory/movements`, `GET /notifications`, `GET /ai/conversations/{id}/messages`, `GET /missions/{id}/timeline` mendukung parameter `cursor` opsional di samping offset default untuk mencegah pergeseran data saat stream bertambah.
- **Mutual Exclusivity:** Mengirim `page` dan `cursor` secara bersamaan pada satu request **wajib ditolak dengan `400 Bad Request` (`code: "PAGINATION_MODE_CONFLICT"`)**.
- **Keamanan Opaque Signed Cursor (`HMAC-SHA256`):**
  - Format: `base64url(payloadJSON) + "." + base64url(HMAC-SHA256(CURSOR_SIGNING_SECRET, payloadJSON))` (secret hanya di server-side).
  - Payload tervalidasi Zod: `{ v: 1, ep, tid, sort, ts, id, exp }` — mengikat cursor secara ketat ke endpoint (`ep`), tenant aktif (`tid`), urutan sort (`sort`), timestamp batas (`ts`), tie-breaker UUID (`id`), dan waktu kedaluwarsa (`exp`; TTL default 24 jam, kebijakan TTL & rotasi `CURSOR_SIGNING_SECRET` mengikuti `INF-05`).
  - Signature tidak valid, struktur/tipe rusak, atau `ep`/`tid`/`sort` tidak cocok → **`400 Bad Request` (`code: "INVALID_CURSOR"`)**. Cursor melewati `exp` → **`400 Bad Request` (`code: "CURSOR_EXPIRED"`)**.
- **Tie-Breaker Deterministik & Allowlist Sort/Filter:**
  - Seluruh query paginated wajib menambahkan tie-breaker deterministik `, id DESC` (untuk `order=desc`) atau `, id ASC` (untuk `order=asc`). Endpoint FEFO (`GET /products/{id}/batches`, `GET /inventory/expiring`) wajib default `expiry_date ASC NULLS LAST, received_at ASC, id ASC` (`LCK-19`).
  - Server wajib memakai Zod enum allowlist untuk kolom `sort` dan filter; **kolom biaya sensitif (`purchase_price`, `unit_cost`, `unit_cost_snapshot`) dilarang masuk allowlist `sort` bagi role `Cashier`** (`LCK-26`, `LCK-33`).
  - Parameter pencarian `q` dipangkas spasi, dibatasi maks 100 karakter, dan selalu parameterized (tidak pernah interpolasi SQL). Filter `includeInactive` default `false` dan hanya diizinkan bagi Owner/Manager (`LCK-34`).

### 6.2 Klasifikasi 42 Endpoint `GET` (23 Paginated vs 19 Non-Paginated)

- **23 Endpoint `GET` Paginated:** `/notifications`, `/dashboard/alerts`, `/onboarding/imports/{id}/errors` *(mode JSON)*, `/categories`, `/products`, `/products/{id}/batches`, `/inventory`, `/inventory/expiring`, `/inventory/movements`, `/sales`, `/sales/{id}/returns`, `/suppliers`, `/purchase-orders`, `/purchase-orders/{id}/receipts`, `/analytics/products`, `/ai/conversations`, `/ai/conversations/{id}/messages`, `/ai/recommendations`, `/missions`, `/missions/{id}/timeline`, `/reports/sales`, `/reports/inventory`, `/settings/employees`.
- **19 Endpoint `GET` Non-Paginated:** 9 detail (`/applications/{id}`, `/me`, `/onboarding/imports/{id}`, `/products/{id}`, `/sales/{id}`, `/purchase-orders/{id}`, `/ai/analyses/{id}`, `/missions/{id}`, `/reports/exports/{id}`), 7 singleton/ringkasan (`/dashboard/overview`, `/dashboard/brief`, `/analytics/sales`, `/reports`, `/settings/business`, `/settings/subscription`, `/settings/integrations`), dan 3 sistem/unduh/handshake (`/health`, `/onboarding/imports/templates/{type}`, `/webhooks/whatsapp`).

## 7. Validasi dan business rules

- Semua ID resource harus diverifikasi berada dalam tenant aktif.
- Semua input numerik harus divalidasi rentang dan presisinya.
- Quantity harus positif untuk transaksi jual/beli; penyesuaian stok memakai `quantityDelta` bertanda.
- Stok tidak boleh berubah tanpa inventory movement terkait.
- Total transaksi dan subtotal purchase order dihitung server.
- Retur tidak boleh melebihi jumlah item transaksi asal.
- Barang retur hanya menambah stok jika dinyatakan layak restock.
- Transisi status seluruh entitas (`sales`, `purchase_orders`, `sales_returns`, `data_imports`, `tenant_integrations`, `missions`, `mission_actions`, `ai_recommendations`) divalidasi secara terpusat di backend dan dieksekusi secara atomik menggunakan **Transactional PostgreSQL Driver + role `aibo_app` (`NOBYPASSRLS`) + `SET LOCAL` + `SELECT ... FOR UPDATE`** dengan urutan lock deterministik (`LCK-31`, `LCK-35`). Panggilan HTTP eksternal (WhatsApp/Gemini) dilarang dijalankan di dalam transaksi DB terbuka; kegagalan `lock_timeout` (`5s`) / konflik konkuren mengembalikan `409 Conflict` atau `503 Service Unavailable` tanpa meninggalkan mutasi parsial.
- Proses import bersifat idempotent per `(import_id, row_number)` agar tidak menyebabkan duplikasi pergerakan stok (`LCK-31`).
- Bukti foto/video retur kemasan terbuka disimpan di private Supabase Storage dan hanya diakses melalui *signed URL* berbatas waktu (`LCK-31`).
- Secret WhatsApp tidak pernah dikembalikan dalam API response mana pun maupun dicatat dalam `audit_logs` (`LCK-31`).
- Operasi penting harus menghasilkan audit log.
- Webhook dan request retry harus aman terhadap event duplikat.

### 7.1 Aturan API untuk Soft Delete, Deaktivasi, & Referensi Data Historis (`DBM-04` / `LCK-34`)

1. **Perilaku `DELETE` endpoint:** API publik/privat AIBO **tidak** menyediakan endpoint `DELETE` untuk resource master (`products`, `categories`, `suppliers`, `profiles`) maupun histori transaksi (`sales`, `purchase_orders`, `sales_returns`, `inventory_movements`, `audit_logs`, `missions`). Penghapusan baris child draft hanya terjadi secara internal di backend saat `PATCH /sales/{id}` (`sales.status = 'open' AND payment_status = 'unpaid'`) atau `PATCH /purchase-orders/{id}` (`purchase_orders.status IN ('draft', 'rejected')`).
2. **Perilaku `PATCH` untuk deaktivasi & reaktivasi:**
   - Master data (`PATCH /categories/{id}`, `PATCH /products/{id}`, `PATCH /suppliers/{id}`) dan pengguna (`PATCH /settings/employees/{id}`) menggunakan `{ "isActive": false }` untuk menonaktifkan dan `{ "isActive": true }` untuk mengaktifkan kembali sesuai RBAC (`LCK-26`), wajib mencatat `audit_logs`. Pada `profiles`, penonaktifan otomatis mengisi `deactivated_at = NOW()` dan mencabut sesi aktif pengguna; reaktivasi membersihkan `deactivated_at = NULL`.
   - Integrasi WhatsApp dinonaktifkan melalui `PATCH /settings/integrations/whatsapp` (`{ "isEnabled": false }`) atau diputus melalui `POST /settings/integrations/whatsapp/disconnect` (yang secara aman menghapus secret terenkripsi pada `tenant_integration_secrets` dan mencatat `audit_logs` tanpa nilai secret).
3. **Penolakan deaktivasi pada kondisi bisnis terlarang:**
   - `PATCH /settings/employees/{id}` (`isActive: false`): tolak `409 Conflict` jika target adalah **satu-satunya `Owner` aktif** tenant; tolak `422 Unprocessable Entity` jika menonaktifkan diri sendiri; tolak `403 Forbidden` jika `Manager` mencoba menonaktifkan akun `Owner` atau `Manager` lain (`LCK-26`).
   - `PATCH /products/{id}` (`isActive: false`): tolak `409 Conflict` jika produk masih berada pada transaksi POS terbuka (`sales.status IN ('open', 'pending_payment')`) atau PO aktif (`purchase_orders.status IN ('pending_approval', 'approved', 'sent', 'confirmed', 'partially_received')`). Penonaktifan produk tidak mengosongkan stok otomatis; penyesuaian stok tetap mengikuti `POST /inventory/adjustments` (`LCK-28`).
   - `PATCH /categories/{id}` (`isActive: false`): tolak `409 Conflict` jika masih ada produk aktif (`products.is_active = true`) yang menggunakan kategori tersebut.
   - `PATCH /suppliers/{id}` (`isActive: false`): tolak `409 Conflict` jika supplier masih memiliki PO aktif (`purchase_orders.status IN ('pending_approval', 'approved', 'sent', 'confirmed', 'partially_received')`).
4. **Validasi referensi data historis & filter default:**
   - Endpoint pembuatan/pengubahan transaksi baru (`POST/PATCH /sales`, `POST/PATCH /purchase-orders`, `POST/PATCH /products`) wajib menolak (`422`) referensi ke produk, kategori, atau supplier yang berstatus `is_active = false`.
   - Daftar operasional (`GET /products`, `GET /categories`, `GET /suppliers`, `GET /settings/employees`) secara default hanya menampilkan `is_active = true`, dengan filter opsional `includeInactive=true` bagi Owner/Manager.
   - Endpoint histori & laporan (`GET /sales`, `GET /sales/{id}`, `GET /purchase-orders/{id}`, `GET /inventory/movements`, `GET /reports/*`, `GET /analytics/*`) wajib tetap menampilkan data dan relasi entitas historis meskipun master datanya telah berstatus `is_active = false` (dijaga oleh `ON DELETE RESTRICT` dan snapshot `sale_items`).

## 8. Keamanan API (`API-03` / `LCK-36`)

- Wajib autentikasi sesi server-managed (`HttpOnly: true`, `Secure: true` non-dev, `SameSite: 'Lax'`, `Path: '/'` via `@supabase/ssr` `createServerClient`) untuk seluruh endpoint privat.
- Terapkan authorization per role dan per resource, tenant isolation di server, serta `FORCE ROW LEVEL SECURITY` di database (`LCK-33`, `LCK-35`).
- **Perlindungan kolom biaya sensitif (`MED-02`, `LCK-33`):** Seluruh akses ke tabel biaya sensitif wajib melalui backend Next.js (role `aibo_app` `NOBYPASSRLS`, bukan PostgREST langsung); backend mengembalikan DTO tanpa `purchase_price`, `unit_cost`, dan `unit_cost_snapshot` untuk `Cashier`.
- Terapkan validasi Zod di backend untuk seluruh 100 endpoint (§2.5).
- **Batas Ukuran Payload & Upload (`LCK-36`, `LCK-39`):**
  - Request JSON API standar: maks **`256 KB`** (khusus `POST /webhooks/whatsapp`: maks **`1 MB`**).
  - Dokumen bisnis onboarding (`onboarding-documents` privat via presign): format **`PDF`** (`application/pdf`), **`JPEG`** (`image/jpeg`), **`PNG`** (`image/png`), maks **`10 MB/file`**, maks **`5 file`** per aplikasi onboarding (`LCK-39`).
  - Import CSV/XLSX (`data-imports` privat via presign → `POST /onboarding/imports/preview`): maks **`10 MB`** dan maks **`10.000 baris`** per file (validasi MIME + *magic bytes* + `actualSizeBytes === declaredSizeBytes` + anti-zip-bomb XLSX).
  - Bukti foto/video retur kemasan terbuka (`return-evidence` privat via presign → `POST /sales/{id}/returns`, `LCK-31`, `LCK-39`): foto maks **`10 MB/file`** (`image/jpeg`, `image/png`, `image/webp`), video maks **`25 MB/file`** (`video/mp4`, `video/webm`), maks **`3 file`** per pengajuan retur.
  - Upload **`<= 6 MB`** memakai Standard Signed Upload (`PUT`, `upsert: false`); upload **`> 6 MB`** memakai Resumable TUS (`tus-js-client@4.3.1`, header `x-signature`, chunk `6 MB`); batas commit eksklusif ketat **`now < quotaReleaseAt`** (`2 jam 10 mnt`, ditolak `410 UPLOAD_EXPIRED` jika `now >= quotaReleaseAt`). Payload melebihi batas mengembalikan `413 Payload Too Large` (atau `422` bila melebihi `10.000 baris` / `5 file` / `3 file` / mismatch ukuran/magic bytes).
- **CSRF Protection (`LCK-36`, `LCK-39`):** Seluruh mutasi berbasis cookie (`POST`, `PUT`, `PATCH`) wajib lolos: (1) cookie `SameSite=Lax` + `HttpOnly` + `Secure` (non-dev); (2) tolak `Sec-Fetch-Site: cross-site` (`403 CSRF_FORBIDDEN`); (3) validasi *exact match* header `Origin` (fallback `Referer`; tolak `403 CSRF_ORIGIN_MISSING` bila keduanya absen); (4) wajib `Content-Type: application/json` (tolak `application/x-www-form-urlencoded` / `text/plain` / `multipart/form-data` dengan `415`, karena seluruh transfer file biner langsung ke Supabase Storage via Signed Upload URL per `LCK-39`). **Pengecualian non-cookie:** `GET`/`HEAD`/`OPTIONS`, `POST /webhooks/whatsapp` (HMAC-SHA256), `POST /applications/uploads/presign`, `POST /applications`, `POST /applications/{id}/uploads/presign`, & `POST /applications/{id}/resubmit` (publik / `X-Application-Token`), `POST /settings/employees/invitations/accept` tanpa cookie sesi, dan cron internal (`CRON_SECRET`).
- **CORS (`LCK-36`):** Default **same-origin** (tidak mengirim `Access-Control-Allow-Origin` secara default). Jika `ALLOWED_CORS_ORIGINS` dikonfigurasi, hanya *exact origin match*; **wildcard `*` dilarang** untuk credentialed requests. `Access-Control-Allow-Methods: GET, POST, PUT, PATCH, OPTIONS` (tanpa `DELETE` per `LCK-34`), `Access-Control-Allow-Headers: Content-Type, Authorization, X-Application-Token, X-Idempotency-Key, X-Request-Id`, `Access-Control-Expose-Headers: X-Request-Id, Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset`, preflight `OPTIONS` → `204` (`Max-Age: 600`, `Vary: Origin`).
- **Security Headers & Cache Control (`LCK-36`, `LCK-39`):** Terapkan CSP per-request nonce (`frame-ancestors 'none'`, `img-src`/`media-src`/`connect-src` terbatas ke origin aplikasi serta host eksak Supabase Storage `https://<project-ref>.supabase.co` dan `https://<project-ref>.storage.supabase.co` untuk TUS, bukan wildcard `*.supabase.co`), HSTS bertahap (`max-age=86400` staging → `31536000; includeSubDomains` prod), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=(), usb=()`, `X-Frame-Options: DENY`, serta `Cache-Control: no-store, no-cache, must-revalidate, private` + `Pragma: no-cache` + `Vary: Cookie, Authorization, Origin` pada seluruh response API sensitif (`/onboarding/imports/templates/{type}` boleh `private, max-age=3600`).
- **Idempotency & Redaksi Log:** Gunakan `idempotency_keys` pada transaksi penjualan, penyesuaian stok, pembuatan PO, penerimaan barang, retur, commit upload, dan operasi eksternal; simpan semua secret hanya di server-side dan redaksi seluruh secret serta query string `?token=` Signed URL dari log.

### 8.1 Distributed Rate Limiting & Pemetaan Seluruh 100 Endpoint (`API-03` / `LCK-36` & `INF-02` / `LCK-39`)

- **Store Multi-Instance:** **Upstash Redis HTTP/REST (Sliding Window)** — tidak menggunakan in-memory rate limiter untuk staging/production multi-instance dan tidak menambah tabel ke 41 tabel MVP. *(Evaluasi biaya Upstash Redis wajib diselesaikan sebelum production.)*
- **Dimensi Kunci:** Endpoint terautentikasi menerapkan rate limit berdasarkan dimensi yang sesuai dengan profilnya, seperti `user`, `tenant`, dan `concurrency`. Kombinasi dimensi ditentukan per endpoint. Endpoint publik/non-sesi menggunakan **Trusted IP** (diambil dari header proxy terpercaya sesuai konfigurasi `INF-03` + normalisasi IPv6 `/64`; **dilarang mempercayai `X-Forwarded-For` mentah dari client**).
- **Response `429 Too Many Requests`:** Wajib menyertakan header `Retry-After` (detik), `X-RateLimit-Limit`, `X-RateLimit-Remaining`, dan `X-RateLimit-Reset` (Unix epoch), dengan body error `code: "RATE_LIMIT_EXCEEDED"` (§2.3).
- **Kebijakan Fail-Open POS Terbatas (`RL-05` saja) vs Fail-Closed (`85 endpoint`):**
  - Hanya **12 endpoint kontinuitas POS (`RL-05`)** yang boleh *fail-open terbatas* saat Upstash Redis gagal/timeout, dengan **5 safeguard wajib**: (1) timeout cepat `150–250 ms` + circuit breaker (terbuka `30 dtk` setelah `5` kegagalan beruntun dalam `10 dtk`); (2) emergency local per-instance cap (**`60 req/mnt/user`**, **`200 req/mnt/tenant`**) agar tidak menjadi celah tanpa batas; (3) structured log `RATE_LIMITER_DEGRADED` + alert ops segera; (4) deteksi abuse (`RATE_LIMIT_ABUSE_DURING_DEGRADED`) bila menembus local cap; (5) *half-open probe* otomatis tiap `30 dtk` (`2` respons sehat → tutup circuit & log `RATE_LIMITER_RECOVERED`).
  - Seluruh **85 endpoint lainnya (`RL-01`–`RL-04`, `RL-06`–`RL-09`, `RL-11`) wajib fail-closed (`503 Service Unavailable`)** saat Redis tidak tersedia (termasuk seluruh 3 endpoint presign upload `LCK-39`). `RL-10` (`/webhooks/whatsapp`) memverifikasi HMAC-SHA256 terlebih dahulu + local cap + deduplikasi `webhook_events`.

| Profil | Jml | Dimensi | Batas & Burst / Concurrency | Saat Redis Down | Endpoint Terpetakan (Total = 100 Endpoint) |
|---|---:|---|---|---|---|
| **RL-00** | 1 | Edge IP | `120 req/mnt/IP` (probe) | Bypass | `GET /health` |
| **RL-01** | 2 | Trusted IP | `3 req/jam/IP`, burst `2/10 mnt` (+ maks 5 pending file/IP/jam untuk presign) | **Fail-Closed** | `POST /applications/uploads/presign`, `POST /applications` |
| **RL-02** | 3 | Trusted IP + `{id}` | `15 req/15 mnt/IP`, `30 req/15 mnt/{id}`, burst `3/10 dtk` (+ maks 5 file/aplikasi) | **Fail-Closed** | `GET /applications/{id}`, `POST /applications/{id}/uploads/presign`, `POST /applications/{id}/resubmit` |
| **RL-03** | 1 | Trusted IP (+ `user`) | `10 req/15 mnt/IP`, burst `3/10 dtk` | **Fail-Closed** | `POST /settings/employees/invitations/accept` |
| **RL-04** | 5 | `user` + `tenant` | `20 req/jam/user`, `40 req/jam/tenant`, burst `5/mnt` | **Fail-Closed** | `POST /settings/employees/invitations`, `PATCH /settings/employees/{id}`, `PUT /settings/integrations/whatsapp`, `PATCH /settings/integrations/whatsapp`, `POST /settings/integrations/whatsapp/disconnect` |
| **RL-05** *(POS)* | 12 | `user` + `tenant` | **`120 req/mnt/user`**, **`600 req/mnt/tenant`**, burst `30/10 dtk/user` | **Fail-Open Terbatas** *(5 safeguard)* | `GET /me`, `GET /categories`, `GET /products`, `GET /products/{id}`, `GET /products/{id}/batches`, `GET /inventory`, `POST /sales`, `PATCH /sales/{id}`, `POST /sales/{id}/pay`, `GET /sales`, `GET /sales/{id}`, `POST /sales/{id}/cancel` |
| **RL-06** *(High-Risk)* | 15 | `user` + `tenant` | `30 req/mnt/user`, `120 req/mnt/tenant`, burst `10/10 dtk/user` (`POST /uploads/presign`: + maks 10 pending aktif `ZSET` / tenant & sub-limit `RL-07` untuk `data_import`) | **Fail-Closed** | `POST /uploads/presign`, `POST /inventory/adjustments`, `POST /sales/{id}/void`, `POST /sales/{id}/returns`, `POST /sales/{id}/returns/{returnId}/approve`, `/reject`, `/inspect`, `/complete`, `/cancel`, `POST /purchase-orders/{id}/approve`, `/reject`, `/send`, `/cancel`, `/short-close`, `/receipts` |
| **RL-07** *(Import/Export)* | 3 | `user` + `tenant` + `concurrency` | `5 req/10 mnt/user`, `15 req/jam/tenant`, maks **2 job aktif/tenant** | **Fail-Closed** | `POST /onboarding/imports/preview`, `POST /onboarding/imports/{id}/commit`, `POST /reports/exports` |
| **RL-08** *(AI Chat)* | 1 | `user` + `tenant` (mnt+jam) | **`10 req/mnt/user`**, **`30 req/mnt/tenant`**, **`100 req/jam/tenant`**, burst `3/10 dtk` | **Fail-Closed** | `POST /ai/chat` |
| **RL-09** *(AI Analysis)* | 1 | **`tenant` + `concurrency`** | **`3 req/10 mnt/tenant`**, maks **1 job berjalan/tenant** | **Fail-Closed** | `POST /ai/analyses` |
| **RL-10** *(Webhook)* | 2 | Trusted IP (+ HMAC) | `300 req/mnt/IP`, burst `60/5 dtk` | HMAC-first + local cap + dedup DB | `GET /webhooks/whatsapp`, `POST /webhooks/whatsapp` |
| **RL-11** *(General Auth)* | 54 | `user` + `tenant` | `120 req/mnt/user`, `600 req/mnt/tenant`, burst `40/10 dtk/user` | **Fail-Closed** | Seluruh 54 endpoint terautentikasi lainnya: `POST /onboarding`, `GET /onboarding/imports/templates/{type}`, `POST /onboarding/imports/{id}/cancel`, `GET /onboarding/imports/{id}`, `GET /onboarding/imports/{id}/errors`, `GET /dashboard/overview`, `/brief`, `/alerts`, `GET /notifications`, `POST /notifications/{id}/read`, `/read-all`, `POST /categories`, `PATCH /categories/{id}`, `POST /products`, `PATCH /products/{id}`, `GET /inventory/expiring`, `/movements`, `GET /sales/{id}/returns`, `GET /suppliers`, `POST /suppliers`, `PATCH /suppliers/{id}`, `POST /purchase-orders`, `GET /purchase-orders`, `GET /purchase-orders/{id}`, `PATCH /purchase-orders/{id}`, `POST /purchase-orders/{id}/submit`, `/confirm`, `GET /purchase-orders/{id}/receipts`, `GET /analytics/sales`, `/products`, `GET /ai/conversations`, `GET /ai/conversations/{id}/messages`, `GET /ai/analyses/{id}`, `GET /ai/recommendations`, `POST /ai/recommendations/{id}/approve`, `/reject`, `/cancel`, `GET /missions`, `POST /missions`, `GET /missions/{id}`, `PATCH /missions/{id}`, `POST /missions/{id}/actions`, `/approve`, `/cancel`, `GET /missions/{id}/timeline`, `GET /reports`, `/reports/sales`, `/reports/inventory`, `GET /reports/exports/{id}`, `GET /settings/business`, `PATCH /settings/business`, `GET /settings/subscription`, `GET /settings/employees`, `GET /settings/integrations` |

*(Catatan: Sign-in, sign-out, reset password, dan MFA Supabase Auth dilindungi rate limit autentikasi `10 req/15 mnt/IP`, burst `5/10 dtk` di luar 100 route `/api/v1/*`.)*

## 9. Integrasi eksternal

### Gemini API (`LCK-03`, `LCK-37`, `LCK-38`)

Hanya backend yang memanggil Gemini melalui adapter server-side (`@google/genai@3.12.0`, `GEMINI_DEFAULT_MODEL=gemini-3.8-flash` + `GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite`; larangan alias `-latest`/`-preview`/`-exp` di staging/production; tanpa `temperature`/`top_p`/`top_k`, memakai `ThinkingConfig` sesuai capability profile tiap model). Backend bertugas membentuk konteks tenant teragregasi, menghitung metrik deterministik, membatasi token eksak (`8.000/1.500` Chat, `12.000/2.048` Morning Brief, `16.000/4.096` Analysis), menerapkan deadline (`25s`/`75s`/`110s`) dan Unified Total Call Budget (`2`/`3`/`3`, `httpOptions.retryOptions.attempts = 1`, `automaticContinuation: false`, patuhi `Retry-After`), memvalidasi output dengan Zod `4.6.7` `.strict()` (root & seluruh nested object, `z.toJSONSchema()` subset JSON Schema Gemini), serta melarang automatic Function Calling/Tool Execution ke DB/POS/PO/WhatsApp.

### WhatsApp Business Cloud API

Hanya backend yang mengirim pesan. Simpan ID pesan provider dan status pengiriman. Webhook harus diverifikasi dan dideduplikasi. Detail template pesan, nomor bisnis, dan aturan konfirmasi supplier masih TBD.

## 10. Keputusan yang masih terbuka

1. Mekanisme validasi balasan konfirmasi supplier pada webhook WhatsApp (`PBR-08`).
2. Strategi ekspor laporan sync vs async untuk file kecil vs besar (`API-04`).
3. Strategi realtime update vs polling untuk Dashboard & Missions (`API-06`).

## 11. Kriteria penerimaan API

- Request tanpa sesi valid ditolak pada endpoint privat.
- Pengguna tenant A tidak dapat membaca atau mengubah resource tenant B.
- Role tanpa izin tidak dapat menjalankan operasi terlarang: Cashier ditolak pada `/inventory/adjustments`, `/sales/{id}/void`, `/purchase-orders/{id}/receipts`, approval retur, dan approval PO; Cashier tidak menerima field `purchase_price`/`unit_cost`/`unit_cost_snapshot` (dan browser tidak memiliki akses Supabase Data API langsung ke tabel tersebut) serta hanya melihat transaksi miliknya sendiri (`sales.cashier_id = auth.uid()`); Owner tidak dapat melakukan fallback void transaksi terbayar; Manager dapat mengundang/mengubah/menonaktifkan/mengaktifkan kembali akun Cashier (tercatat di `audit_logs`) tetapi ditolak bila mencoba mengelola Owner/Manager lain atau menaikkan hak akses sendiri (`LCK-23`, `LCK-26`, `LCK-32`, `HIGH-01`, `MED-02`).
- Transaksi penjualan mengikuti alur `open` → `pending_payment` → `completed` (stok hanya berkurang atomik saat `completed`; transaksi belum dibayar tidak dianggap lunas dan tidak mengurangi stok), menggunakan 1 metode pembayaran (`cash`, `debit`, `credit_card`, `transfer`, `qris_manual` non-tunai dengan `paymentVerificationSource = 'manual_cashier'`, tanpa klaim verifikasi otomatis gateway), menerapkan pajak tingkat tenant (`inclusive`/`exclusive`, default `0%`), diskon item/transaksi, validasi `allow_decimal_quantity`, batas keras `CHECK (quantity >= 0)`, serta FEFO secara atomik (`MED-04`).
- Retur mengikuti alur `submitted` → `approved` → `inspected` → `completed`, mewajibkan bukti foto/video (di private Supabase Storage), struk/bukti pembelian, dan alasan untuk kemasan terbuka, mendukung fallback approval Owner (termasuk penentuan metode refund alternatif saat Owner menjadi fallback approver, wajib alasan & audit log), *exchange* terhubung ke transaksi baru dengan perhitungan selisih harga, dan barang gagal inspeksi dicatat sebagai `disposition = 'write_off'` tanpa mengurangi stok aktif untuk kedua kalinya (`MED-01`, `LCK-31`).
- `GET /api/v1/applications/{id}` memvalidasi token akses aplikasi (hash terikat `{id}`, non-expired, non-revoked) dan hanya mengembalikan informasi status pendaftaran tanpa dokumen bisnis atau data operasional tenant (`LOW-03`).
- Import CSV/XLSX menyediakan 3 template resmi, *dry-run preview*, pembatalan pra-commit, dan *partial success* yang idempotent per baris dengan laporan baris gagal (`LCK-29`, `LCK-31`).
- Retry dengan idempotency key yang sama tidak menggandakan transaksi.
- Perubahan PO yang sudah `approved` mewajibkan persetujuan ulang sebelum dapat dikirim; pembatalan PO mematuhi batas role (Manager hanya `draft`/`pending_approval`/`rejected`; `approved`/`sent`/`confirmed` wajib Owner; `confirmed` hanya jika 0 barang diterima); penerimaan barang diizinkan mulai status `sent` tanpa menunggu konfirmasi WA; *short-close* hanya oleh Owner dengan alasan & audit log tanpa status baru (`LCK-31`).
- Pengiriman pesan supplier mensyaratkan toggle `is_enabled = true` AND status koneksi `connected` (terpisah), tidak otomatis menandai pesanan sebagai `confirmed`, dan secret WhatsApp tidak pernah muncul dalam API response maupun `audit_logs` (`LCK-31`).
- Webhook WhatsApp memverifikasi `GET` challenge serta signature `POST` (`X-Hub-Signature-256`), dan event duplikat tidak menggandakan perubahan status.
- AI hanya menerima konteks tenant aktif, mematuhi aturan *cold start* (`<7d`/`7–29d`/`≥30d`), rekomendasi yang tidak ditinjau kedaluwarsa dalam 7 hari, mendukung pembatalan `approved` → `cancelled` sebelum konversi ke Mission, dan tidak menjadi sumber angka KPI (`LCK-30`, `LCK-31`).
- Penolakan/kedaluwarsanya sebuah `mission_action` tidak otomatis mengakhiri `missions` (Mission tetap di Waiting untuk action pengganti atau penutupan eksplisit Owner/Manager dengan alasan & audit log), dan seluruh persetujuan/eksekusi tindakan dapat ditelusuri melalui audit/action history (`LCK-31`).

## 12. Catatan status

API Specification ini berstatus **Baseline v1.0 (Pra-Implementasi)** dan telah diselaraskan dengan seluruh keputusan terkunci (`LCK-01`–`LCK-39`, termasuk `DBM-01`–`DBM-06`, `API-03`, `AIB-01`, `INF-01`, dan `INF-02`), remediation Final Audit (`HIGH-01`–`LOW-03`), serta `DATABASE_SCHEMA.md`. **0 item `OPEN` wajib sebelum coding tersisa** pada `drafts/DECISION_LOG_DRAFT.md`; seluruh **100 endpoint** siap diturunkan menjadi kontrak Zod DTO bersama (§2.5) pada tahap implementasi.
