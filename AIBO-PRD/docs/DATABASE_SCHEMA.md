# AIBO — Database Schema

**Status:** Baseline v1.0 *(Pra-Implementasi; syarat OPEN wajib sebelum coding tercatat di `drafts/DECISION_LOG_DRAFT.md`)*  
**Product:** AIBO — Artificial Intelligence Bisnis Operasional  
**Database:** PostgreSQL (Supabase)

> Dokumen ini merupakan baseline spesifikasi skema database AIBO yang telah diselaraskan dengan `LCK-01`–`LCK-39` (termasuk `DBM-01`–`DBM-06`, `API-03`, `AIB-01`, `INF-01` dengan driver `postgres@4.3.0`, dan `INF-02` Supabase Storage tanpa mengubah struktur 41 tabel MVP). Seluruh kolom status menggunakan tipe `text` dengan constraint `CHECK` (bukan PostgreSQL `ENUM`). File migrasi SQL dan eksekusi test belum dilakukan; **0 item `OPEN` wajib sebelum coding tersisa** (18 item `OPEN` `Boleh Ditunda` tercatat di `drafts/DECISION_LOG_DRAFT.md`).

## 1. Prinsip desain

1. **Multi-tenant:** setiap supermarket menjadi satu `tenant`. Data operasional milik tenant harus memiliki `tenant_id`.
2. **Tanpa multi-cabang:** satu tenant merepresentasikan satu lokasi supermarket. Tidak ada tabel cabang atau pemilih cabang.
3. **Satu akun = satu tenant:** satu akun pengguna tenant hanya memiliki satu profil dan satu `tenant_id`; tidak ada *tenant switcher*.
4. **Pemisahan System Administrator:** identitas dan data administrasi platform ditempatkan pada batas arsitektur terpisah (schema `platform`), bukan role di `profiles`.
5. **Isolasi data:** akses data tenant dibatasi melalui composite foreign key, RLS, dan pemeriksaan otorisasi di server.
6. **AI bukan sumber perhitungan utama:** backend menghitung metrik numerik, lalu mengirim ringkasan yang relevan ke Gemini.
7. **Periode analisis AI:** default analisis penjualan menggunakan rolling 30 hari terakhir. Data lama tetap disimpan untuk laporan historis.
8. **Human-in-the-loop:** rekomendasi AI yang berdampak pada operasional (termasuk PO) harus disetujui pengguna berwenang sebelum dieksekusi.
9. **Integritas stok & FEFO:** stok **tidak boleh negatif** (`CHECK (quantity >= 0)` mutlak tanpa konfigurasi override tenant per `LCK-28`), setiap perubahan wajib memiliki `inventory_movements`, produk mendukung batch dan tanggal kedaluwarsa (FEFO), serta atribut `allow_decimal_quantity` (`LCK-25`).
10. **Soft delete & Auditability:** entitas master/histori penting tidak dihapus fisik; perubahan penting dan tindakan operasional wajib dapat ditelusuri.

## 2. Entitas dan relasi utama

```mermaid
erDiagram
    tenants ||--o{ profiles : has
    tenants ||--o{ user_invitations : invites
    tenants ||--o{ tenant_subscriptions : subscribes
    subscription_plans ||--o{ tenant_subscriptions : defines
    tenant_subscriptions ||--o{ subscription_payments : paid_by
    tenants ||--o{ categories : has
    tenants ||--o{ products : has
    tenants ||--o{ inventory : tracks
    products ||--o{ product_batches : tracked_by
    tenants ||--o{ suppliers : works_with
    tenants ||--o{ sales : records
    tenants ||--o{ purchase_orders : creates
    tenants ||--o{ ai_conversations : chats
    tenants ||--o{ ai_recommendations : receives
    tenants ||--o{ missions : tracks
    tenants ||--o{ notifications : notifies
    tenants ||--o{ audit_logs : records

    products ||--o{ inventory : stocked_as
    products ||--o{ inventory_movements : moves
    products ||--o{ sale_items : sold_as
    products ||--o{ purchase_order_items : ordered_as
    sales ||--|{ sale_items : contains
    sales ||--o{ sales_returns : may_have
    sales_returns ||--|{ sales_return_items : contains
    suppliers ||--o{ purchase_orders : receives
    purchase_orders ||--|{ purchase_order_items : contains
    purchase_orders ||--o{ goods_receipts : fulfilled_by
    goods_receipts ||--|{ goods_receipt_items : contains
    ai_conversations ||--o{ ai_messages : contains
    ai_analysis_runs ||--o{ ai_recommendations : generates
    ai_recommendations ||--o{ missions : may_create
    missions ||--o{ mission_actions : contains
```

## 3. Tabel inti

> **Konvensi Skema Global (`DBM-01` / `LCK-32`):** (1) Seluruh Primary Key `id` bertipe `uuid PRIMARY KEY DEFAULT gen_random_uuid()`, kecuali `profiles.id` yang merujuk langsung ke `auth.users(id)`. (2) Seluruh kolom `created_at` dan `updated_at` bertipe `timestamptz NOT NULL DEFAULT NOW()`. (3) Seluruh kolom status dan nilai terkendali memakai tipe `text` + constraint `CHECK` (bukan PostgreSQL `ENUM`). (4) MVP mencakup tepat **41 tabel** (38 di schema `public`, 3 di schema `platform`) dan **tidak** memiliki tabel `cashier_shifts` maupun kolom `shift_id` (`HIGH-01`).

### 3.1 `tenants`

Mewakili satu supermarket/lokasi usaha.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID tenant |
| `name` | text NOT NULL | Nama supermarket |
| `business_type` | text NOT NULL | Jenis usaha |
| `operating_duration` | text nullable | Lama bisnis beroperasi (diisi saat onboarding) |
| `employee_count` | integer nullable | Jumlah karyawan (`CHECK (employee_count IS NULL OR employee_count >= 1)`) |
| `setup_mode` | text nullable | `CHECK (setup_mode IS NULL OR setup_mode IN ('new_business', 'existing_business'))` |
| `onboarding_completed_at` | timestamptz nullable | Waktu onboarding selesai |
| `status` | text NOT NULL | `CHECK (status IN ('active', 'grace_period', 'suspended', 'expired'))`, default `'active'` |
| `timezone` | text NOT NULL | Zona waktu, default `'Asia/Jakarta'` |
| `currency` | char(3) NOT NULL | Mata uang, default `'IDR'` |
| `return_window_days` | integer NOT NULL | Batas pengajuan retur dalam hari, default `7` (`CHECK (return_window_days >= 0)`, dapat dikonfigurasi Owner) |
| `tax_enabled` | boolean NOT NULL | Default `false` (`LCK-22`: nonaktif default 0%; dapat diaktifkan Owner pada tingkat tenant) |
| `tax_rate` | numeric(5,2) NOT NULL | Default `0.00` (`CHECK (tax_rate >= 0 AND tax_rate <= 100)`) |
| `tax_mode` | text NOT NULL | `CHECK (tax_mode IN ('inclusive', 'exclusive'))`, default `'exclusive'` (`LCK-22`: ditentukan Owner pada tingkat tenant, bukan per produk) |
| `created_at` | timestamptz NOT NULL | Waktu dibuat (default `NOW()`) |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui (default `NOW()`) |

> **Catatan `LCK-28`:** Tidak ada kolom konfigurasi untuk mengizinkan stok negatif pada `tenants`. Batas `CHECK (quantity >= 0)` bersifat mutlak.

### 3.2 `profiles`

Profil pengguna operasional tenant yang terhubung ke Supabase Auth. Setiap akun pengguna hanya boleh terhubung ke satu tenant.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK/FK | Sama dengan `auth.users.id` |
| `tenant_id` | uuid NOT NULL FK | Tenant tempat pengguna terdaftar |
| `full_name` | text NOT NULL | Nama pengguna |
| `role` | text NOT NULL | `CHECK (role IN ('owner', 'manager', 'cashier'))` |
| `po_approval_limit` | numeric(14,2) nullable | Batas nominal persetujuan PO yang didelegasikan Owner ke Manager (`CHECK (po_approval_limit IS NULL OR po_approval_limit >= 0)`; `NULL` untuk Owner = tanpa batas) |
| `is_active` | boolean NOT NULL | Status akun, default `true` |
| `deactivated_at` | timestamptz nullable | Waktu penonaktifan akun |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui |

Constraint: `UNIQUE (tenant_id, id)`.

**Aturan:**
- Satu akun hanya memiliki satu profil dan satu `tenant_id`.
- Satu profil hanya terhubung ke satu tenant.
- Role yang diperbolehkan hanya `owner`, `manager`, dan `cashier`.
- System Administrator tidak disimpan sebagai role pada tabel `profiles`. Identitas dan autentikasinya dikelola secara terpisah pada schema `platform`.

### 3.2.1 `user_invitations`

Mengelola undangan staf (Manager/Cashier) oleh Owner atau sesuai delegasi.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID undangan |
| `tenant_id` | uuid NOT NULL FK | Tenant pengundang |
| `email` | text NOT NULL | Email penerima undangan |
| `role` | text NOT NULL | `CHECK (role IN ('manager', 'cashier'))` |
| `token_hash` | text NOT NULL UNIQUE | Hash SHA-256 token undangan (token mentah tidak disimpan) |
| `status` | text NOT NULL | `CHECK (status IN ('pending', 'accepted', 'expired', 'revoked'))`, default `'pending'` |
| `invited_by` | uuid NOT NULL | FK komposit `(tenant_id, invited_by)` → `profiles` |
| `expires_at` | timestamptz NOT NULL | Masa berlaku undangan: default **72 jam** sejak `created_at` (`LCK-27`) |
| `accepted_at` | timestamptz nullable | Waktu undangan diterima |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |

Constraint: `UNIQUE (token_hash)` dan partial unique index `(tenant_id, lower(email)) WHERE status = 'pending'` (mencegah duplikasi undangan aktif untuk email yang sama dalam satu tenant).

### 3.3 `categories`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID kategori |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `name` | text NOT NULL | Nama kategori |
| `description` | text nullable | Deskripsi |
| `is_active` | boolean NOT NULL | Status kategori (soft delete/arsip), default `true` |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui |

Constraint: `UNIQUE (tenant_id, id)` dan `UNIQUE (tenant_id, name)`.

### 3.4 `products`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID produk |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `category_id` | uuid nullable | FK komposit `(tenant_id, category_id)` → `categories` |
| `default_supplier_id` | uuid nullable | FK komposit `(tenant_id, default_supplier_id)` → `suppliers` (opsional) |
| `sku` | text NOT NULL | Kode internal produk |
| `barcode` | text nullable | Barcode |
| `name` | text NOT NULL | Nama produk |
| `description` | text nullable | Deskripsi |
| `unit` | text NOT NULL | Satuan stok/jual |
| `purchase_price` | numeric(14,2) NOT NULL | Harga beli acuan (`CHECK (purchase_price >= 0)`) — **kolom biaya sensitif** (tidak boleh diakses langsung browser/Data API maupun dikembalikan ke Cashier per `LCK-26` & §9) |
| `selling_price` | numeric(14,2) NOT NULL | Harga jual (`CHECK (selling_price >= 0)`) |
| `minimum_stock` | numeric(14,3) NOT NULL | Ambang stok minimum, default `0` (`CHECK (minimum_stock >= 0)`) |
| `track_expiry` | boolean NOT NULL | Apakah produk wajib mencatat batch & tanggal kedaluwarsa, default `false` |
| `allow_decimal_quantity` | boolean NOT NULL | Default `false` (`LCK-25`); diatur `true` untuk produk curah/timbangan; divalidasi backend dan wajib konsisten dengan `unit` |
| `is_active` | boolean NOT NULL | Status produk (arsip/soft delete), default `true` |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui |

Constraint: `UNIQUE (tenant_id, id)`, `UNIQUE (tenant_id, sku)`, dan partial unique index `(tenant_id, barcode) WHERE barcode IS NOT NULL`.

### 3.5 `inventory`

Saldo stok terkini agregat per produk.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID catatan stok |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `product_id` | uuid NOT NULL | FK komposit `(tenant_id, product_id)` → `products` |
| `quantity` | numeric(14,3) NOT NULL | Stok saat ini (`CHECK (quantity >= 0)` mutlak tanpa konfigurasi override tenant per `LCK-28`) |
| `updated_at` | timestamptz NOT NULL | Waktu saldo terakhir berubah |

Constraint: `UNIQUE (tenant_id, product_id)`. Perubahan saldo wajib dilakukan melalui transaksi backend atomik yang juga mencatat `inventory_movements`.

### 3.6 `product_batches`

Menyimpan stok per batch dan tanggal kedaluwarsa untuk mendukung metode **FEFO** (*First Expired, First Out*) sesuai `LCK-19`.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID batch |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `product_id` | uuid NOT NULL | FK komposit `(tenant_id, product_id)` → `products` |
| `batch_number` | text NOT NULL | Nomor/kode batch |
| `expiry_date` | date nullable | Tanggal kedaluwarsa (`NOT NULL` jika `products.track_expiry = true`) |
| `quantity` | numeric(14,3) NOT NULL | Sisa stok batch (`CHECK (quantity >= 0)`) |
| `unit_cost` | numeric(14,2) nullable | Harga beli per unit pada batch ini (`CHECK (unit_cost IS NULL OR unit_cost >= 0)`) — **kolom biaya sensitif** (hanya melalui backend untuk Owner/Manager; disembunyikan dari Cashier per `LCK-26` & §9) |
| `received_at` | timestamptz NOT NULL | Waktu batch diterima (default `NOW()`) |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui |

Constraint: `UNIQUE (tenant_id, id)`, `UNIQUE (tenant_id, product_id, batch_number)`. Indeks FEFO: `(tenant_id, product_id, expiry_date ASC NULLS LAST, received_at ASC) WHERE quantity > 0`.

**Aturan FEFO:** Saat transaksi penjualan mengurangi stok produk dengan `product_batches`, backend mengunci baris batch dengan `FOR UPDATE` berurutan berdasarkan `expiry_date ASC NULLS LAST, received_at ASC`, lalu mengalokasikan kuantitas dari batch yang paling cepat kedaluwarsa. Total `quantity` seluruh batch aktif disinkronkan dengan `inventory.quantity` dalam transaksi yang sama.

### 3.7 `inventory_movements`

Riwayat *append-only* setiap perubahan stok.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID pergerakan |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `product_id` | uuid NOT NULL | FK komposit `(tenant_id, product_id)` → `products` |
| `batch_id` | uuid nullable | FK komposit `(tenant_id, batch_id)` → `product_batches` |
| `movement_type` | text NOT NULL | `CHECK (movement_type IN ('sale', 'purchase', 'return', 'adjustment', 'correction', 'void_reversal', 'write_off'))` |
| `quantity_delta` | numeric(14,3) NOT NULL | Perubahan bertanda positif/negatif (`CHECK (quantity_delta <> 0)`) |
| `reference_type` | text nullable | Jenis dokumen sumber (`sale`, `goods_receipt`, `sales_return`, `stock_adjustment`, `data_import`, `void_reversal`, `manual_write_off`, dll.) |
| `reference_id` | uuid nullable | ID dokumen sumber |
| `idempotency_key` | text nullable | Kunci pencegah duplikasi pergerakan stok |
| `notes` | text nullable | Catatan/alasan (wajib untuk `adjustment`, `correction`, `write_off`) |
| `created_by` | uuid nullable | FK komposit `(tenant_id, created_by)` → `profiles` |
| `created_at` | timestamptz NOT NULL | Waktu tercatat |

Constraint: partial unique `(tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL`. Jangan mengubah atau menghapus histori pergerakan stok. Koreksi dilakukan dengan movement baru.

> **Semantik `write_off` (`MED-01`):** `inventory_movements` dengan `movement_type = 'write_off'` (`quantity_delta < 0`) digunakan **hanya** untuk mengeluarkan barang rusak/kedaluwarsa yang **masih tercatat dalam stok aktif** (`inventory`/`product_batches`). Barang **retur pelanggan yang gagal inspeksi** (`sales_return_items.disposition = 'write_off'`) **tidak** boleh membuat `inventory_movements` pengurangan stok karena stoknya sudah berkurang saat transaksi penjualan asal (mencegah pengurangan stok ganda).

## 4. Supplier dan pembelian

### 4.1 `suppliers`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID supplier |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `name` | text NOT NULL | Nama supplier |
| `contact_name` | text nullable | Nama kontak |
| `phone` | text nullable | Nomor telepon |
| `whatsapp_number` | text nullable | Nomor WhatsApp |
| `email` | text nullable | Email |
| `address` | text nullable | Alamat |
| `notes` | text nullable | Catatan |
| `is_active` | boolean NOT NULL | Status (soft delete/arsip), default `true` |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui |

Constraint: `UNIQUE (tenant_id, id)`.

### 4.2 `purchase_orders`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID pesanan |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `supplier_id` | uuid NOT NULL | FK komposit `(tenant_id, supplier_id)` → `suppliers` |
| `order_number` | text NOT NULL | Nomor pesanan (`UNIQUE (tenant_id, order_number)`) |
| `status` | text NOT NULL | `CHECK (status IN ('draft', 'pending_approval', 'approved', 'sent', 'confirmed', 'partially_received', 'received', 'rejected', 'cancelled'))`, default `'draft'` |
| `subtotal` | numeric(14,2) NOT NULL | Nilai item, default `0.00` (`CHECK (subtotal >= 0)`, dihitung server) |
| `notes` | text nullable | Catatan |
| `revision_number` | integer NOT NULL | Versi revisi PO, default `1` (`CHECK (revision_number >= 1)`) |
| `requires_reapproval` | boolean NOT NULL | Default `false`; bernilai `true` bila PO yang telah disetujui diubah (`LCK-20`) |
| `idempotency_key` | text nullable | Kunci pencegah duplikasi pembuatan PO |
| `submitted_by` | uuid nullable | FK komposit `(tenant_id, submitted_by)` → `profiles` |
| `submitted_at` | timestamptz nullable | Waktu pengajuan approval |
| `approved_by` | uuid nullable | FK komposit `(tenant_id, approved_by)` → `profiles` (Owner penuh / Manager sesuai `po_approval_limit`) |
| `approved_at` | timestamptz nullable | Waktu persetujuan |
| `rejected_by` | uuid nullable | FK komposit `(tenant_id, rejected_by)` → `profiles` |
| `rejected_at` | timestamptz nullable | Waktu penolakan |
| `rejection_reason` | text nullable | Alasan penolakan |
| `sent_at` | timestamptz nullable | Waktu pesan dikirim ke supplier |
| `confirmed_at` | timestamptz nullable | Waktu konfirmasi supplier tervalidasi |
| `confirmed_by` | uuid nullable | FK komposit `(tenant_id, confirmed_by)` → `profiles` (pengguna yang memvalidasi konfirmasi bila manual) |
| `confirmation_source` | text nullable | `CHECK (confirmation_source IS NULL OR confirmation_source IN ('webhook_interactive', 'manual_review'))` |
| `received_at` | timestamptz nullable | Waktu seluruh barang diterima (atau waktu *short-close*) |
| `is_short_closed` | boolean NOT NULL | Default `false`; bernilai `true` apabila Owner menutup PO parsial secara eksplisit (*short-close* per `LCK-31`, tanpa status baru) |
| `short_closed_by` | uuid nullable | FK komposit `(tenant_id, short_closed_by)` → `profiles` (eksklusif Owner) |
| `short_close_reason` | text nullable | Wajib diisi jika `is_short_closed = true` (tercatat di `audit_logs`) |
| `cancelled_by` | uuid nullable | FK komposit `(tenant_id, cancelled_by)` → `profiles` |
| `cancelled_at` | timestamptz nullable | Waktu pembatalan |
| `cancel_reason` | text nullable | Alasan pembatalan (wajib saat `cancelled`) |
| `created_by` | uuid NOT NULL | FK komposit `(tenant_id, created_by)` → `profiles` (manusia, bukan AI) |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui |

Constraint: `UNIQUE (tenant_id, id)`, `UNIQUE (tenant_id, order_number)`, partial unique `(tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL`, serta `CHECK (NOT is_short_closed OR (status = 'received' AND short_closed_by IS NOT NULL AND short_close_reason IS NOT NULL))` dan `CHECK (status <> 'cancelled' OR cancel_reason IS NOT NULL)`.

**Transisi Status PO yang Diizinkan (`LCK-20`, `LCK-31`):**
- `draft` → `pending_approval` | `cancelled` *(Owner atau Manager)*
- `pending_approval` → `approved` *(Owner penuh; Manager sesuai `po_approval_limit`)* | `rejected` | `cancelled` *(Owner atau Manager)*
- `rejected` → `draft` *(revisi)* | `cancelled` *(Owner atau Manager)*
- `approved` → `sent` *(hanya setelah Meta API mengembalikan `provider_message_id`)* | `pending_approval` *(wajib bila ada perubahan isi PO — `requires_reapproval = true`)* | `cancelled` *(**memerlukan persetujuan Owner**, wajib alasan & audit log)*
- `sent` → `confirmed` | `partially_received` *(barang boleh diterima tanpa menunggu konfirmasi WA supplier)* | `received` *(barang boleh diterima penuh tanpa menunggu konfirmasi WA)* | `cancelled` *(**memerlukan persetujuan Owner**, wajib alasan & belum ada penerimaan)*
- `confirmed` → `partially_received` | `received` | `cancelled` *(**eksklusif Owner**, hanya selama `SUM(quantity_received) = 0`, wajib alasan & audit log)*
- `partially_received` → `partially_received` *(penerimaan parsial lanjutan)* | `received` *(penerimaan penuh **atau** mekanisme **short-close oleh Owner** dengan alasan wajib & audit log, tanpa status baru)*
- **Status terminal:** `received`, `cancelled`. Validasi transisi dipusatkan di backend dengan *row locking* (`FOR UPDATE`).

### 4.3 `purchase_order_items`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID item |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `purchase_order_id` | uuid NOT NULL | FK komposit `(tenant_id, purchase_order_id)` → `purchase_orders` |
| `product_id` | uuid NOT NULL | FK komposit `(tenant_id, product_id)` → `products` |
| `quantity_ordered` | numeric(14,3) NOT NULL | Jumlah dipesan (`CHECK (quantity_ordered > 0)`) |
| `quantity_received` | numeric(14,3) NOT NULL | Jumlah diterima, default `0` (`CHECK (quantity_received >= 0)`) |
| `unit_cost` | numeric(14,2) NOT NULL | Harga satuan (`CHECK (unit_cost >= 0)`) |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |

Constraint: `UNIQUE (tenant_id, id)`.

### 4.3.1 `goods_receipts`

Mencatat penerimaan barang fisik (mendukung penerimaan bertahap/*partial receiving*).

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID penerimaan |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `purchase_order_id` | uuid NOT NULL | FK komposit `(tenant_id, purchase_order_id)` → `purchase_orders` |
| `receipt_number` | text NOT NULL | Nomor bukti terima (`UNIQUE (tenant_id, receipt_number)`) |
| `notes` | text nullable | Catatan kondisi pengiriman |
| `received_by` | uuid NOT NULL | FK komposit `(tenant_id, received_by)` → `profiles` |
| `received_at` | timestamptz NOT NULL | Waktu barang tiba dan diverifikasi (default `NOW()`) |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |

Constraint: `UNIQUE (tenant_id, id)`, `UNIQUE (tenant_id, receipt_number)`.

### 4.3.2 `goods_receipt_items`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID item penerimaan |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `goods_receipt_id` | uuid NOT NULL | FK komposit `(tenant_id, goods_receipt_id)` → `goods_receipts` |
| `purchase_order_item_id` | uuid NOT NULL | FK komposit `(tenant_id, purchase_order_item_id)` → `purchase_order_items` |
| `product_id` | uuid NOT NULL | FK komposit `(tenant_id, product_id)` → `products` |
| `batch_id` | uuid nullable | FK komposit `(tenant_id, batch_id)` → `product_batches` |
| `batch_number` | text nullable | Nomor batch yang diterima |
| `expiry_date` | date nullable | Tanggal kedaluwarsa (wajib bila `products.track_expiry = true`) |
| `quantity_received` | numeric(14,3) NOT NULL | Jumlah diterima pada kedatangan ini (`CHECK (quantity_received > 0)`) |
| `unit_cost` | numeric(14,2) NOT NULL | Harga beli satuan aktual (`CHECK (unit_cost >= 0)`) — hanya diakses Owner/Manager |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |

Penerimaan barang wajib berjalan dalam satu transaksi database atomik: membuat/memperbarui `product_batches`, menambah `inventory.quantity`, mencatat `inventory_movements` tipe `purchase`, memperbarui `purchase_order_items.quantity_received`, dan memperbarui status `purchase_orders` (`partially_received` atau `received`).

### 4.4 `supplier_messages`

Mencatat komunikasi WhatsApp terkait supplier/pesanan.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID pesan |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `supplier_id` | uuid NOT NULL | FK komposit `(tenant_id, supplier_id)` → `suppliers` |
| `purchase_order_id` | uuid nullable | FK komposit `(tenant_id, purchase_order_id)` → `purchase_orders` |
| `webhook_event_id` | uuid nullable | FK ke `webhook_events` (untuk pesan/status inbound) |
| `provider_message_id` | text nullable | ID pesan dari Meta WhatsApp Cloud API |
| `direction` | text NOT NULL | `CHECK (direction IN ('outbound', 'inbound'))` |
| `message_type` | text NOT NULL | Jenis pesan (`text`, `template`, `interactive`, dll.) |
| `content` | text nullable | Isi/teks pesan |
| `delivery_status` | text nullable | `CHECK (delivery_status IS NULL OR delivery_status IN ('queued', 'sent', 'delivered', 'read', 'failed'))` |
| `external_status_updated_at` | timestamptz nullable | Waktu update status terakhir dari provider |
| `error_code` | text nullable | Kode error dari provider bila gagal |
| `error_message` | text nullable | Ringkasan error (tanpa token/secret) |
| `received_at` | timestamptz nullable | Waktu diterima |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |

Pesan terkirim tidak otomatis berarti supplier menyetujui pesanan. Respons inbound harus diverifikasi dan dipetakan ke tenant, supplier, serta pesanan yang benar.

## 5. Penjualan dan retur

### 5.1 `sales`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID transaksi |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `receipt_number` | text NOT NULL | Nomor struk (`UNIQUE (tenant_id, receipt_number)`) |
| `cashier_id` | uuid NOT NULL | FK komposit `(tenant_id, cashier_id)` → `profiles`; acuan identitas kasir pembuat transaksi dan scoping riwayat transaksi Cashier (`cashier_id = auth.uid()`, `LCK-26`, `HIGH-01`; **MVP tidak menggunakan fitur cashier shift** dan tidak ada kolom `shift_id`) |
| `subtotal` | numeric(14,2) NOT NULL | Total sebelum diskon/pajak, default `0.00` (`CHECK (subtotal >= 0)`) |
| `discount_total` | numeric(14,2) NOT NULL | Total diskon per item dan per transaksi, default `0.00` (`CHECK (discount_total >= 0)`, `LCK-22`) |
| `tax_total` | numeric(14,2) NOT NULL | Total pajak dihitung backend, default `0.00` (`CHECK (tax_total >= 0)`, `LCK-22`) |
| `tax_rate_snapshot` | numeric(5,2) NOT NULL | Snapshot tarif pajak tenant saat transaksi, default `0.00` (`CHECK (tax_rate_snapshot >= 0 AND tax_rate_snapshot <= 100)`) |
| `tax_mode_snapshot` | text nullable | Snapshot mode pajak tenant (`CHECK (tax_mode_snapshot IS NULL OR tax_mode_snapshot IN ('inclusive', 'exclusive'))`; `NULL` bila pajak nonaktif) |
| `grand_total` | numeric(14,2) NOT NULL | Total akhir, default `0.00` (`CHECK (grand_total >= 0)`) |
| `payment_method` | text nullable | `CHECK (payment_method IS NULL OR payment_method IN ('cash', 'debit', 'credit_card', 'transfer', 'qris_manual'))`; **wajib `NOT NULL`** ketika `status IN ('pending_payment', 'completed')` (**1 metode pembayaran per transaksi**, tanpa *split payment* per `LCK-17`; `qris_manual` adalah pencatatan QRIS manual non-tunai tanpa payment gateway per `LCK-22`) |
| `payment_verification_source` | text nullable | `CHECK (payment_verification_source IS NULL OR payment_verification_source IN ('manual_cashier', 'payment_gateway_verified'))`; wajib diisi `'manual_cashier'` ketika pembayaran dicatat pada MVP (`LCK-22`: membedakan pencatatan kasir manual/QRIS manual dari verifikasi otomatis payment gateway; tidak boleh bernilai `'payment_gateway_verified'` tanpa integrasi & konfirmasi valid) |
| `payment_status` | text NOT NULL | `CHECK (payment_status IN ('unpaid', 'paid', 'refunded', 'partially_refunded'))`, default `'unpaid'` |
| `payment_reference` | text nullable | Nomor referensi non-tunai (opsional) |
| `amount_received` | numeric(14,2) nullable | Jumlah uang diterima (`CHECK (amount_received IS NULL OR amount_received >= 0)`) |
| `change_amount` | numeric(14,2) nullable | Uang kembalian (`CHECK (change_amount IS NULL OR change_amount >= 0)`) |
| `status` | text NOT NULL | `CHECK (status IN ('open', 'pending_payment', 'completed', 'cancelled', 'voided'))`, default `'open'` |
| `idempotency_key` | text nullable | Kunci pencegah transaksi/pembayaran ganda |
| `cancelled_by` | uuid nullable | FK komposit `(tenant_id, cancelled_by)` → `profiles` (Cashier boleh membatalkan `open`/`pending_payment`) |
| `cancelled_at` | timestamptz nullable | Waktu pembatalan |
| `cancel_reason` | text nullable | Alasan pembatalan |
| `void_requested_by` | uuid nullable | FK komposit `(tenant_id, void_requested_by)` → `profiles` |
| `void_approved_by` | uuid nullable | FK komposit `(tenant_id, void_approved_by)` → `profiles` (**eksklusif Manager** untuk transaksi `completed`/`paid`; **tidak ada fallback Owner** per `LCK-17` & `LCK-23`) |
| `voided_at` | timestamptz nullable | Waktu void |
| `void_reason` | text nullable | Alasan void |
| `sold_at` | timestamptz nullable | Waktu transaksi selesai (`completed`); wajib `NOT NULL` ketika `status = 'completed'` |
| `created_at` | timestamptz NOT NULL | Waktu dibuat (default `NOW()`) |
| `updated_at` | timestamptz NOT NULL | Waktu terakhir diperbarui (default `NOW()`; diperbarui saat `PATCH /sales/{id}` dan perubahan status) |

Constraint: `UNIQUE (tenant_id, id)`, `UNIQUE (tenant_id, receipt_number)`, partial unique `(tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL`, `CHECK (status <> 'completed' OR (payment_status IN ('paid', 'refunded', 'partially_refunded') AND payment_method IS NOT NULL AND payment_verification_source IS NOT NULL AND sold_at IS NOT NULL))`, serta `CHECK (status <> 'voided' OR (void_approved_by IS NOT NULL AND voided_at IS NOT NULL AND void_reason IS NOT NULL))`.

**Matriks Transisi Status Penjualan (`sales.status` & `payment_status`, selaras dengan `DBM-03` & `MED-04`):**
- **`open` (`payment_status = 'unpaid'`):** dibuat melalui `POST /sales`; item & diskon masih dapat ditambahkan/diubah melalui `PATCH /sales/{id}`; **tidak mengurangi stok** dan **tidak dianggap lunas**.
  - → `pending_payment` (`unpaid`): ketika proses pembayaran dimulai (`POST /sales/{id}/pay`); item dikunci untuk validasi pembayaran.
  - → `cancelled` (`unpaid`): dapat dibatalkan oleh Cashier tanpa persetujuan Manager (`POST /sales/{id}/cancel`); tanpa pergerakan stok.
- **`pending_payment` (`payment_status = 'unpaid'`):** pembayaran sedang dicatat & divalidasi backend; **belum mengurangi stok** dan **belum lunas**.
  - → `completed` (`paid`): hanya setelah pembayaran tervalidasi backend; **pengurangan stok (`inventory`, `product_batches` FEFO, `inventory_movements` tipe `sale`) dilakukan secara atomik** pada transisi ini.
  - → `cancelled` (`unpaid`): dapat dibatalkan oleh Cashier tanpa persetujuan Manager (`POST /sales/{id}/cancel`) bila pembayaran gagal/dibatalkan; tanpa pergerakan stok.
- **`completed` (`payment_status = 'paid'` / `'partially_refunded'` / `'refunded'`):** transaksi selesai dan lunas.
  - → `voided` (`refunded`): **eksklusif persetujuan Manager** tanpa fallback Owner (`POST /sales/{id}/void`, `LCK-23`); wajib alasan & audit log; mengembalikan stok secara atomik via `inventory_movements` tipe `void_reversal`.
- Transisi yang melompati tahapan (mis. `open` langsung ke `voided`, atau `cancelled` ke `completed`) **wajib ditolak backend (`409 Conflict` / `422 Unprocessable Entity`)**.

### 5.2 `sale_items`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID item |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `sale_id` | uuid NOT NULL | FK komposit `(tenant_id, sale_id)` → `sales` |
| `product_id` | uuid NOT NULL | FK komposit `(tenant_id, product_id)` → `products` |
| `batch_id` | uuid nullable | FK komposit `(tenant_id, batch_id)` → `product_batches` (jejak FEFO; diisi saat transaksi diselesaikan `completed`; bila satu item mengambil multi-batch, buat baris per alokasi batch atau gunakan tabel alokasi terpisah) |
| `product_name_snapshot` | text NOT NULL | Nama produk saat transaksi |
| `sku_snapshot` | text nullable | SKU saat transaksi |
| `quantity` | numeric(14,3) NOT NULL | Jumlah (`> 0`) |
| `unit_price` | numeric(14,2) NOT NULL | Harga jual saat transaksi (`>= 0`) |
| `unit_cost_snapshot` | numeric(14,2) nullable | Harga beli acuan/batch saat transaksi (untuk estimasi HPP, menunggu `DBM-07`) — **kolom biaya sensitif** (hanya melalui backend untuk Owner/Manager; disembunyikan dari Cashier per `LCK-26` & §9) |
| `discount_amount` | numeric(14,2) NOT NULL | Diskon item, default `0.00` (`CHECK (discount_amount >= 0)`) |
| `line_total` | numeric(14,2) NOT NULL | Total item (`CHECK (line_total >= 0)`) |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |

Constraint: `UNIQUE (tenant_id, id)`, `UNIQUE (tenant_id, id, sale_id, product_id)`. Snapshot nama dan harga menjaga laporan historis tetap benar ketika data produk berubah.

### 5.3 `sales_returns`

Mendukung retur (*refund*) dan penukaran barang (*exchange*) sesuai `LCK-18` dan `LCK-23`.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID retur |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `sale_id` | uuid NOT NULL | FK komposit `(tenant_id, sale_id)` → `sales` |
| `return_number` | text NOT NULL | Nomor retur (`UNIQUE (tenant_id, return_number)`) |
| `return_type` | text NOT NULL | `CHECK (return_type IN ('refund', 'exchange'))` |
| `exchange_sale_id` | uuid nullable | FK komposit `(tenant_id, exchange_sale_id)` → `sales` (wajib terhubung ke transaksi penjualan baru bila `return_type = 'exchange'` per `LCK-23`) |
| `price_difference` | numeric(14,2) NOT NULL | Default `0.00`; dihitung backend untuk *exchange* (`> 0` pelanggan membayar selisih kurang, `< 0` toko mengembalikan selisih lebih, `0` impas per `LCK-23`) |
| `exchange_settlement_type` | text nullable | `CHECK (exchange_settlement_type IS NULL OR exchange_settlement_type IN ('customer_pays', 'refund_customer', 'even'))` (diisi bila `return_type = 'exchange'`) |
| `reason` | text NOT NULL | Alasan retur (wajib) |
| `is_packaging_opened` | boolean NOT NULL | Default `false`; jika `true`, backend mewajibkan bukti foto/video (`evidence_media_paths`), referensi struk (`sale_id`), dan alasan (`LCK-23`, `LCK-31`) |
| `evidence_media_paths` | jsonb nullable | Daftar objek metadata bukti foto/video retur pada bucket privat **`return-evidence`** (`{tenant_id}/returns/{return_id}/{file_uuid}.{ext}`, immutable UUIDv4 path; wajib minimal 1 bukti valid jika `is_packaging_opened = true`; retensi legal mengikuti `DBM-08` per `LCK-39`) |
| `status` | text NOT NULL | `CHECK (status IN ('submitted', 'approved', 'rejected', 'inspected', 'completed', 'cancelled'))`, default `'submitted'` — alur resmi: `submitted → approved → inspected → completed` (`LCK-31`) |
| `refund_total` | numeric(14,2) NOT NULL | Nilai pengembalian, default `0.00` (`CHECK (refund_total >= 0)`) |
| `original_payment_method` | text NOT NULL | Salinan metode pembayaran transaksi asal (`CHECK (original_payment_method IN ('cash', 'debit', 'credit_card', 'transfer', 'qris_manual'))`) |
| `refund_method` | text nullable | `CHECK (refund_method IS NULL OR refund_method IN ('cash', 'debit', 'credit_card', 'transfer', 'qris_manual'))` (tunai → `cash`; non-tunai → metode asal, kecuali metode alternatif yang ditetapkan Manager **atau Owner saat bertindak sebagai fallback approver** per `LCK-31`) |
| `refund_method_override_reason` | text nullable | Wajib diisi jika refund non-tunai menggunakan metode alternatif (tercatat di `audit_logs` per `LCK-18`, `LCK-31`) |
| `refund_status` | text NOT NULL | `CHECK (refund_status IN ('pending', 'processed', 'not_applicable'))`, default `'pending'` |
| `submitted_by` | uuid NOT NULL | FK komposit ke `profiles` (Cashier mengajukan) |
| `reviewed_by` | uuid nullable | FK komposit ke `profiles` (Manager sebagai approver utama; **Owner sebagai approver cadangan** bila Manager tidak tersedia per `LCK-23`) |
| `is_owner_fallback_approval` | boolean NOT NULL | Default `false`; bernilai `true` apabila disetujui/ditolak oleh Owner sebagai fallback (`LCK-23`, wajib tercatat pada `audit_logs`) |
| `fallback_approval_reason` | text nullable | Wajib diisi bila `is_owner_fallback_approval = true` |
| `reviewed_at` | timestamptz nullable | Waktu disetujui/ditolak |
| `rejection_reason` | text nullable | Alasan penolakan |
| `inspected_by` | uuid nullable | FK komposit ke `profiles` |
| `inspected_at` | timestamptz nullable | Waktu inspeksi fisik barang |
| `inspection_notes` | text nullable | Hasil inspeksi |
| `processed_by` | uuid nullable | FK komposit ke `profiles` (penyelesai transaksi retur/refund) |
| `cancelled_by` | uuid nullable | FK komposit ke `profiles` |
| `cancelled_at` | timestamptz nullable | Waktu pembatalan |
| `cancel_reason` | text nullable | Alasan pembatalan (wajib saat `cancelled`) |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui |

Constraint: `UNIQUE (tenant_id, id)`, `UNIQUE (tenant_id, return_number)`, `UNIQUE (tenant_id, id, sale_id)`, partial unique `(tenant_id, exchange_sale_id) WHERE exchange_sale_id IS NOT NULL`, `CHECK (NOT is_owner_fallback_approval OR fallback_approval_reason IS NOT NULL)`, `CHECK (status <> 'cancelled' OR cancel_reason IS NOT NULL)`, serta `CHECK (return_type <> 'exchange' OR status <> 'completed' OR (exchange_sale_id IS NOT NULL AND exchange_settlement_type IS NOT NULL))`. Batas pengajuan retur default **7 hari kalender** sejak `sales.sold_at`, diverifikasi server terhadap `tenants.return_window_days`.

**Transisi Status Retur (`sales_returns.status` — `LCK-31`):**
- `submitted` → `approved` *(Manager utama; Owner fallback wajib alasan + audit)* | `rejected` | `cancelled`
- `approved` → `inspected` | `cancelled`
- `inspected` → `completed` *(atomik: restock item `passed` + `restock=true`, update `sales.payment_status`, validasi `exchange_sale_id`/`price_difference`, & proses refund)* | `cancelled` *(hanya sebelum refund/restock dieksekusi)*
- **Status terminal:** `completed`, `rejected`, `cancelled`.

### 5.4 `sales_return_items`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID item retur |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `sales_return_id` | uuid NOT NULL | Retur |
| `sale_id` | uuid NOT NULL | Transaksi asal item penjualan yang dikembalikan |
| `sale_item_id` | uuid NOT NULL | Item transaksi asal |
| `product_id` | uuid NOT NULL | Produk |
| `batch_id` | uuid nullable | FK komposit `(tenant_id, batch_id)` → `product_batches` |
| `quantity` | numeric(14,3) NOT NULL | Jumlah retur (`CHECK (quantity > 0)`) |
| `refund_amount` | numeric(14,2) NOT NULL | Nilai pengembalian (`CHECK (refund_amount >= 0)`) |
| `inspection_status` | text NOT NULL | `CHECK (inspection_status IN ('pending', 'passed', 'damaged', 'expired'))`, default `'pending'` |
| `restock` | boolean NOT NULL | Default `false`; hanya boleh `true` setelah `inspection_status = 'passed'` (`LCK-18`) |
| `disposition` | text NOT NULL | `CHECK (disposition IN ('pending', 'restocked', 'write_off'))`, default `'pending'` (`LCK-23`: barang tidak layak dicatat `write_off` dan tidak masuk stok tersedia) |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |

Constraint: `CHECK (NOT restock OR inspection_status = 'passed')` dan `CHECK (disposition <> 'restocked' OR (inspection_status = 'passed' AND restock = true))`. Jumlah retur kumulatif tidak boleh melebihi jumlah item yang dibeli. Stok hanya bertambah (via `inventory_movements` tipe `return`) jika barang lolos inspeksi (`passed`) dan `restock = true`. Barang `damaged`/`expired` wajib dicatat dengan `disposition = 'write_off'`, `restock = false`, dan **tidak masuk stok tersedia** serta **tidak boleh membuat `inventory_movements` pengurangan stok** (karena stok telah berkurang saat penjualan awal — mencegah pengurangan stok ganda per `LCK-23` & `MED-01`); hasil inspeksi dicatat pada `sales_return_items` dan `audit_logs`.

## 6. AI, rekomendasi, dan Missions

### 6.1 `ai_analysis_runs`

Mencatat satu proses analisis AI (termasuk `morning_brief` dan analisis rolling 30 hari).

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID proses |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `analysis_type` | text NOT NULL | `CHECK (analysis_type IN ('morning_brief', 'sales_analysis', 'inventory_analysis', 'business_profiling'))` |
| `period_start` | date NOT NULL | Awal periode data |
| `period_end` | date NOT NULL | Akhir periode data (`CHECK (period_end >= period_start)`) |
| `metrics_snapshot` | jsonb nullable | Hasil metrik deterministik backend (termasuk rata-rata penjualan 7 hari & 30 hari serta *days of supply* per `LCK-30`) |
| `input_summary` | jsonb nullable | Ringkasan teragregasi yang dikirim (tanpa PII/secret) |
| `output_summary` | jsonb nullable | Ringkasan output tervalidasi (dipakai juga oleh Morning Brief) |
| `limitations` | jsonb nullable | Keterbatasan data yang terdeteksi |
| `data_sufficiency_status` | text nullable | `CHECK (data_sufficiency_status IS NULL OR data_sufficiency_status IN ('insufficient', 'limited', 'sufficient'))` (`LCK-30`: `<7` hari = `insufficient` fakta saja; `7–29` hari = `limited` kepercayaan rendah; `≥30` hari = `sufficient`) |
| `provider` | text NOT NULL | Provider AI, default `'gemini'` |
| `model` | text nullable | Model yang digunakan |
| `status` | text NOT NULL | `CHECK (status IN ('queued', 'processing', 'completed', 'failed'))`, default `'queued'` |
| `error_message` | text nullable | Ringkasan error |
| `started_at` | timestamptz nullable | Waktu worker mulai memproses (diisi saat `processing`) |
| `completed_at` | timestamptz nullable | Waktu selesai |
| `created_at` | timestamptz NOT NULL | Waktu job analisis dibuat (default `NOW()`) |

Constraint: `UNIQUE (tenant_id, id)`. Simpan ringkasan yang diperlukan untuk audit, bukan kredensial atau data rahasia.

### 6.1.1 `ai_conversations`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID percakapan |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `user_id` | uuid NOT NULL | FK komposit `(tenant_id, user_id)` → `profiles` |
| `title` | text nullable | Judul ringkas percakapan |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui |

Constraint: `UNIQUE (tenant_id, id)`.

### 6.1.2 `ai_messages`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID pesan |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `conversation_id` | uuid NOT NULL | FK komposit `(tenant_id, conversation_id)` → `ai_conversations` |
| `sender_role` | text NOT NULL | `CHECK (sender_role IN ('user', 'assistant'))` |
| `content` | text NOT NULL | Isi pesan |
| `structured_response` | jsonb nullable | `facts`, `estimates`, `recommendations`, `limitations` (untuk `assistant`) |
| `analysis_run_id` | uuid nullable | FK komposit ke `ai_analysis_runs` bila relevan |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |

### 6.2 `ai_recommendations`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID rekomendasi |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `analysis_run_id` | uuid nullable | FK komposit `(tenant_id, analysis_run_id)` → `ai_analysis_runs` |
| `title` | text NOT NULL | Judul |
| `description` | text NOT NULL | Penjelasan |
| `recommendation_type` | text NOT NULL | Allowlist jenis rekomendasi (`restock_order`, `stock_check`, `expiry_alert`, `price_review`, `slow_moving_alert`, dll.) |
| `priority` | text NOT NULL | `CHECK (priority IN ('low', 'medium', 'high', 'critical'))`, default `'medium'` |
| `status` | text NOT NULL | `CHECK (status IN ('pending', 'approved', 'rejected', 'converted', 'expired', 'cancelled'))`, default `'pending'` (`LCK-31`: terpisah dari status eksekusi `mission_actions`; `cancelled` untuk rekomendasi `approved` yang dibatalkan sebelum dikonversi) |
| `evidence` | jsonb nullable | Data pendukung terstruktur |
| `expires_at` | timestamptz NOT NULL | Masa kedaluwarsa rekomendasi bila tidak ditinjau, **default `NOW() + INTERVAL '7 days'`** (`LCK-31`) |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `reviewed_by` | uuid nullable | FK komposit `(tenant_id, reviewed_by)` → `profiles` |
| `reviewed_at` | timestamptz nullable | Waktu ditinjau |
| `rejection_reason` | text nullable | Alasan penolakan (bila `rejected`) |
| `cancelled_by` | uuid nullable | FK komposit `(tenant_id, cancelled_by)` → `profiles` |
| `cancelled_at` | timestamptz nullable | Waktu pembatalan (bila `cancelled` pasca-`approved` sebelum konversi) |
| `cancel_reason` | text nullable | Alasan pembatalan (wajib saat `cancelled`) |

Constraint: `UNIQUE (tenant_id, id)` dan `CHECK (status <> 'cancelled' OR cancel_reason IS NOT NULL)`. **Transisi valid (`LCK-31`):** `pending → approved | rejected | expired`; `approved → converted | cancelled | expired`. **Status terminal:** `converted`, `rejected`, `expired`, `cancelled`. Status eksekusi operasional tidak dicatat di tabel ini melainkan di `missions` & `mission_actions`.

### 6.3 `missions`

Tugas/tindakan yang dibuat dari rekomendasi atau dibuat pengguna.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID mission |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `recommendation_id` | uuid nullable | FK komposit `(tenant_id, recommendation_id)` → `ai_recommendations` |
| `source_type` | text NOT NULL | `CHECK (source_type IN ('recommendation', 'manual', 'system'))` |
| `title` | text NOT NULL | Judul |
| `description` | text nullable | Detail |
| `status` | text NOT NULL | `CHECK (status IN ('waiting_approval', 'pending', 'in_progress', 'waiting_external', 'completed', 'failed', 'cancelled'))`, default `'pending'` (`LCK-24`: 3 kolom UI Running/Waiting/Completed + arsip terpisah untuk `failed`/`cancelled`) |
| `priority` | text NOT NULL | `CHECK (priority IN ('low', 'medium', 'high', 'critical'))`, default `'medium'` |
| `created_by` | uuid nullable | FK komposit `(tenant_id, created_by)` → `profiles` |
| `assigned_to` | uuid nullable | FK komposit `(tenant_id, assigned_to)` → `profiles` |
| `requires_approval` | boolean NOT NULL | Perlu persetujuan, default `false` |
| `approved_by` | uuid nullable | FK komposit `(tenant_id, approved_by)` → `profiles` |
| `approved_at` | timestamptz nullable | Waktu disetujui |
| `closure_reason` | text nullable | Alasan penutupan/pembatalan eksplisit oleh Owner/Manager (wajib saat menutup Mission yang action-nya ditolak/kedaluwarsa per `LCK-31`) |
| `due_at` | timestamptz nullable | Tenggat |
| `completed_at` | timestamptz nullable | Waktu selesai |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui |

Constraint: `UNIQUE (tenant_id, id)`, partial unique `(tenant_id, recommendation_id) WHERE recommendation_id IS NOT NULL` (mencegah konversi ganda 1 rekomendasi menjadi banyak mission).

### 6.4 `mission_actions`

Mencatat langkah, persetujuan, eksekusi, dan pemantauan mission (`LCK-31`).

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID aksi |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `mission_id` | uuid NOT NULL | FK komposit `(tenant_id, mission_id)` → `missions` |
| `action_type` | text NOT NULL | Jenis tindakan (allowlist) |
| `description` | text nullable | Detail tindakan |
| `status` | text NOT NULL | `CHECK (status IN ('draft', 'waiting_approval', 'pending', 'in_progress', 'waiting_external', 'completed', 'failed', 'rejected', 'cancelled', 'expired'))`, default `'draft'` (`LCK-31`) |
| `requires_approval` | boolean NOT NULL | Default `true` untuk tindakan berdampak operasional |
| `input_data` | jsonb nullable | Parameter tindakan |
| `result_data` | jsonb nullable | Hasil tindakan |
| `rejection_reason` | text nullable | Alasan penolakan (wajib jika `rejected`) |
| `cancel_reason` | text nullable | Alasan pembatalan (wajib jika `cancelled`) |
| `expires_at` | timestamptz nullable | Tenggat persetujuan action (pemicu `expired`) |
| `idempotency_key` | text nullable | Kunci pencegah duplikasi |
| `actor_type` | text NOT NULL | `CHECK (actor_type IN ('user', 'system'))` |
| `executed_by` | uuid nullable | ID pengguna tenant (divalidasi ke `profiles` hanya bila `actor_type = 'user'`; `NULL` atau ID job sistem bila `actor_type = 'system'`) |
| `approved_by` | uuid nullable | FK komposit `(tenant_id, approved_by)` → `profiles` |
| `approved_at` | timestamptz nullable | Waktu disetujui |
| `started_at` | timestamptz nullable | Waktu mulai |
| `completed_at` | timestamptz nullable | Waktu selesai |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |

Constraint: `UNIQUE (tenant_id, id)`, partial unique `(tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL`, `CHECK (status <> 'rejected' OR rejection_reason IS NOT NULL)`, serta `CHECK (status <> 'cancelled' OR cancel_reason IS NOT NULL)`.

**Aturan Transisi & Sinkronisasi ke `missions` (`LCK-24`, `LCK-31`):**
- Transisi valid: `draft → waiting_approval | pending (non-berdampak) | cancelled`; `waiting_approval → pending | rejected | expired | cancelled`; `pending → in_progress | cancelled`; `in_progress → waiting_external | completed | failed`; `waiting_external → completed | failed | cancelled`.
- **Status terminal:** `completed`, `failed`, `rejected`, `cancelled`, `expired`.
- **Ketentuan Khusus Penolakan/Kedaluwarsa (`LCK-31`):** Status `rejected` atau `expired` pada `mission_actions` **tidak otomatis mengakhiri `missions`**. Mission tetap berada pada kolom **Waiting** (`LCK-24`) selama action pengganti masih memungkinkan, dan Owner/Manager dapat membuat `mission_actions` pengganti. Jika tidak memungkinkan, Owner/Manager wajib menutup/membatalkan `missions` secara eksplisit dengan `closure_reason` dan pencatatan `audit_logs`.

## 7. Audit, integrasi, operasional pendukung, subscription, & administrasi platform

### 7.1 `audit_logs`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID log |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `actor_type` | text NOT NULL | `CHECK (actor_type IN ('user', 'system', 'platform_admin_break_glass'))` |
| `actor_id` | uuid nullable | Pengguna pemicu (wajib cocok ke `profiles` bila `actor_type = 'user'`) |
| `action` | text NOT NULL | Aksi |
| `entity_type` | text NOT NULL | Jenis entitas |
| `entity_id` | uuid nullable | ID entitas |
| `outcome` | text NOT NULL | `CHECK (outcome IN ('success', 'failure', 'denied'))` |
| `request_id` | text nullable | Correlation / request ID |
| `old_values` | jsonb nullable | Nilai sebelum (secret diredaksi) |
| `new_values` | jsonb nullable | Nilai sesudah (secret diredaksi) |
| `ip_address` | inet nullable | IP bila relevan |
| `created_at` | timestamptz NOT NULL | Waktu tercatat |

Constraint: `CHECK ((actor_type = 'user' AND actor_id IS NOT NULL) OR actor_type IN ('system', 'platform_admin_break_glass'))`. `audit_logs` bersifat *append-only* (tidak ada hak `UPDATE`/`DELETE` bagi pengguna).

### 7.2 `tenant_integrations` & `tenant_integration_secrets`

Menyimpan status konfigurasi integrasi per tenant (`LCK-15`).

**`tenant_integrations`** (metadata non-rahasia, dapat dibaca sesuai RLS):

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID integrasi |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `provider` | text NOT NULL | `CHECK (provider IN ('whatsapp'))` (extensible allowlist) |
| `is_enabled` | boolean NOT NULL | Default `false` (`LCK-31`: **pengaturan aktivasi fitur oleh Owner**, terpisah dari status koneksi teknis; mengaktifkan `true` mensyaratkan `status = 'connected'`) |
| `status` | text NOT NULL | `CHECK (status IN ('disconnected', 'pending_verification', 'connected', 'token_expired', 'auth_failed', 'error'))`, default `'disconnected'` (`LCK-31`: **status kesehatan koneksi teknis**; tidak memiliki status terminal — siklik) |
| `external_account_id` | text nullable | ID akun eksternal (mis. `waba_id` / `phone_number_id` untuk routing webhook per tenant) |
| `webhook_verify_status` | text nullable | Status verifikasi webhook |
| `metadata` | jsonb | Metadata non-rahasia (mis. `business_account_id`, `display_phone_number`) |
| `last_synced_at` | timestamptz nullable | Waktu sinkronisasi terakhir |
| `last_error_at` | timestamptz nullable | Waktu error terakhir |
| `last_error_message` | text nullable | Ringkasan error terakhir (tanpa secret/token) |
| `created_at` | timestamptz NOT NULL | Waktu dibuat |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui |

Constraint: `UNIQUE (tenant_id, id)`, `UNIQUE (tenant_id, provider)`, indeks unik `(provider, external_account_id) WHERE external_account_id IS NOT NULL` untuk memetakan webhook WhatsApp ke tenant yang tepat. Pengiriman pesan outbound hanya diizinkan saat `is_enabled = true AND status = 'connected'`; secret WhatsApp tidak boleh muncul pada API response maupun `audit_logs`.

**Transisi Status Koneksi (`tenant_integrations.status` — `LCK-31`):** `disconnected → pending_verification`; `pending_verification → connected | auth_failed | error | disconnected`; `connected → token_expired | auth_failed | error | pending_verification (rotasi token) | disconnected`; `token_expired | auth_failed | error → pending_verification (reconnect) | disconnected`; `error → connected` *(auto-recovery)*. `is_enabled` diubah terpisah oleh Owner (`false → true` wajib `status = 'connected'`; `true → false` kapan saja; `disconnected` otomatis menyetel `is_enabled = false`).

**`tenant_integration_secrets`** (khusus server-side/service role, **TIDAK** ada policy `SELECT` untuk role client/pengguna):

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | uuid PK | ID secret |
| `tenant_id` | uuid NOT NULL FK | Pemilik data |
| `integration_id` | uuid NOT NULL | FK komposit `(tenant_id, integration_id)` → `tenant_integrations` |
| `secret_key_name` | text NOT NULL | Mis. `whatsapp_access_token` |
| `ciphertext` | text NOT NULL | Nilai terenkripsi server-side (AES-256-GCM / KMS) |
| `key_version` | text NOT NULL | Versi kunci enkripsi untuk rotasi |
| `created_at` | timestamptz NOT NULL | Waktu dibuat (default `NOW()`) |
| `updated_at` | timestamptz NOT NULL | Waktu diperbarui (default `NOW()`) |

Constraint: `UNIQUE (tenant_id, integration_id, secret_key_name)`.

### 7.3 Tabel Operasional Pendukung (`data_imports`, `report_exports`, `notifications`, `webhook_events`, `idempotency_keys`, `background_jobs`)

- **`data_imports`** (`LCK-29`, `LCK-31`, `LCK-39`): `id` uuid PK, `tenant_id` uuid NOT NULL FK → `tenants(id)`, `import_type` text NOT NULL (`CHECK (import_type IN ('products', 'suppliers', 'sales_history'))`), `file_path` text NOT NULL (bucket privat **`data-imports`** `{tenant_id}/imports/{import_id}/source/{file_uuid}.{ext}`, immutable UUIDv4; retensi biner `7–30 hari` pasca terminal, metadata DB tetap utuh), `file_name` text NOT NULL, `idempotency_key` text nullable (partial unique `(tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL`), `status` text NOT NULL DEFAULT `'uploaded'` (`CHECK (status IN ('uploaded', 'validating', 'preview_ready', 'queued', 'processing', 'completed', 'completed_with_errors', 'failed', 'cancelled'))`), `total_rows` integer NOT NULL DEFAULT `0` (`>= 0`), `valid_rows` integer NOT NULL DEFAULT `0` (`>= 0`), `success_rows` integer NOT NULL DEFAULT `0` (`>= 0`), `failed_rows` integer NOT NULL DEFAULT `0` (`>= 0`), `preview_summary` jsonb nullable (hasil *dry-run preview*), `error_report_path` text nullable (bucket privat `data-imports` `{tenant_id}/imports/{import_id}/errors/error-report.csv`), `created_by` uuid NOT NULL (FK komposit `(tenant_id, created_by)` → `profiles(tenant_id, id)`), `started_at` timestamptz nullable, `completed_at` timestamptz nullable, `created_at` timestamptz NOT NULL DEFAULT `NOW()`, `updated_at` timestamptz NOT NULL DEFAULT `NOW()`. **Transisi valid:** `uploaded → validating`; `validating → preview_ready | failed`; `preview_ready → queued | cancelled`; `queued → processing | cancelled`; `processing → completed | completed_with_errors | failed` (**terminal:** `completed`, `completed_with_errors`, `failed`, `cancelled`). Pemrosesan per baris wajib **idempotent** (savepoint per baris + `inventory_movements.idempotency_key` deterministik per `(import_id, row_number)`) agar retry tidak menduplikasi pergerakan stok.
- **`report_exports`:** `id` uuid PK, `tenant_id` uuid NOT NULL FK → `tenants(id)`, `report_type` text NOT NULL (`CHECK (report_type IN ('sales', 'inventory'))`), `format` text NOT NULL (`CHECK (format IN ('csv', 'xlsx'))`), `filters` jsonb NOT NULL DEFAULT `'{}'::jsonb`, `file_path` text nullable (bucket privat **`report-exports`** `{tenant_id}/exports/{export_id}/...`), `status` text NOT NULL DEFAULT `'queued'` (`CHECK (status IN ('queued', 'processing', 'completed', 'failed'))`), `error_message` text nullable, `expires_at` timestamptz nullable (`24–72 jam` per `LCK-39`; biner dibersihkan pasca-expiry tanpa menghapus baris metadata DB), `requested_by` uuid NOT NULL (FK komposit `(tenant_id, requested_by)` → `profiles(tenant_id, id)`), `completed_at` timestamptz nullable, `created_at` timestamptz NOT NULL DEFAULT `NOW()`.
- **`notifications`:** `id` uuid PK, `tenant_id` uuid NOT NULL FK → `tenants(id)`, `recipient_id` uuid NOT NULL (FK komposit `(tenant_id, recipient_id)` → `profiles(tenant_id, id)`), `type` text NOT NULL (`CHECK (type IN ('low_stock', 'expiring_soon', 'mission_update', 'approval_required', 'supplier_reply', 'whatsapp_error', 'subscription_alert'))`), `title` text NOT NULL, `message` text NOT NULL, `entity_type` text nullable, `entity_id` uuid nullable, `read_at` timestamptz nullable, `created_at` timestamptz NOT NULL DEFAULT `NOW()`.
- **`webhook_events`:** `id` uuid PK, `provider` text NOT NULL (`CHECK (provider IN ('whatsapp'))`), `external_event_id` text NOT NULL (deduplikasi), `tenant_id` uuid nullable FK → `tenants(id)` (diisi setelah routing `external_account_id`), `event_type` text NOT NULL, `signature_valid` boolean NOT NULL, `payload_summary` jsonb nullable (minim PII), `status` text NOT NULL DEFAULT `'received'` (`CHECK (status IN ('received', 'processed', 'ignored', 'failed'))`), `error_message` text nullable, `processed_at` timestamptz nullable, `received_at` timestamptz NOT NULL DEFAULT `NOW()`. Constraint: `UNIQUE (provider, external_event_id)`.
- **`idempotency_keys`:** `id` uuid PK, `tenant_id` uuid NOT NULL FK → `tenants(id)`, `endpoint_key` text NOT NULL, `idempotency_key` text NOT NULL, `request_hash` text NOT NULL, `status` text NOT NULL DEFAULT `'processing'` (`CHECK (status IN ('processing', 'completed', 'failed'))`), `response_status_code` integer nullable, `response_body` jsonb nullable, `created_at` timestamptz NOT NULL DEFAULT `NOW()`, `expires_at` timestamptz NOT NULL. Constraint: `UNIQUE (tenant_id, endpoint_key, idempotency_key)`.
- **`background_jobs`:** `id` uuid PK, `tenant_id` uuid nullable FK → `tenants(id)`, `job_type` text NOT NULL, `payload` jsonb NOT NULL DEFAULT `'{}'::jsonb`, `status` text NOT NULL DEFAULT `'queued'` (`CHECK (status IN ('queued', 'processing', 'completed', 'failed'))`), `attempts` integer NOT NULL DEFAULT `0` (`>= 0`), `max_attempts` integer NOT NULL DEFAULT `3` (`>= 1`), `run_after` timestamptz NOT NULL DEFAULT `NOW()`, `locked_at` timestamptz nullable, `last_error` text nullable, `idempotency_key` text nullable (partial unique `(job_type, idempotency_key) WHERE idempotency_key IS NOT NULL`), `created_at` timestamptz NOT NULL DEFAULT `NOW()`, `updated_at` timestamptz NOT NULL DEFAULT `NOW()`.

### 7.4 Subscription, Billing, & Aplikasi Pendaftaran (`LCK-16`, `LCK-27`)

- **`subscription_plans`** (data referensi platform; read-only bagi tenant): `id` uuid PK, `code` text NOT NULL UNIQUE (`CHECK (code IN ('basic', 'pro', 'enterprise'))`), `name` text NOT NULL, `description` text nullable, `features` jsonb NOT NULL DEFAULT `'{}'::jsonb`, `is_active` boolean NOT NULL DEFAULT `true`, `created_at` timestamptz NOT NULL DEFAULT `NOW()`, `updated_at` timestamptz NOT NULL DEFAULT `NOW()`. *(Harga & kuota final menunggu `PBR-12`.)*
- **`tenant_subscriptions`:** `id` uuid PK, `tenant_id` uuid NOT NULL UNIQUE FK → `tenants(id)`, `plan_id` uuid NOT NULL (FK → `subscription_plans(id)`), `scheduled_plan_id` uuid nullable (FK → `subscription_plans(id)` untuk jadwal downgrade/upgrade), `status` text NOT NULL DEFAULT `'pending_payment'` (`CHECK (status IN ('pending_payment', 'active', 'grace_period', 'expired', 'cancelled'))`), `current_period_start` timestamptz NOT NULL, `current_period_end` timestamptz NOT NULL (`CHECK (current_period_end > current_period_start)`), `grace_period_ends_at` timestamptz nullable (*7 hari setelah `current_period_end`*), `cancelled_at` timestamptz nullable, `created_at` timestamptz NOT NULL DEFAULT `NOW()`, `updated_at` timestamptz NOT NULL DEFAULT `NOW()`. Constraint: `UNIQUE (tenant_id, id)` (untuk target composite FK `subscription_payments`). Data tenant **tidak** dihapus otomatis saat status menjadi `expired`.
- **`subscription_payments`:** `id` uuid PK, `tenant_id` uuid NOT NULL FK → `tenants(id)`, `subscription_id` uuid NOT NULL (FK komposit `(tenant_id, subscription_id)` → `tenant_subscriptions(tenant_id, id)`), `amount` numeric(14,2) NOT NULL (`CHECK (amount >= 0)`), `currency` char(3) NOT NULL DEFAULT `'IDR'`, `status` text NOT NULL DEFAULT `'pending'` (`CHECK (status IN ('pending', 'verified', 'failed', 'refunded'))`), `payment_provider` text nullable, `provider_reference` text nullable, `verified_at` timestamptz nullable, `verified_by_type` text nullable (`CHECK (verified_by_type IS NULL OR verified_by_type IN ('platform_admin', 'system'))`), `verified_by` uuid nullable (ID `platform.platform_admins` bila manual; `NULL` bila otomatis oleh sistem), `created_at` timestamptz NOT NULL DEFAULT `NOW()`.
- **`tenant_applications`** (disimpan **sebelum** tenant operasional dibuat per `TECH_SPEC.md` §6, `LCK-27`, & `LCK-39`): `id` uuid PK, `business_name` text NOT NULL, `business_type` text NOT NULL, `owner_name` text NOT NULL, `owner_email` text NOT NULL, `owner_phone` text nullable, `email_verified_at` timestamptz nullable (Owner wajib verifikasi email), `business_documents` jsonb nullable (daftar objek metadata dokumen `PDF`/`JPEG`/`PNG` maks `10 MB/file`, maks `5 file`, pada bucket privat **`onboarding-documents`** `applications/{application_id}/r{round}/{docType}/{file_uuid}.{ext}` dengan status `active` & `superseded`; retensi legal mengikuti `DBM-08`), `selected_plan_code` text NOT NULL (`CHECK (selected_plan_code IN ('basic', 'pro', 'enterprise'))`), `status` text NOT NULL DEFAULT `'submitted'` (`CHECK (status IN ('submitted', 'under_review', 'revision_requested', 'resubmitted', 'approved_pending_payment', 'payment_verified', 'provisioned', 'rejected'))`), `revision_notes` text nullable, `resubmission_count` integer NOT NULL DEFAULT `0` (`CHECK (resubmission_count >= 0)`), `reviewed_by` uuid nullable (FK → `platform.platform_admins(id)`), `reviewed_at` timestamptz nullable, `rejection_reason` text nullable, `provisioned_tenant_id` uuid nullable UNIQUE (FK → `tenants(id)`), `created_at` timestamptz NOT NULL DEFAULT `NOW()`, `updated_at` timestamptz NOT NULL DEFAULT `NOW()`.
- **`application_access_tokens`** (khusus server-side untuk autentikasi `GET /api/v1/applications/{id}` & `POST /api/v1/applications/{id}/resubmit` per `LOW-03`): `id` uuid PK, `application_id` uuid NOT NULL (FK → `tenant_applications(id)`), `token_hash` text NOT NULL UNIQUE (hash SHA-256 dari token CSPRNG; plaintext tidak pernah disimpan), `expires_at` timestamptz NOT NULL, `revoked_at` timestamptz nullable, `revoked_reason` text nullable, `last_used_at` timestamptz nullable, `created_at` timestamptz NOT NULL DEFAULT `NOW()`. Indeks: `(application_id, revoked_at, expires_at)`.

### 7.5 Administrasi Platform & Break-Glass (`platform` schema — `LCK-14`)

Untuk menjaga batas keamanan antara tenant dan platform, tabel administrasi platform ditempatkan pada schema `platform` terpisah (tidak dapat diakses role `authenticated` tenant):

- **`platform.platform_admins`:** `id` uuid PK, `external_auth_id` text NOT NULL UNIQUE (dari autentikasi admin terpisah), `email` text NOT NULL UNIQUE, `full_name` text NOT NULL, `role` text NOT NULL, `mfa_enabled` boolean NOT NULL DEFAULT `true` (wajib `true` saat aktif per `LCK-21`), `is_active` boolean NOT NULL DEFAULT `true`, `created_at` timestamptz NOT NULL DEFAULT `NOW()`, `updated_at` timestamptz NOT NULL DEFAULT `NOW()`.
- **`platform.break_glass_access_logs`:** `id` uuid PK, `admin_id` uuid NOT NULL (FK → `platform.platform_admins(id)`), `target_tenant_id` uuid NOT NULL (FK → `public.tenants(id)`), `reason` text NOT NULL, `authorized_by` text NOT NULL, `scope` jsonb NOT NULL, `starts_at` timestamptz NOT NULL, `expires_at` timestamptz NOT NULL (`CHECK (expires_at > starts_at)`), `revoked_at` timestamptz nullable, `created_at` timestamptz NOT NULL DEFAULT `NOW()`.
- **`platform.platform_audit_logs`:** `id` uuid PK, `admin_id` uuid NOT NULL (FK → `platform.platform_admins(id)`), `action` text NOT NULL, `target_type` text NOT NULL, `target_id` uuid nullable, `request_id` text nullable, `metadata` jsonb nullable, `created_at` timestamptz NOT NULL DEFAULT `NOW()`.

## 8. Aturan analisis penjualan 30 hari

Default periode AI adalah rolling 30 hari terakhir, bukan bulan kalender.

Contoh filter konseptual:

```sql
SELECT
    tenant_id,
    COUNT(*) AS transaction_count,
    SUM(grand_total) AS gross_sales
FROM sales
WHERE tenant_id = :tenant_id
  AND status = 'completed'
  AND sold_at >= NOW() - INTERVAL '30 days'
  AND sold_at < NOW()
GROUP BY tenant_id;
```

Query produksi perlu menghitung metrik dari transaksi dan item secara benar, menghindari penggandaan nilai akibat join, serta menerapkan zona waktu tenant. Riwayat transaksi yang lebih lama tetap tersedia untuk laporan historis.

## 9. Keamanan dan integritas data

- Aktifkan RLS pada seluruh tabel yang menyimpan data tenant.
- Kebijakan RLS harus memverifikasi keanggotaan pengguna pada tenant, bukan mempercayai `tenant_id` dari request browser.
- Lakukan pemeriksaan role di server untuk operasi sensitif.
- Pastikan foreign key lintas tabel juga menjaga konsistensi tenant. Pertimbangkan unique constraint komposit `(tenant_id, id)` dan foreign key komposit untuk mencegah relasi lintas tenant.
- Gunakan transaksi database untuk operasi yang mengubah beberapa tabel sekaligus, misalnya checkout, penerimaan barang, retur, dan penyesuaian stok.
- Tambahkan indeks pada `tenant_id`, waktu transaksi, status, foreign key, serta kolom pencarian seperti SKU/barcode.
- Jangan menghapus transaksi atau audit penting secara fisik tanpa kebijakan retensi yang jelas.
- Jangan pernah mengekspos service-role key, token WhatsApp, atau Gemini API key ke browser.

### Kebijakan Row Level Security (RLS) & Isolasi 41 Tabel (`DBM-02` / `LCK-33`)

Seluruh **41 tabel MVP** (`38` di schema `public` + `3` di schema `platform`) diklasifikasikan ke dalam **5 tier isolasi tenant** dengan prinsip *default-deny* (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` pada seluruh 38 tabel di `public`; schema `platform` dicabut penuh dari role tenant):

| Tier | Jumlah | Cakupan Tabel | Kunci Isolasi | Akses Langsung `anon` / `authenticated` (PostgREST Data API) |
|---|---:|---|---|---|
| **Tier A — Tenant Root** | 1 | `tenants` | `id = public.current_tenant_id()` | `anon`: **REVOKE ALL**; `authenticated`: `SELECT`/`UPDATE` (Owner) sesuai RLS (tidak ada `INSERT`/`DELETE`) |
| **Tier B1 — Tenant-Owned Operasional (Standar)** | 23 | `profiles`, `user_invitations`, `categories`, `inventory`, `inventory_movements`, `suppliers`, `supplier_messages`, `sales`, `sales_returns`, `sales_return_items`, `ai_analysis_runs`, `ai_conversations`, `ai_messages`, `ai_recommendations`, `missions`, `mission_actions`, `audit_logs`, `tenant_integrations`, `data_imports`, `report_exports`, `notifications`, `tenant_subscriptions`, `subscription_payments` | `tenant_id = public.current_tenant_id()` + composite FK | `anon`: **REVOKE ALL**; `authenticated`: lihat Matriks Data API Grants & RLS di bawah (seluruh mutasi bisnis tetap melalui backend Next.js) |
| **Tier B2 — Tenant-Owned Biaya Sensitif & Procurement** | 7 | `products` (`purchase_price`), `product_batches` (`unit_cost`), `sale_items` (`unit_cost_snapshot`), `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items` | `tenant_id = public.current_tenant_id()` + composite FK + **blokir akses Data API langsung** | `anon`: **REVOKE ALL**; `authenticated`: **REVOKE ALL pada tabel mentah** (akses hanya melalui backend Next.js / jalur server terotorisasi; lihat spesifikasi proteksi kolom biaya sensitif) |
| **Tier C — Server-Only Internal (`public`)** | 6 | `tenant_integration_secrets`, `idempotency_keys`, `webhook_events`, `background_jobs`, `tenant_applications`, `application_access_tokens` | RLS aktif dengan **0 policy** untuk `anon`/`authenticated` (`tenant_id` wajib tervalidasi server untuk tabel bertenant) | `anon`: **REVOKE ALL**; `authenticated`: **REVOKE ALL** (hanya backend/service role tepercaya) |
| **Tier D — Referensi Global Read-Only** | 1 | `subscription_plans` | Read-only global (`is_active = true`) | `anon`: **REVOKE ALL**; `authenticated`: `SELECT` saja (hanya `is_active = true`) |
| **Tier E — Administrasi Platform (`platform`)** | 3 | `platform.platform_admins`, `platform.break_glass_access_logs`, `platform.platform_audit_logs` | Schema `platform` terpisah (`REVOKE USAGE ON SCHEMA platform`) | `anon`: **REVOKE ALL**; `authenticated`: **REVOKE ALL** (hanya backend admin terpisah) |

*(Verifikasi total: `1 [Tier A] + 23 [Tier B1 non-biaya] + 7 [Tier B2 biaya/procurement] + 6 [Tier C] + 1 [Tier D] + 3 [Tier E] = 41 tabel MVP`. Seluruh 30 tabel Tier B + 2 tabel Tier C bertenant [`tenant_integration_secrets`, `idempotency_keys`] memiliki `tenant_id uuid NOT NULL` dan seluruh relasi antar-tabelnya terlindungi composite FK.)*

Ketentuan kebijakan RLS:

1. Identitas pengguna diperoleh dari sesi autentikasi yang telah divalidasi oleh Supabase Auth (`auth.uid()`).
2. `tenant_id` dan `role` pengguna ditentukan melalui fungsi helper `SECURITY DEFINER` yang membaca `public.profiles` untuk `auth.uid()` yang aktif (`is_active = true`), **bukan** dari parameter client atau claim yang belum terverifikasi.
3. Pengguna hanya dapat membaca dan mengubah data milik tenant tempat profilnya terdaftar dan masih aktif (*fail-closed*: bila sesi tidak valid atau `is_active = false`, fungsi mengembalikan `NULL` sehingga seluruh policy menolak akses).
4. Seluruh operasi `SELECT`, `INSERT`, `UPDATE`, dan `DELETE` didefinisikan secara eksplisit; operasi tanpa policy ditolak secara default (*default-deny*).
5. Operasi `UPDATE` wajib menyertakan `USING (...)` dan `WITH CHECK (...)` yang mengunci `tenant_id = public.current_tenant_id()` agar tidak ada record yang dapat dipindahkan lintas tenant.
6. Pemeriksaan role dan izin untuk tindakan sensitif tetap wajib dilakukan di backend Next.js. RLS adalah lapisan *defense-in-depth* dan bukan pengganti otorisasi aplikasi.
7. System Administrator menggunakan identitas dan autentikasi terpisah (`LCK-14`). Tidak ada policy atau role yang memberikan akses otomatis System Administrator ke data operasional tenant.
8. Akses khusus System Administrator ke data tenant hanya melalui mekanisme **break-glass** yang memverifikasi catatan aktif pada `platform.break_glass_access_logs` (`target_tenant_id`, `scope`, `authorized_by`, `reason`, `starts_at <= NOW() < expires_at`, `revoked_at IS NULL`) serta mencatat audit di `platform.platform_audit_logs` dan `public.audit_logs` (`actor_type = 'platform_admin_break_glass'`).

#### Finalisasi Helper Functions (`current_tenant_id()` & `current_user_role()`)

Kedua helper function berikut bersifat **tanpa parameter** (mencegah manipulasi client), menggunakan `SECURITY DEFINER` dengan `SET search_path = public, pg_temp` (mencegah *search_path hijacking* dan mencegah rekursi tak terbatas RLS pada `profiles`), serta hanya dapat dieksekusi oleh role `authenticated`:

```sql
-- 1. Menentukan tenant aktif pengguna terautentikasi (fail-closed: NULL jika tidak login / tidak aktif)
CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p.tenant_id
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.current_tenant_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_tenant_id() TO authenticated;

-- 2. Menentukan role aktif pengguna terautentikasi (mencegah rekursi RLS pada profiles)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
```

Ketentuan tambahan helper function:
- Fungsi **dilarang** menerima parameter `tenant_id` atau `user_id` dari pemanggil.
- `anon` **tidak** diberikan hak `EXECUTE` atas kedua fungsi tersebut; hak `EXECUTE` diberikan kepada `authenticated` dan role backend khusus `aibo_app` (`NOBYPASSRLS`, per `DBM-05` / `LCK-35`).
- Operasi multi-tabel yang wajib atomik (checkout POS FEFO, void, penerimaan barang + batch, retur/exchange, penyesuaian stok, dll.) mengikuti standar **Transactional PostgreSQL Driver + `aibo_app` (`NOBYPASSRLS`) + `SET LOCAL` + `SELECT ... FOR UPDATE`** yang dikunci pada `DBM-05` (`LCK-35`).
- **Storage RLS Helper (`INF-02` / `LCK-39` — `BELUM DIUJI LIVE`):** Tanpa mengubah `current_tenant_id()` maupun `current_user_role()` (`LCK-33`), `storage.objects` menerapkan **`0 INSERT/UPDATE/DELETE policy`** untuk `anon` & `authenticated` di seluruh 4 private buckets, `0 policy` pada `onboarding-documents`, serta `SELECT` RLS bagi 3 bucket tenant (`data-imports` & `report-exports` khusus `owner`/`manager`; `return-evidence` menggunakan helper *read-only* `public.can_access_return_evidence(p_object_name text)` dengan **`SET search_path = ''`** dan full schema qualification untuk menegakkan `sales.cashier_id = auth.uid()`). Penghapusan objek storage dilakukan melalui **Supabase Storage API `remove()`** (dilarang `DELETE` SQL langsung pada `storage.objects`) dan di luar transaksi PostgreSQL (`LCK-35`).

#### Spesifikasi Final SQL RLS Policies (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) — Seluruh 41 Tabel

Semua policy di bawah diterapkan untuk role `authenticated` (`TO authenticated`). Role `anon` memiliki **0 policy** dan **`REVOKE ALL`** di seluruh 41 tabel. Prinsip `DELETE`: **DENY ALL** (0 policy `DELETE`) di **39 dari 41 tabel**; pengecualian terbatas hanya untuk penghapusan baris keranjang pra-bayar pada `sale_items` (saat `sales.status = 'open'`) dan baris draft pada `purchase_order_items` (saat `purchase_orders.status IN ('draft', 'rejected')`) melalui backend Next.js.

| Tabel | `SELECT` (`USING`) | `INSERT` (`WITH CHECK`) | `UPDATE` (`USING` & `WITH CHECK`) | `DELETE` (`USING`) |
|---|---|---|---|---|
| `tenants` | `id = current_tenant_id()` | **DENY** *(server provisioning saja)* | `USING & WITH CHECK`: `id = current_tenant_id() AND current_user_role() = 'owner'` | **DENY** |
| `profiles` | Owner/Manager: `tenant_id = current_tenant_id()`; Cashier: `tenant_id = current_tenant_id() AND id = auth.uid()` | Owner: `tenant_id = current_tenant_id()`; Manager: `tenant_id = current_tenant_id() AND role = 'cashier'` *(dilarang buat Owner/Manager)* | Owner: `tenant_id = current_tenant_id()`; Manager: `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND role = 'cashier'` *(anti-privilege escalation per `LCK-26`)*; Cashier: `USING`: `tenant_id = current_tenant_id() AND id = auth.uid()`, `WITH CHECK`: `tenant_id = current_tenant_id() AND id = auth.uid() AND role = 'cashier' AND is_active = true AND po_approval_limit IS NULL` | **DENY** |
| `user_invitations` | Owner/Manager: `tenant_id = current_tenant_id()` | Owner: `tenant_id = current_tenant_id()`; Manager: `tenant_id = current_tenant_id() AND role = 'cashier'` | Owner: `tenant_id = current_tenant_id()`; Manager: `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND role = 'cashier'` | **DENY** |
| `categories` | `tenant_id = current_tenant_id()` *(semua role)* | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY** |
| `products` *(Tier B2 — Data API dicabut)* | `tenant_id = current_tenant_id()` *(hanya via backend; proyeksi Cashier tanpa `purchase_price`)* | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY** |
| `inventory` | `tenant_id = current_tenant_id()` *(semua role)* | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` *(mutasi POS dilakukan melalui alur transaksi backend)* | **DENY** |
| `product_batches` *(Tier B2 — Data API dicabut)* | `tenant_id = current_tenant_id()` *(hanya via backend; proyeksi Cashier tanpa `unit_cost`)* | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY** |
| `inventory_movements` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY langsung** *(hanya via transaksi atomik backend)* | **DENY** *(append-only)* | **DENY** *(append-only)* |
| `suppliers` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY** |
| `purchase_orders` *(Tier B2 — Data API dicabut)* | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` *(batas `po_approval_limit`, cancel post-approved, & short-close Owner ditegakkan backend)* | **DENY** |
| `purchase_order_items` *(Tier B2 — Data API dicabut)* | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` **hanya jika** parent PO `status IN ('draft', 'rejected')` |
| `goods_receipts` & `goods_receipt_items` *(Tier B2 — Data API dicabut)* | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY** *(histori penerimaan immutable)* | **DENY** |
| `supplier_messages` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` *(inbound via server webhook)* | **DENY langsung** *(update status delivery oleh server webhook)* | **DENY** |
| `sales` | Owner/Manager: `tenant_id = current_tenant_id()`; Cashier: `tenant_id = current_tenant_id() AND cashier_id = auth.uid()` (`HIGH-01`, `LCK-26`) | `tenant_id = current_tenant_id() AND cashier_id = auth.uid() AND status = 'open' AND payment_status = 'unpaid'` | Owner: `tenant_id = current_tenant_id()` *(backend menolak `void` oleh Owner per `LCK-23`)*; Manager: `tenant_id = current_tenant_id()`; Cashier: `USING`: `tenant_id = current_tenant_id() AND cashier_id = auth.uid() AND status IN ('open', 'pending_payment')`, `WITH CHECK`: `tenant_id = current_tenant_id() AND cashier_id = auth.uid() AND status IN ('open', 'pending_payment', 'cancelled')` *(transisi `completed` via transaksi atomik backend)* | **DENY** |
| `sale_items` *(Tier B2 — Data API dicabut)* | Owner/Manager: `tenant_id = current_tenant_id()`; Cashier: `tenant_id = current_tenant_id()` & parent `sales.cashier_id = auth.uid()` *(hanya via backend tanpa `unit_cost_snapshot`)* | `tenant_id = current_tenant_id()` & parent `sales.status = 'open'` *(Cashier: hanya `sales.cashier_id = auth.uid()`)* | `USING & WITH CHECK`: `tenant_id = current_tenant_id()` & parent `sales.status = 'open'` *(Cashier: hanya `sales.cashier_id = auth.uid()`)* | `tenant_id = current_tenant_id()` & parent `sales.status = 'open'` *(Cashier: hanya `sales.cashier_id = auth.uid()`)* |
| `sales_returns` & `sales_return_items` | Owner/Manager: `tenant_id = current_tenant_id()`; Cashier: `tenant_id = current_tenant_id()` & parent `sales.cashier_id = auth.uid()` | `tenant_id = current_tenant_id() AND current_user_role() IN ('manager', 'cashier')` *(Cashier hanya untuk `sales.cashier_id = auth.uid()`)* | Owner/Manager: `tenant_id = current_tenant_id()` *(fallback Owner wajib alasan & audit log)*; Cashier: hanya cancel saat `status = 'submitted' AND submitted_by = auth.uid()` | **DENY** |
| `ai_analysis_runs` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY langsung** *(server/worker backend saja)* | **DENY langsung** *(server/worker backend saja)* | **DENY** |
| `ai_conversations` & `ai_messages` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` *(untuk `ai_conversations.user_id = auth.uid()`)* | `ai_conversations`: `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND user_id = auth.uid() AND current_user_role() IN ('owner', 'manager')`; `ai_messages`: **DENY** *(append-only)* | **DENY** |
| `ai_recommendations` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY langsung** *(server/worker AI saja)* | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY** |
| `missions` | Owner/Manager: `tenant_id = current_tenant_id()`; Cashier: `tenant_id = current_tenant_id() AND assigned_to = auth.uid()` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | Owner/Manager: `tenant_id = current_tenant_id()`; Cashier: `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND assigned_to = auth.uid()` *(progres saja, validasi kolom di backend)* | **DENY** |
| `mission_actions` | Owner/Manager: `tenant_id = current_tenant_id()`; Cashier: `tenant_id = current_tenant_id()` & parent `missions.assigned_to = auth.uid()` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` *(eksekusi & update sistem via backend)* | **DENY** |
| `audit_logs` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY langsung** *(ditulis oleh backend/RPC tepercaya)* | **DENY** *(append-only)* | **DENY** *(append-only)* |
| `tenant_integrations` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `tenant_id = current_tenant_id() AND current_user_role() = 'owner'` | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND current_user_role() = 'owner'` | **DENY** |
| `data_imports` & `report_exports` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY langsung** *(status diperbarui oleh backend/worker)* | **DENY** |
| `notifications` | `tenant_id = current_tenant_id() AND recipient_id = auth.uid()` | **DENY langsung** *(dibuat oleh backend/worker)* | `USING & WITH CHECK`: `tenant_id = current_tenant_id() AND recipient_id = auth.uid()` *(hanya `read_at` via backend)* | **DENY** |
| `tenant_subscriptions` & `subscription_payments` | `tenant_id = current_tenant_id() AND current_user_role() IN ('owner', 'manager')` | **DENY** *(platform billing backend saja)* | **DENY** *(platform billing backend saja)* | **DENY** |
| `subscription_plans` *(Tier D)* | `is_active = true` *(read-only seluruh pengguna terautentikasi)* | **DENY** | **DENY** | **DENY** |
| **6 Tabel Server-Only (`Tier C`)**: `tenant_integration_secrets`, `webhook_events`, `idempotency_keys`, `background_jobs`, `tenant_applications`, `application_access_tokens` | **DENY** *(0 policy; `REVOKE ALL`)* | **DENY** | **DENY** | **DENY** |
| **3 Tabel Platform (`Tier E`)**: `platform.platform_admins`, `platform.break_glass_access_logs`, `platform.platform_audit_logs` | **DENY** *(schema `platform` dicabut dari `anon`/`authenticated`)* | **DENY** | **DENY** | **DENY** |

#### Finalisasi Data API (PostgREST) Grants & Strategi Perlindungan Kolom Biaya Sensitif (`DBM-02` / `MED-02`)

Karena PostgreSQL RLS beroperasi pada tingkat baris (*row-level*) dan **bukan** tingkat kolom (*column-level*), menyembunyikan kolom di UI atau di projection Next.js saja **tidak cukup** apabila browser dengan JWT Supabase Auth dapat memanggil PostgREST (`/rest/v1/...`) secara langsung. Oleh karena itu, AIBO menetapkan **kebijakan Data API Grants ketat** berikut:

1. **Role `anon` (Pengguna Belum Login):**
   - `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;`
   - `REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;`
   - `REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;`
   - `REVOKE USAGE ON SCHEMA platform FROM PUBLIC, anon, authenticated;`
   - *Hasil:* Browser anonim memiliki **0 akses langsung** ke PostgREST Data API (endpoint publik `POST /api/v1/applications`, `GET /api/v1/applications/{id}`, dan `/api/v1/webhooks/whatsapp` berjalan eksklusif melalui Route Handlers Next.js).

2. **Role `authenticated` — Tabel yang DICABUT Penuh dari PostgREST Data API (`REVOKE ALL`):**
   - **3 tabel schema `platform`** (`platform.*`).
   - **6 tabel server-only (`Tier C`)**: `tenant_integration_secrets`, `webhook_events`, `idempotency_keys`, `background_jobs`, `tenant_applications`, `application_access_tokens`.
   - **7 tabel biaya sensitif & procurement (`Tier B2`)**: `products` (`purchase_price`), `product_batches` (`unit_cost`), `sale_items` (`unit_cost_snapshot`), `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items`.
   - **5 tabel sensitif/append-only/billing**: `audit_logs`, `inventory_movements`, `tenant_integrations`, `tenant_subscriptions`, `subscription_payments`.
   - *Hasil:* Panggilan langsung ke `/rest/v1/products?select=purchase_price`, `/rest/v1/product_batches?select=unit_cost`, `/rest/v1/sale_items?select=unit_cost_snapshot`, maupun tabel procurement/secret/platform menggunakan JWT Cashier/Manager/Owner mana pun **ditolak langsung oleh PostgreSQL dengan error `42501 permission denied`**, sebelum menyentuh baris data apa pun.

3. **Perlindungan Kolom Biaya Sensitif (`purchase_price`, `unit_cost`, `unit_cost_snapshot`) — 3 Lapisan Defense-in-Depth:**
   - **Lapisan 1 (Database Grants — Blokir Bypass PostgREST):** Seluruh akses langsung `SELECT/INSERT/UPDATE/DELETE` pada tabel mentah `products`, `product_batches`, dan `sale_items` **dicabut (`REVOKE ALL`) dari `anon` dan `authenticated`**. Apabila jalur Next.js menggunakan query ber-JWT `authenticated` untuk kebutuhan POS non-biaya, hanya diizinkan **safe view dengan `WITH (security_invoker = true)`** (`v_products_pos`, `v_product_batches_pos`, `v_sale_items_pos`) yang **secara fisik mengecualikan** kolom `purchase_price`, `unit_cost`, dan `unit_cost_snapshot` (atau kolom-level `REVOKE` eksplisit pada ketiga kolom tersebut dari `authenticated`).
   - **Lapisan 2 (Database Role Gate + RLS via `aibo_app` — `LCK-35`):** Pembacaan kolom `purchase_price`, `unit_cost`, dan `unit_cost_snapshot` hanya dilakukan melalui backend Next.js menggunakan koneksi server-side role khusus `aibo_app` (`NOBYPASSRLS`, tidak terjangkau dari browser/PostgREST) di dalam wrapper `withTenantTransaction` (`SET LOCAL` konteks sesi Supabase Auth terverifikasi) yang memverifikasi `tenant_id = current_tenant_id()` **dan** `role IN ('owner', 'manager')`, menolak `cashier` di backend. RLS tetap aktif (`ENABLE` + `FORCE ROW LEVEL SECURITY`) sebagai jaring pengaman tambahan.
   - **Lapisan 3 (API DTO Projection — `MED-03`):** Route Handlers Next.js (`/api/v1/products`, `/api/v1/products/{id}/batches`, `/api/v1/sales/{id}`) menggunakan schema Zod DTO terpisah bagi `Cashier` yang tidak memiliki field biaya sensitif.

4. **Tabel yang Boleh Diakses oleh `authenticated` via Backend Next.js (dengan RLS Aktif, Tanpa `DELETE`):**
   - `subscription_plans`: `GRANT SELECT` (hanya `is_active = true`).
   - Tabel operasional non-biaya (`tenants`, `profiles`, `user_invitations`, `categories`, `inventory`, `suppliers`, `supplier_messages`, `sales`, `sales_returns`, `sales_return_items`, `ai_analysis_runs`, `ai_conversations`, `ai_messages`, `ai_recommendations`, `missions`, `mission_actions`, `data_imports`, `report_exports`, `notifications`): hak `GRANT` dibatasi seperlunya (`SELECT`/`INSERT`/`UPDATE` sesuai matriks RLS di atas; **`REVOKE DELETE`** pada seluruh tabel ini; seluruh mutasi bisnis tetap melalui Next.js Route Handlers `/api/v1/*`, bukan akses langsung browser).
   - **Akses `service_role` / Server Backend:** Dibatasi ketat hanya untuk server-side Next.js, worker, webhook verifier, provisioning tenant, dan mekanisme break-glass teraudit. Key `service_role` dilarang keras berada di browser dan setiap pemakaiannya wajib memvalidasi konteks `tenant_id` secara eksplisit.

```sql
-- Ringkasan Pola SQL Grants (Spesifikasi Migrasi DBM-02 — BELUM dieksekusi)
REVOKE USAGE ON SCHEMA platform FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;

-- Cabut akses langsung PostgREST Data API dari authenticated untuk Tier B2 (biaya/procurement), Tier C (server-only), & tabel append-only/billing:
REVOKE ALL ON TABLE
  public.products,
  public.product_batches,
  public.sale_items,
  public.purchase_orders,
  public.purchase_order_items,
  public.goods_receipts,
  public.goods_receipt_items,
  public.inventory_movements,
  public.audit_logs,
  public.tenant_integrations,
  public.tenant_subscriptions,
  public.subscription_payments,
  public.tenant_integration_secrets,
  public.webhook_events,
  public.idempotency_keys,
  public.background_jobs,
  public.tenant_applications,
  public.application_access_tokens
FROM authenticated;

-- Pastikan DELETE dicabut dari seluruh tabel public non-draft untuk authenticated:
REVOKE DELETE ON ALL TABLES IN SCHEMA public FROM authenticated;
```

#### Pendekatan Transaksi Atomik & Concurrency Control (`DBM-05` / `LCK-35`)

Untuk seluruh operasi bisnis multi-tabel yang kritis, AIBO menetapkan **satu pendekatan tunggal**: **Transactional PostgreSQL Driver dari Backend Next.js** (melalui **Supabase Supavisor Transaction Pooling** port `6543`, TLS `sslmode=require`, `prepare: false`) menggunakan **role database backend khusus `aibo_app` (`NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOBYPASSRLS`)**.

**Mengapa Opsi 1 (PostgreSQL RPC `SECURITY INVOKER` via PostgREST `authenticated`) Ditolak:**
- Di bawah `LCK-33` (`DBM-02`), role `authenticated` PostgREST dicabut akses langsungnya (`REVOKE ALL`) atas 18 tabel (termasuk `products`, `product_batches`, `sale_items`, `purchase_orders`, `goods_receipts`, `inventory_movements`, `audit_logs`, `idempotency_keys`) dan Cashier tidak memiliki policy `UPDATE` langsung pada `inventory`.
- Akibatnya, RPC `SECURITY INVOKER` yang dipanggil sebagai `authenticated` akan gagal (`42501 permission denied`) kecuali kita melanggar `LCK-33` (membuka kembali celah PostgREST `MED-02`) atau menaikkan fungsi menjadi `SECURITY DEFINER` / `service_role` (melanggar larangan bypass RLS).
- Sebaliknya, **Transactional PostgreSQL Driver + `aibo_app` (`NOBYPASSRLS`)** mempertahankan **100% pencabutan Data API `anon`/`authenticated` (`LCK-33`) tanpa celah**, tetap menegakkan `FORCE ROW LEVEL SECURITY` di setiap query transaksi, **tidak menggunakan `SECURITY DEFINER`** untuk workflow transaksi tenant, **tidak menggunakan `service_role`** untuk operasi tenant reguler, mendukung `SAVEPOINT` per baris untuk import idempotent (`LCK-31`), dan menjaga seluruh logika bisnis + validasi Zod (`MED-03`) terpusat di backend TypeScript.

**Kontrak Wajib `aibo_app` & Wrapper `withTenantTransaction`:**
1. **Batas Privileges `aibo_app`:**
   - Memiliki atribut `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, **`NOBYPASSRLS`**, dan **tidak** terekspos ke browser maupun PostgREST (`DATABASE_URL` hanya server-side, bukan `NEXT_PUBLIC_`).
   - Diberi `GRANT EXECUTE` pada `public.current_tenant_id()` dan `public.current_user_role()`.
   - Diberi `SELECT`/`INSERT`/`UPDATE` pada tabel operasional `public` (dengan `ENABLE` + `FORCE ROW LEVEL SECURITY` tetap aktif untuk `aibo_app`: seluruh query wajib lolos `tenant_id = public.current_tenant_id()`); `INSERT`-only tanpa `UPDATE`/`DELETE` pada `audit_logs` & `inventory_movements`; `DELETE` hanya pada `sale_items` (saat `sales.status = 'open'`) dan `purchase_order_items` (saat PO `draft`/`rejected`) sesuai `LCK-34`.
   - **TIDAK** memiliki akses (`REVOKE ALL`) ke schema `platform.*`, `tenant_integration_secrets`, `webhook_events`, `tenant_applications`, dan `application_access_tokens` (tetap diisolasi ke jalur admin/webhook/secret khusus).
2. **Siklus Wajib Transaksi (`BEGIN ... COMMIT`):**
   - Next.js Route Handler memverifikasi sesi Supabase Auth via `@supabase/ssr` (`supabase.auth.getUser()` — server-verified; tidak pernah mempercayai `tenant_id` atau `role` dari client).
   - Di awal `BEGIN`, wrapper menjalankan secara **transaction-local (`is_local = true`)** sehingga konteks otomatis bersih saat `COMMIT`/`ROLLBACK` pada koneksi pooled:
     - `SELECT set_config('request.jwt.claim.sub', $verifiedUserId, true);`
     - `SELECT set_config('request.jwt.claims', json_build_object('sub', $verifiedUserId, 'role', 'authenticated')::text, true);`
     - `SET LOCAL lock_timeout = '5s';` dan `SET LOCAL statement_timeout = '15s';`
   - Wrapper memanggil `current_tenant_id()` & `current_user_role()` dan **fail-closed** (`403`) bila `NULL` (profil tidak aktif / tidak ada).
   - Validasi role, status, dan business rule dijalankan di dalam transaksi setelah baris target dikunci dengan `SELECT ... FOR UPDATE`.
3. **Urutan Row Locking Deterministik (Pencegahan Deadlock):**
   - (1) Kunci/catat `idempotency_keys` (`(tenant_id, endpoint_key, idempotency_key)`) di dalam transaksi yang sama (bila rollback, idempotency ikut rollback).
   - (2) Kunci dokumen induk (`sales`, `purchase_orders`, `sales_returns`, `missions`, `ai_recommendations`, `data_imports`) dengan `FOR UPDATE`.
   - (3) Kunci baris `inventory` berurutan **`ORDER BY product_id ASC FOR UPDATE`**.
   - (4) Kunci baris `product_batches` berurutan **`ORDER BY product_id ASC, expiry_date ASC NULLS LAST, received_at ASC, id ASC FOR UPDATE`** (menegakkan FEFO `LCK-19` sekaligus mencegah deadlock silang).
4. **Larangan I/O Eksternal di Dalam Transaksi:** Panggilan HTTP eksternal (Meta WhatsApp Cloud API, Google Gemini API) **dilarang** dijalankan di dalam transaksi DB terbuka. Gunakan pola dua fase: Tx 1 (validasi & persiapan singkat) → panggilan HTTP eksternal di luar transaksi → Tx 2 (lock `FOR UPDATE` + pembaruan status + `audit_logs` setelah respons valid, mis. `provider_message_id`).

**Daftar Workflow Kritis yang Wajib Atomik (`LCK-35`):**
1. **Pembayaran & Penyelesaian POS (`POST /sales/{id}/pay`):** `open → pending_payment → completed`, validasi 1 metode bayar (`LCK-22`), alokasi batch FEFO `FOR UPDATE`, pengurangan `inventory` & `product_batches` (`CHECK >= 0` per `LCK-28`), `inventory_movements` (`sale`), `audit_logs`, `idempotency_keys`.
2. **Void Transaksi Selesai (`POST /sales/{id}/void`):** eksklusif Manager (`LCK-23`), `completed → voided`, pemulihan `inventory` & `product_batches`, `inventory_movements` (`void_reversal`), `audit_logs`.
3. **Penerimaan Barang PO (`POST /purchase-orders/{id}/receipts`):** Owner/Manager, diizinkan dari `sent`/`confirmed`/`partially_received` (`LCK-31`), insert `goods_receipts` + `goods_receipt_items`, upsert `product_batches`, tambah `inventory`, `inventory_movements` (`purchase`), update `purchase_order_items.quantity_received` & `purchase_orders.status`, `audit_logs`.
4. **Penyesuaian Stok & Write-Off Stok Aktif (`POST /inventory/adjustments`):** Owner/Manager, `FOR UPDATE` pada `inventory`/`product_batches` (`CHECK >= 0`), `inventory_movements` (`adjustment`/`correction`/`write_off`), `audit_logs`.
5. **Penyelesaian Retur & Refund (`POST /sales/{id}/returns/{returnId}/complete`, `refund`):** Manager / Owner fallback (`LCK-23`, `LCK-31`), validasi kumulatif `sale_items.quantity`, restock hanya item `passed` + `restock=true` (item `write_off` tidak mengurangi stok ganda per `MED-01`), update `sales_returns`, `sales.payment_status`, `inventory_movements` (`return`), `audit_logs`.
6. **Penyelesaian Exchange & Transaksi Pengganti (`POST /sales/{id}/returns/{returnId}/complete`, `exchange`):** atomik bersama penyelesaian retur + pembuatan/penyelesaian `sales` & `sale_items` pengganti (`exchange_sale_id`) + FEFO barang pengganti + `price_difference`/`exchange_settlement_type` + lock deterministik `ORDER BY product_id ASC` atas gabungan produk retur & pengganti + `audit_logs`.
7. **Transisi Multi-Tabel Purchase Order (`PATCH /purchase-orders/{id}`, `/approve`, `/reject`, `/cancel`, `/short-close`, `/send` fase 1 & 2):** `FOR UPDATE` pada PO, validasi `po_approval_limit` / re-approval / aturan cancel & short-close Owner (`LCK-20`, `LCK-31`), pembaruan item/PO/`supplier_messages`/`mission_actions` terkait, `audit_logs`.
8. **Konversi Rekomendasi AI & Transisi Mission/Action (`POST /ai/recommendations/{id}/approve`, `/missions/{id}/approve`, `/actions`, `/cancel`):** `FOR UPDATE`, konversi unik 1-to-1 ke `missions`, pembaruan `mission_actions` (tanpa auto-terminasi Mission saat `rejected`/`expired` per `LCK-31`), `audit_logs`.
9. **Commit Import CSV/XLSX Idempotent (`POST /onboarding/imports/{id}/commit`):** `FOR UPDATE` pada `data_imports` + **`SAVEPOINT` per baris** untuk *partial success* (`LCK-29`) & `inventory_movements.idempotency_key` deterministik per `(import_id, row_number)` (`LCK-31`).
10. **Deaktivasi Staf / Perubahan Role (`PATCH /settings/employees/{id}`) & Pengajuan Retur (`POST /sales/{id}/returns`):** `FOR UPDATE` pada `profiles` (mencegah penonaktifan Owner aktif terakhir per `LCK-34`) + `audit_logs`; dan `FOR UPDATE` pada `sales`/`sale_items` untuk mencegah pengajuan retur melebihi `sale_items.quantity`.

#### Batas Akses System Administrator & Break-Glass di Database (`LCK-14`)

- System Administrator menggunakan autentikasi terpisah dan datanya berada pada schema `platform` (`platform.platform_admins`, `platform.break_glass_access_logs`, `platform.platform_audit_logs`), **tidak** memiliki baris pada `public.profiles` sehingga `current_tenant_id()` selalu `NULL` dan tidak memperoleh akses otomatis ke tenant mana pun.
- Backend administrasi platform hanya dapat membaca/memeriksa data tenant tertentu jika terdapat record aktif pada `platform.break_glass_access_logs` yang memenuhi seluruh syarat: `admin_id` aktif & `mfa_enabled = true`, `target_tenant_id` cocok, `authorized_by` dan `reason` terisi, `scope` mencakup modul/aksi yang diminta, `starts_at <= NOW() AND NOW() < expires_at`, dan `revoked_at IS NULL`.
- Setiap aksi selama sesi break-glass wajib menulis jejak pada `platform.platform_audit_logs` dan `public.audit_logs` milik `target_tenant_id` dengan `actor_type = 'platform_admin_break_glass'`.

---

### Integritas Relasi Antar-Tenant

Seluruh relasi antar tabel yang menyimpan data tenant wajib menjaga konsistensi `tenant_id`. Sistem tidak boleh mengizinkan suatu record tenant mengacu pada record milik tenant lain.

#### Unique Constraint untuk Relasi Komposit

Tabel induk yang menjadi target foreign key komposit harus menyediakan unique constraint `(tenant_id, id)`, meskipun `id` sudah menjadi primary key.

Ketentuan ini berlaku pada tabel yang menjadi target relasi tenant-scoped, antara lain:

- `profiles`
- `categories`
- `products`
- `product_batches`
- `suppliers`
- `purchase_orders`
- `purchase_order_items`
- `goods_receipts`
- `sales`
- `sale_items`
- `sales_returns`
- `ai_analysis_runs`
- `ai_conversations`
- `ai_recommendations`
- `missions`
- `mission_actions`
- `tenant_integrations`
- `tenant_subscriptions`

Selain unique constraint `(tenant_id, id)`, diperlukan unique constraint tambahan untuk mendukung integritas relasi retur:

- `sales_returns (tenant_id, id, sale_id)` unique
- `sale_items (tenant_id, id, sale_id, product_id)` unique

Constraint tambahan tersebut digunakan sebagai target foreign key komposit pada `sales_return_items`.

#### Foreign Key Komposit

Relasi antar tabel tenant-owned harus menggunakan pasangan kolom `(tenant_id, foreign_id)` untuk memastikan record induk dan anak berasal dari tenant yang sama.

Relasi yang wajib menerapkan ketentuan tersebut meliputi:

- `products` → `categories` dan `default_supplier_id` → `suppliers`
- `inventory` → `products`
- `product_batches` → `products`
- `inventory_movements` → `products`, `product_batches` (nullable), dan `profiles` melalui `created_by`
- `user_invitations` → `profiles` melalui `invited_by`
- `purchase_orders` → `suppliers` dan `profiles` melalui `created_by`, `submitted_by`, `approved_by`, `rejected_by`, `confirmed_by`, `short_closed_by`, `cancelled_by`
- `purchase_order_items` → `purchase_orders` dan `products`
- `goods_receipts` → `purchase_orders` dan `profiles` melalui `received_by`
- `goods_receipt_items` → `goods_receipts`, `purchase_order_items`, `products`, dan `product_batches` (nullable)
- `supplier_messages` → `suppliers` dan `purchase_orders`
- `sales` → `profiles` melalui `cashier_id`, `cancelled_by`, `void_requested_by`, `void_approved_by`
- `sale_items` → `sales`, `products`, dan `product_batches` (nullable)
- `sales_returns` → `sales` (`sale_id`, `exchange_sale_id` nullable) dan `profiles` (`submitted_by`, `reviewed_by`, `inspected_by`, `processed_by`, `cancelled_by`)
- `sales_return_items` → `sales_returns` melalui `(tenant_id, sales_return_id, sale_id)`.
- `sales_return_items` → `sale_items` melalui `(tenant_id, sale_item_id, sale_id, product_id)`.
- `sales_return_items` → `products` dan `product_batches` (nullable).
- `ai_conversations` → `profiles` melalui `user_id`
- `ai_messages` → `ai_conversations` dan `ai_analysis_runs` (nullable)
- `ai_recommendations` → `ai_analysis_runs` dan `profiles` melalui `reviewed_by`, `cancelled_by`
- `missions` → `ai_recommendations` dan `profiles` melalui `created_by`, `assigned_to`, `approved_by`
- `mission_actions` → `missions` dan `profiles` melalui `approved_by`
- `mission_actions.executed_by` → `profiles` jika `actor_type = 'user'`
- `notifications` → `profiles` melalui `(tenant_id, recipient_id)`
- `data_imports` → `profiles` melalui `(tenant_id, created_by)`
- `report_exports` → `profiles` melalui `(tenant_id, requested_by)`
- `subscription_payments` → `tenant_subscriptions` melalui `(tenant_id, subscription_id)`
- `tenant_integration_secrets` → `tenant_integrations`
- `audit_logs` → `profiles` melalui `actor_id` jika `actor_type = 'user'`

Seluruh relasi pengguna harus memastikan bahwa profil yang dirujuk berasal dari tenant yang sama.

Untuk `sales_return_items`, integritas relasi harus memastikan:

- `sale_item_id` mengacu pada item penjualan dari transaksi yang sama dengan `sales_return_items.sales_return_id` melalui `sales_returns.sale_id`.
- `product_id` harus sama dengan `sale_items.product_id` yang dirujuk.
- Tenant pada seluruh relasi tersebut harus sama.

Konsistensi ini harus diperkuat dengan constraint database yang sesuai, bukan hanya pemeriksaan backend.

#### Kebijakan Soft Delete, Deaktivasi, `ON DELETE RESTRICT`, & Perlindungan Data Historis (`DBM-04` / `LCK-34`)

Seluruh **41 tabel MVP** diklasifikasikan secara tegas ke dalam **5 kategori siklus penghapusan** tanpa mengubah struktur 41 tabel (`LCK-32`) maupun merusak composite FK, RLS (`LCK-33`), audit logging, dan RBAC (`LCK-26`):

| Kategori | Jumlah | Daftar Tabel | Mekanisme Resmi | Hard Delete? |
|---|---:|---|---|---|
| **1. Soft Delete / Deaktivasi (`is_active = false`)** | 6 | `profiles` (+ `deactivated_at`), `products`, `categories`, `suppliers`, `subscription_plans`, `platform.platform_admins` | `PATCH` `is_active = false` (dapat diaktifkan kembali sesuai RBAC; wajib `audit_logs`; pada `profiles` otomatis mencabut sesi & *fail-closed* `current_tenant_id() = NULL`) | **DILARANG** |
| **2. Deaktivasi Berbasis Toggle / Status Lifecycle** | 12 | `tenant_integrations` (`is_enabled = false` / `status = 'disconnected'`), `tenants` (`status`), `tenant_subscriptions` (`status`), `user_invitations` (`revoked`/`expired`), `sales` (`cancelled`/`voided`), `sales_returns` (`cancelled`/`rejected`), `purchase_orders` (`cancelled`/`rejected`), `ai_recommendations` (`rejected`/`expired`/`cancelled`), `missions` (`cancelled` + `closure_reason`), `mission_actions` (`rejected`/`cancelled`/`expired`), `data_imports` (`cancelled`), `tenant_applications` (`rejected`/`provisioned`) | Transisi status / toggle eksplisit via endpoint backend + `audit_logs` | **DILARANG** |
| **3. Append-Only & Histori Transaksi/Ledger Imutabel** | 14 | `inventory_movements`, `audit_logs`, `platform.platform_audit_logs`, `platform.break_glass_access_logs` (dihentikan lewat `revoked_at`), `inventory`, `product_batches` (batch habis bertahan pada `quantity = 0`), `goods_receipts`, `goods_receipt_items`, `supplier_messages`, `sales_return_items`, `subscription_payments`, `ai_analysis_runs`, `ai_conversations`, `ai_messages` | Koreksi hanya melalui entri kompensasi baru (`correction`/`adjustment`/`void_reversal`); tidak pernah diubah/dihapus | **DILARANG MUTLAK** |
| **4. Child Draft / Pra-Commit (Hard Delete Sempit Terkendali)** | 2 | `sale_items`, `purchase_order_items` | Penghapusan baris item internal oleh backend saat pengeditan dokumen belum terkunci | **DIPERBOLEHKAN TERBATAS** hanya via backend saat `sales.status = 'open' AND payment_status = 'unpaid'` (`PATCH /sales/{id}`) atau `purchase_orders.status IN ('draft', 'rejected')` (`PATCH /purchase-orders/{id}`); **DILARANG** setelah status terkunci |
| **5. Sistem Ephemeral & Secret Hygiene (Server-Only)** | 7 | `tenant_integration_secrets`, `idempotency_keys`, `background_jobs`, `webhook_events`, `application_access_tokens`, `report_exports`, `notifications` | Tidak ada `DELETE` oleh pengguna tenant (`REVOKE DELETE` per `LCK-33`); pembersihan hanya oleh proses server-side terkontrol | **DIPERBOLEHKAN SERVER-ONLY** secara spesifik: `tenant_integration_secrets` saat disconnect/rotasi secret WA; `idempotency_keys` setelah `expires_at < NOW()`; `background_jobs` terminal (`completed`/`failed`) lewat masa simpan operasional; `application_access_tokens`/`webhook_events`/`report_exports`/`notifications` hanya mengikuti kebijakan retensi final (`DBM-08`, dengan tetap menghormati FK `ON DELETE RESTRICT`) |

*(Verifikasi total: `6 + 12 + 14 + 2 + 7 = 41 tabel MVP`.)*

**Kebijakan Universal `ON DELETE RESTRICT` (Tanpa `ON DELETE CASCADE`):**
- Seluruh foreign key tunggal maupun **composite FK `(tenant_id, <entity>_id)`** pada 41 tabel wajib menggunakan **`ON DELETE RESTRICT`** (`ON DELETE CASCADE` **dilarang** di seluruh tabel operasional, historis, finansial, inventaris, procurement, AI, mission, pengguna, tenant, dan audit).
- Cakupan wajib `ON DELETE RESTRICT`:
  1. **Tenant (`tenants.id`):** seluruh 32 tabel bertenant + `tenant_applications.provisioned_tenant_id` + `platform.break_glass_access_logs.target_tenant_id` (mencegah penghapusan data tenant secara kaskade; selaras dengan `LCK-16`).
  2. **Pengguna & Staf (`profiles(tenant_id, id)` & `auth.users(id)`):** `profiles.id → auth.users(id)` dan seluruh 23+ FK komposit pengguna pada `sales`, `purchase_orders`, `goods_receipts`, `inventory_movements`, `sales_returns`, `user_invitations`, `missions`, `mission_actions`, `ai_conversations`, `ai_recommendations`, `data_imports`, `report_exports`, dan `notifications`.
  3. **Produk, Kategori, & Batch (`products`, `categories`, `product_batches`):** `products → categories`, `inventory → products`, `product_batches → products`, `inventory_movements → products/product_batches`, `sale_items → products/product_batches`, `sales_return_items → products/product_batches`, `purchase_order_items → products`, `goods_receipt_items → products/product_batches`.
  4. **Supplier & Procurement (`suppliers`, `purchase_orders`, `purchase_order_items`, `goods_receipts`):** `products.default_supplier_id → suppliers`, `purchase_orders → suppliers`, `purchase_order_items → purchase_orders`, `goods_receipts → purchase_orders`, `goods_receipt_items → goods_receipts/purchase_order_items`, `supplier_messages → suppliers/purchase_orders`.
  5. **Penjualan & Retur (`sales`, `sale_items`, `sales_returns`):** `sale_items → sales`, `sales_returns → sales` (`sale_id` & `exchange_sale_id`), `sales_return_items → sales_returns(tenant_id, id, sale_id)` & `sale_items(tenant_id, id, sale_id, product_id)`.
  6. **AI & Missions (`ai_analysis_runs`, `ai_conversations`, `ai_recommendations`, `missions`):** `ai_messages → ai_conversations/ai_analysis_runs`, `ai_recommendations → ai_analysis_runs`, `missions → ai_recommendations`, `mission_actions → missions`.
  7. **Billing, Integrasi, Aplikasi, & Platform (`subscription_plans`, `tenant_subscriptions`, `tenant_integrations`, `tenant_applications`, `platform.platform_admins`, `webhook_events`):** seluruh FK antar tabel tersebut (termasuk `supplier_messages.webhook_event_id → webhook_events`).

**Pemisahan Tegas Soft Delete vs Hard Delete vs Retensi Data Historis:**
- **Soft Delete / Deaktivasi (`is_active = false` / `is_enabled = false`):** menyembunyikan entitas master dari pilihan transaksi baru (`is_active = true` secara default), namun tetap mempertahankan seluruh tautan FK dan tampilan histori pada transaksi/laporan lama.
- **Hard Delete Diperbolehkan:** hanya untuk (a) penghapusan child draft pra-commit (`sale_items` pada `sales.status = 'open'`; `purchase_order_items` pada `purchase_orders.status IN ('draft', 'rejected')`) melalui backend, dan (b) kebersihan server-side atas secret yang diputus/dirotasi (`tenant_integration_secrets`) serta cache ephemeral kedaluwarsa (`idempotency_keys`, `background_jobs` terminal).
- **Hard Delete Dilarang:** seluruh transaksi selesai/dibatalkan/void, retur, PO pasca-draft, penerimaan barang, `inventory`, `product_batches`, `inventory_movements`, `audit_logs`, `platform.*`, `profiles`, `products`, `categories`, `suppliers`, `tenants`, `tenant_subscriptions`, `subscription_payments`, `ai_*`, `missions`, dan `mission_actions`.
- **Retensi Data Historis:** data transaksi, audit, pesan WhatsApp, log AI, serta data tenant pasca-berakhirnya langganan (`LCK-16`) **tidak dihapus otomatis** di MVP; durasi arsip/retensi jangka panjang ditetapkan terpisah pada `DBM-08`.

#### Referensi Polimorfik

Kolom `reference_type` dan `reference_id` pada `inventory_movements`, serta `entity_type` dan `entity_id` pada `audit_logs`, merupakan referensi polimorfik.

Karena satu pasangan kolom dapat menunjuk ke beberapa tabel, integritas referensinya harus divalidasi melalui mekanisme backend yang terkontrol atau desain relasi eksplisit yang sesuai.

Validasi wajib memastikan record tujuan benar-benar ada dan berada dalam tenant yang sama.

#### Identitas Sistem

Kolom yang dapat diisi oleh proses sistem, seperti `mission_actions.executed_by`, tidak boleh dipaksakan mengacu pada `profiles` jika pelakunya bukan pengguna tenant.

Identitas pengguna dan identitas proses sistem harus dapat dibedakan secara jelas. Mekanisme pencatatan pelaku sistem ditetapkan dalam rancangan implementasi.

#### Spesifikasi Automated RLS & Tenant Isolation Tests (`DBM-02` / `LCK-33`)

> **Status Pengujian:** **SPESIFIKASI RANCANGAN (BELUM DIJALANKAN)** — Eksekusi suite pengujian otomatis berikut wajib lulus 100% pada lingkungan database Supabase segera setelah migrasi fondasi dijalankan, sebelum pengembangan fitur operasional dimulai.

**Fixture Minimal (2 Tenant):**
- **Tenant A:** `owner_a`, `manager_a`, `cashier_a1`, `cashier_a2`, `inactive_user_a` (`is_active = false`), beserta data uji pada seluruh modul (`products`, `product_batches`, `sales` milik `cashier_a1` & `cashier_a2`, `sale_items`, `sales_returns`, `purchase_orders`, `goods_receipts`, `missions`, `ai_recommendations`, `audit_logs`, `tenant_integrations`, `tenant_integration_secrets`).
- **Tenant B:** `owner_b`, `manager_b`, `cashier_b1`, beserta data uji setara.
- **Aktor Eksternal / Platform:** `anon_client` (tanpa JWT) dan `sysadmin_1` (`platform.platform_admins`, MFA aktif, tidak terdaftar di `public.profiles`).

| Test ID | Tipe | Aktor & Skenario | Hasil yang Diharapkan |
|---|---|---|---|
| **RLS-T01** | Negatif | `owner_a`, `manager_a`, `cashier_a1` menjalankan `SELECT` atas data Tenant B (meliputi `tenants`, `profiles`, `categories`, `inventory`, `sales`, `sales_returns`, `suppliers`, `missions`, `ai_recommendations`, `notifications`, `data_imports`, `report_exports`) | Mengembalikan **0 baris** (tidak ada data Tenant B yang terbaca meski UUID Tenant B diketahui). |
| **RLS-T02** | Negatif | `owner_a`/`manager_a`/`cashier_a1` mencoba `INSERT` baris dengan `tenant_id = tenant_b` (termasuk memalsukan `tenant_id` pada request) | Ditolak PostgreSQL RLS (`42501 new row violates row-level security policy`). |
| **RLS-T03** | Negatif | `owner_a` mencoba `INSERT` baris di Tenant A dengan FK menunjuk record Tenant B (`products.category_id`, `sales_return_items → sale_items`, `data_imports.created_by`, `report_exports.requested_by`, `subscription_payments.subscription_id`) | Ditolak constraint composite FK (`23503 foreign_key_violation`). |
| **RLS-T04** | Negatif | `owner_a`/`manager_a` mencoba `UPDATE` record Tenant B berdasarkan UUID, atau mengubah `tenant_id` record Tenant A menjadi `tenant_b` | **0 baris terpengaruh** untuk target Tenant B; upaya pemindahan `tenant_id` ditolak `WITH CHECK` RLS (`42501`). |
| **RLS-T05** | Negatif | `owner_a`/`manager_a`/`cashier_a1` mencoba `DELETE` record Tenant B maupun record historis Tenant A (`sales`, `inventory_movements`, `audit_logs`, `purchase_orders`, `products`, `profiles`) | Ditolak (`42501 permission denied` / 0 baris terpengaruh; tidak ada `DELETE` grant & policy). |
| **RLS-T06** | Negatif | `anon_client` (tanpa JWT) dan `inactive_user_a` (`is_active = false`) mengakses tabel operasional atau memanggil `current_tenant_id()` | `anon_client` ditolak `42501`; `inactive_user_a` memperoleh `current_tenant_id() = NULL` sehingga seluruh query menghasilkan 0 baris / ditolak RLS (*fail-closed*). |
| **RLS-T07** | Negatif | `cashier_a1` (memegang JWT valid Supabase Auth) memanggil PostgREST Data API langsung ke `/rest/v1/products?select=id,purchase_price`, `/rest/v1/product_batches?select=id,unit_cost`, `/rest/v1/sale_items?select=id,unit_cost_snapshot`, `/rest/v1/purchase_orders`, `/rest/v1/goods_receipts`, `/rest/v1/tenant_integration_secrets` | **Ditolak langsung di level database/Data API (`403` / `42501 permission denied`)** — membuktikan proteksi tidak hanya bergantung pada UI atau projection Next.js. |
| **RLS-T08** | Positif | `cashier_a1` membaca `GET /api/v1/products`, `GET /api/v1/products/{id}/batches`, dan `GET /api/v1/sales/{id}` (miliknya sendiri) melalui backend Next.js | `200 OK`, hanya mengembalikan data Tenant A, dan field `purchasePrice`/`unitCost`/`unitCostSnapshot` **tidak ada** dalam payload response. |
| **RLS-T09** | Positif | `owner_a` dan `manager_a` mengakses `GET /api/v1/products`, `GET /api/v1/purchase-orders`, dan `GET /api/v1/goods-receipts` melalui backend Next.js | `200 OK`, kolom biaya sensitif dikembalikan secara sah **hanya untuk data Tenant A**. |
| **RLS-T10** | Positif + Negatif | `cashier_a1` membaca `sales` & `sales_returns` milik `cashier_a1` vs milik `cashier_a2` di Tenant A | Transaksi `cashier_id = cashier_a1` **berhasil** dibaca; transaksi `cashier_id = cashier_a2` mengembalikan **0 baris / ditolak** (`HIGH-01`, `LCK-26`). |
| **RLS-T11** | Negatif | `cashier_a1` mencoba `INSERT`/`UPDATE` pada `inventory`, `inventory_movements`, `goods_receipts`, `purchase_orders`, `suppliers`, `user_invitations`, `tenant_integrations`, atau mengubah `profiles.role` miliknya sendiri | Ditolak RLS (`42501`) dan backend (`403`). |
| **RLS-T12** | Positif + Negatif | `manager_a` mengundang/mengubah/menonaktifkan `cashier_a1` vs mencoba mengubah `owner_a`/Manager lain, menaikkan role `cashier_a1`, atau menaikkan role dirinya sendiri menjadi `owner` | Pengelolaan akun `cashier_a1` **berhasil** & tercatat di `audit_logs`; upaya terhadap non-Cashier atau eskalasi hak akses **ditolak** oleh `profiles`/`user_invitations` RLS `WITH CHECK` & backend (`42501` / `403`, `LCK-26`). |
| **RLS-T13** | Positif | `owner_a` & `manager_a` menjalankan CRUD operasional yang sah pada Tenant A (`categories`, `suppliers`, `missions`, `notifications` milik sendiri, `sales` `open`) | Seluruh operasi sah **berhasil** pada Tenant A dan terisolasi penuh dari Tenant B. |
| **RLS-T14** | Positif + Negatif | `owner_a` menjalankan `UPDATE tenants` pada Tenant A vs Tenant B; `manager_a` & `cashier_a1` mencoba `UPDATE tenants` Tenant A | `owner_a` pada Tenant A **berhasil**; `owner_a` pada Tenant B serta `manager_a`/`cashier_a1` pada Tenant A **ditolak** (`42501` / 0 baris). |
| **RLS-T15** | Negatif | `sysadmin_1` mencoba mengakses data operasional Tenant A/B tanpa sesi break-glass aktif; dan `owner_a` mencoba mengakses `platform.*` atau 6 tabel `Tier C` | Keduanya **ditolak** (`sysadmin_1` tidak memiliki akses otomatis ke tenant; `owner_a` ditolak `42501` pada schema `platform` & `Tier C`). |
| **RLS-T16** | Positif + Negatif | `sysadmin_1` menjalankan akses dengan sesi break-glass valid (`target_tenant_id = tenant_a`, `authorized_by`, `reason`, `scope`, `starts_at <= NOW() < expires_at`, `revoked_at IS NULL`) ke Tenant A sesuai scope vs ke Tenant B atau di luar scope | Akses ke Tenant A sesuai scope **berhasil** dan tercatat di `platform.break_glass_access_logs`, `platform.platform_audit_logs`, & `audit_logs` Tenant A (`actor_type = 'platform_admin_break_glass'`); akses ke Tenant B atau luar scope **ditolak**. |
| **RLS-T17** | Negatif | `sysadmin_1` menggunakan sesi break-glass yang sudah kedaluwarsa (`NOW() >= expires_at`) atau sudah dicabut (`revoked_at IS NOT NULL`) | **Ditolak** seketika dan tercatat sebagai `outcome = 'denied'`. |
| **RLS-T18** | Negatif | `owner_a`/`manager_a`/`cashier_a1` mencoba `UPDATE` atau `DELETE` pada `audit_logs` & `inventory_movements`, atau `DELETE` pada `sales` berstatus `completed` | **Ditolak** (`42501` / 0 baris terpengaruh; integritas *append-only* terjaga). |

## 10. Indeks yang disarankan

Indeks awal yang wajib/direkomendasikan:

- `profiles (tenant_id, role, is_active)` — daftar pengguna & validasi ketersediaan Manager (fallback retur)
- `user_invitations (tenant_id, lower(email))` partial unique (`WHERE status = 'pending'`) & `user_invitations (tenant_id, status, expires_at)`
- `products (tenant_id, sku)` unique
- `products (tenant_id, barcode)` partial unique (`WHERE barcode IS NOT NULL`)
- `inventory (tenant_id, product_id)` unique
- `product_batches (tenant_id, product_id, batch_number)` unique
- `product_batches (tenant_id, product_id, expiry_date ASC NULLS LAST, received_at ASC)` partial index (`WHERE quantity > 0`) — indeks utama FEFO
- `sales (tenant_id, sold_at DESC)`
- `sales (tenant_id, status, sold_at DESC)`
- `sales (tenant_id, cashier_id, created_at DESC)` — indeks scoping riwayat transaksi Cashier (`HIGH-01` / `LCK-26`)
- `sales (tenant_id, receipt_number)` unique
- `sale_items (tenant_id, sale_id)`
- `sales_returns (tenant_id, sale_id, status)`
- `sales_return_items (tenant_id, sales_return_id)` & `sales_return_items (tenant_id, sale_item_id)` — validasi kuantitas retur kumulatif
- `inventory_movements (tenant_id, product_id, created_at DESC)`
- `purchase_orders (tenant_id, status, created_at DESC)`
- `purchase_orders (tenant_id, order_number)` unique
- `purchase_order_items (tenant_id, purchase_order_id)`
- `goods_receipts (tenant_id, purchase_order_id, received_at DESC)`
- `goods_receipt_items (tenant_id, goods_receipt_id)` & `goods_receipt_items (tenant_id, purchase_order_item_id)`
- `supplier_messages (tenant_id, supplier_id, created_at DESC)`, `supplier_messages (tenant_id, purchase_order_id, created_at DESC)`, & partial index `supplier_messages (tenant_id, provider_message_id) WHERE provider_message_id IS NOT NULL`
- `tenant_integrations (provider, external_account_id)` partial unique (`WHERE external_account_id IS NOT NULL`)
- `webhook_events (provider, external_event_id)` unique
- `idempotency_keys (tenant_id, endpoint_key, idempotency_key)` unique & `idempotency_keys (expires_at)`
- `data_imports (tenant_id, created_at DESC)` & `report_exports (tenant_id, created_at DESC)`
- `notifications (tenant_id, recipient_id, read_at, created_at DESC)`
- `background_jobs (status, run_after)` partial index (`WHERE status IN ('queued', 'processing')`)
- `ai_analysis_runs (tenant_id, analysis_type, created_at DESC)` — pencarian `morning_brief` terbaru
- `ai_conversations (tenant_id, user_id, updated_at DESC)` & `ai_messages (tenant_id, conversation_id, created_at ASC)`
- `ai_recommendations (tenant_id, status, created_at DESC)` & `ai_recommendations (tenant_id, status, expires_at)` — scheduler expiry 7 hari (`LCK-31`)
- `missions (tenant_id, status, priority)` & `missions (tenant_id, assigned_to, status)`
- `mission_actions (tenant_id, mission_id, created_at ASC)` & partial index `mission_actions (tenant_id, status, expires_at) WHERE status = 'waiting_approval' AND expires_at IS NOT NULL`
- `audit_logs (tenant_id, created_at DESC)` & `audit_logs (tenant_id, entity_type, entity_id, created_at DESC)`
- `tenant_applications (status, created_at DESC)`, `tenant_applications (lower(owner_email))`, & `application_access_tokens (application_id, revoked_at, expires_at)`
- `platform.break_glass_access_logs (target_tenant_id, starts_at DESC)` & `platform.platform_audit_logs (created_at DESC)`

## 11. Keputusan yang Masih Perlu Dikonfirmasi

1. **Metode penilaian HPP (COGS):** Apakah memakai *actual batch cost* (FEFO), *moving average*, atau harga beli terakhir? (`DBM-07`)
2. **Kebijakan retensi data:** Durasi penyimpanan transaksi, pesan WhatsApp, log analisis AI, audit log, log aplikasi, serta data tenant pasca-berakhirnya subscription (`DBM-08`).

## 12. Catatan Status

Dokumen ini merupakan **Baseline v1.0** spesifikasi skema database yang telah difinalisasi penuh untuk `DBM-01`/`HIGH-01` (`LCK-32`), `DBM-02` (`LCK-33`), `DBM-04` (`LCK-34`), dan `DBM-05` (`LCK-35`), serta diselaraskan dengan seluruh keputusan terkunci (`LCK-01`–`LCK-39`, termasuk `API-03`, `AIB-01`, `INF-01` yang mempertahankan driver `postgres@4.3.0`, dan `INF-02` Supabase Storage tanpa mengubah struktur **41 tabel MVP**), remediation Final Audit, dan seluruh **100 endpoint** `API_SPEC.md`, namun belum berupa file migrasi SQL yang telah dieksekusi.

Sebelum menulis dan menjalankan migration SQL produksi:
- **0 item `OPEN` wajib sebelum coding tersisa** pada `drafts/DECISION_LOG_DRAFT.md` (seluruh keputusan bisnis wajib sebelum coding, seluruh `DBM-01` s.d. `DBM-06`, `API-03`, `AIB-01`, `INF-01`, serta `INF-02` sudah 100% terkunci). Item bisnis di §11 (`DBM-07`, `DBM-08` termasuk retensi legal `return-evidence` & `onboarding-documents`) aman diputuskan pada tahap pra-produksi/laporan lanjutan.
- Turunkan definisi tabel menjadi file migrasi Supabase berurutan lengkap dengan constraint komposit (`ON DELETE RESTRICT`), `CHECK (quantity >= 0)` mutlak, `CHECK` status (`text` + `CHECK`, bukan Postgres `ENUM`), `CHECK` metode pembayaran & `payment_verification_source`, index, helper function `current_tenant_id()` & `current_user_role()`, seluruh RLS policies (`SELECT/INSERT/UPDATE/DELETE`), pencabutan Supabase Data API grants untuk tabel biaya sensitif/server-only/platform, dan role backend khusus `aibo_app` (`NOBYPASSRLS`) untuk transaksi atomik (`LCK-35`).
- Jalankan dan pastikan kelulusan 100% automated RLS test 2-tenant (`RLS-T01`–`RLS-T18`) pada lingkungan database Supabase sebelum pengembangan fitur operasional dimulai.
