# AIBO - Architecture

**Version:** Baseline v1.0\
**Status:** Baseline arsitektur pra-implementasi (`LCK-01`–`LCK-39` terkunci; **0 item `OPEN` wajib sebelum coding tersisa**; 18 item `Boleh Ditunda` tercatat di `drafts/DECISION_LOG_DRAFT.md`)\
**Product:** AIBO (Artificial Intelligence Bisnis Operasional)

## 1. Purpose

Dokumen ini menjelaskan rancangan arsitektur tingkat tinggi AIBO,
termasuk komponen utama, hubungan antar-komponen, alur data, integrasi
AI dan WhatsApp, serta prinsip isolasi data antar-supermarket.

Dokumen ini melengkapi: - `docs/PRD.md` - `docs/TECH_SPEC.md`

## 2. Architecture Overview

AIBO menggunakan arsitektur full-stack web application berbasis Next.js,
dengan Supabase sebagai layanan PostgreSQL dan autentikasi.

Komponen utama:

1.  **Presentation Layer** --- halaman dan komponen antarmuka Next.js.
2.  **Application Layer** --- server-side logic, API routes/Route
    Handlers, validasi, dan otorisasi.
3.  **Data Layer** --- PostgreSQL yang dikelola melalui Supabase.
4.  **Authentication Layer** --- Supabase Auth untuk pengguna tenant; autentikasi dan sesi terpisah untuk System Administrator.
5.  **AI Integration Layer** --- integrasi server-side dengan Gemini
    API.
6.  **External Integration Layer** --- WhatsApp Business Cloud API dan
    webhook.
7.  **Background Processing** --- pekerjaan terjadwal atau proses
    asinkron untuk pemantauan misi, notifikasi, dan retry integrasi.

## 3. High-Level Component Diagram

```mermaid
flowchart TD
    subgraph TENANT["Tenant Application"]
        U[Owner / Manager / Cashier] --> FE[Next.js Frontend]
        FE --> BE[Next.js Server-side]
        BE --> AUTH[Supabase Auth]
        BE --> DB[("Tenant Operational Data - Logical")]
    end

    subgraph PLATFORM["Platform Administration"]
        SA[System Administrator] --> AFE[Admin Interface]
        AFE --> ABE[Admin Backend]
        ABE --> AAUTH[Separate Admin Auth]
        ABE --> PDB[("Platform Admin Data - Logical")]
    end

    BE --> AI[Gemini API]
    BE --> WA[WhatsApp Business Cloud API]
    WA --> WH[Webhook Endpoint]
    WH --> BE

    ABE -.->|Controlled break-glass access| DB
```

> **Catatan Batas Data:** Pemisahan antara `Tenant Operational Data` (mis. schema `public` dengan RLS) dan `Platform Admin Data` (mis. schema `platform`) pada diagram di atas merupakan **batas arsitektur, skema, dan hak akses logis**, bukan keharusan untuk menggunakan dua database fisik atau dua project Supabase yang berbeda (lihat §4.4 dan §9).

Semua akses ke Gemini API dan WhatsApp Business Cloud API dilakukan
melalui server, bukan langsung dari browser pengguna.

## 4. Main Components and Responsibilities

### 4.1 Frontend

Teknologi: Next.js, TypeScript, dan Tailwind CSS.

Tanggung jawab: - Menampilkan Dashboard, Inventory, Kasir, Sales,
Missions, Reports, dan Settings. - Mengelola interaksi pengguna dan
state antarmuka. - Mengirim request ke server. - Menampilkan status
proses, notifikasi, dan hasil rekomendasi AI. - Tidak menyimpan secret
API key atau menjalankan keputusan bisnis yang membutuhkan otorisasi
server.

### 4.2 Application Server

Teknologi: Next.js server-side dan Route Handlers/API.

Tanggung jawab: - Memvalidasi request. - Memeriksa sesi, tenant, dan hak
akses pengguna. - Menjalankan business logic. - Menghitung metrik bisnis
berdasarkan data tersimpan. - Mengelola transaksi penjualan, perubahan
stok, purchase order, dan misi. - Memanggil Gemini API dan WhatsApp API
secara aman. - Mencatat audit log dan status eksekusi.

### 4.3 Authentication

AIBO menggunakan pemisahan identitas dan sesi autentikasi antara pengguna tenant dan System Administrator.

**Tenant Authentication**
- Menggunakan Supabase Auth untuk registrasi, login, dan pengelolaan sesi Owner, Manager, dan Cashier.
- Identitas pengguna terhubung dengan satu tenant dan role yang dimilikinya.
- Satu akun hanya dapat menjadi anggota satu tenant.
- Tenant context ditentukan dan divalidasi oleh backend berdasarkan sesi pengguna.

**Platform Administration Authentication**
- System Administrator menggunakan mekanisme autentikasi dan sesi yang terpisah dari pengguna tenant.
- System Administrator bukan anggota tenant dan tidak memiliki akses otomatis terhadap data operasional tenant.
- Akses khusus ke data tenant hanya dapat dilakukan melalui mekanisme break-glass yang memerlukan otorisasi, alasan, batas waktu, dan audit.

### 4.4 Database

AIBO menggunakan Supabase PostgreSQL sebagai database utama untuk menyimpan data operasional tenant.

Data yang disimpan meliputi:
- Tenant dan pengguna tenant.
- Produk dan kategori.
- Stok dan pergerakan inventaris.
- Transaksi penjualan dan pembayaran.
- Supplier dan purchase order.
- Missions dan aktivitas operasional.
- Laporan dan audit log.

Setiap data operasional tenant memiliki konteks `tenant_id` untuk menjaga isolasi data antar-tenant.

Row Level Security (RLS) digunakan sebagai lapisan perlindungan tambahan. Backend tetap wajib melakukan validasi autentikasi, tenant context, role, dan permission sebelum menjalankan operasi database.

Data administrasi platform dikelola secara terpisah dari data operasional tenant. Pemisahan ini merupakan batas arsitektur dan keamanan, bukan keputusan bahwa database atau proyek Supabase harus berbeda.

### 4.5 AI Integration

Teknologi: Gemini API.

Tanggung jawab: - Menerima konteks bisnis terpilih dari application
server. - Menganalisis hasil perhitungan backend. - Menghasilkan
ringkasan, deteksi masalah, dan rekomendasi. - Mengembalikan rekomendasi
terstruktur agar dapat divalidasi server.

AI tidak menjadi sumber kebenaran untuk angka bisnis. Perhitungan omzet,
margin, stok, dan metrik lain dilakukan oleh backend dari data database.
Rekomendasi AI harus merujuk pada data yang tersedia dan menyatakan
keterbatasan jika data tidak cukup.

### 4.6 WhatsApp Integration

Teknologi: WhatsApp Business Cloud API (Meta). Setiap tenant menggunakan akun WhatsApp Business miliknya sendiri dengan konfigurasi dan kredensial terisolasi per tenant.

Tanggung jawab: - Mengirim pesan supplier setelah tindakan disetujui
pengguna berwenang menggunakan akun WhatsApp tenant terkait. - Menerima event balasan melalui webhook (`GET` verifikasi challenge dan `POST` event). -
Memvalidasi signature webhook (`X-Hub-Signature-256`), melakukan deduplikasi/idempotency event, dan mengaitkan balasan dengan tenant, supplier, serta purchase order yang benar. - Memperbarui status hanya setelah event tervalidasi. - Menangani kegagalan pengiriman, retry terbatas, dan pencatatan riwayat.

## 5. Multi-Tenant Architecture

AIBO dirancang sebagai SaaS multi-tenant. Setiap tenant merepresentasikan tepat satu lokasi supermarket. Setiap tenant memiliki data operasional dan akses pengguna yang terisolasi dari tenant lainnya.

Prinsip arsitektur:

- Setiap record data operasional tenant harus terhubung dengan `tenant_id`.
- Satu akun pengguna hanya dapat menjadi anggota satu tenant.
- Setiap pengguna memiliki role dan permission sesuai kewenangannya.
- Satu tenant hanya merepresentasikan satu lokasi supermarket.
- Pengelolaan banyak cabang dalam satu tenant tidak termasuk ruang lingkup AIBO.
- Tidak tersedia fitur pemilihan atau perpindahan cabang.
- Server menentukan tenant berdasarkan sesi dan keanggotaan pengguna yang telah divalidasi, bukan mempercayai `tenant_id` yang dikirim bebas oleh browser.
- Row Level Security (RLS) digunakan sebagai lapisan pertahanan tambahan di database.
- Seluruh query, mutation, akses file, laporan, dan proses background wajib menerapkan konteks tenant yang benar.
- Pengujian keamanan wajib mencakup upaya pengguna dari tenant A untuk mengakses atau mengubah data tenant B.

Setiap operasi terhadap data tenant wajib melewati validasi autentikasi, tenant context, role, dan permission di backend. Isolasi tenant harus tetap berlaku pada proses sinkronisasi, integrasi eksternal, webhook, dan background jobs.

## 6. Core Data Flow

### 6.1 User Request

1. Pengguna membuka fitur melalui frontend.
2. Frontend mengirim request ke application server.
3. Server memvalidasi sesi autentikasi pengguna.
4. Server menentukan tenant context berdasarkan identitas dan keanggotaan pengguna yang tervalidasi.
5. Server memeriksa role dan permission berdasarkan tindakan yang diminta.
6. Server menjalankan business logic serta membaca atau mengubah data melalui mekanisme yang sesuai.
7. Server mencatat audit log untuk tindakan yang memerlukannya.
8. Server mengembalikan hasil yang aman untuk ditampilkan frontend.

### 6.2 AI Recommendation

1. Backend mengambil data bisnis yang relevan sesuai tenant dan periode analisis.
2. Backend menghitung metrik bisnis secara deterministik (termasuk rata-rata penjualan 7 hari & 30 hari serta *days of supply*) dan menerapkan aturan *cold start* (`<7` hari = fakta saja tanpa prediksi; `7–29` hari = prediksi dengan kepercayaan rendah; `≥30` hari = analisis forecasting lengkap per `LCK-30`).
3. Backend mengirim konteks data terpilih ke Gemini API dengan menerapkan prinsip data minimization.
4. Gemini menghasilkan analisis dan rekomendasi berdasarkan konteks yang diberikan.
5. Backend memvalidasi struktur, referensi data, konsistensi, dan kelayakan rekomendasi.
6. Rekomendasi menyertakan alasan, sumber data, prioritas, tingkat keyakinan, dan estimasi dampak jika relevan.
7. Backend menyimpan rekomendasi sebagai item yang menunggu tinjauan atau persetujuan.
8. Frontend menampilkan rekomendasi kepada pengguna yang memiliki permission sesuai tindakan terkait.

AI tidak memiliki kewenangan untuk melewati validasi backend, mengubah data secara langsung, atau menjalankan tindakan berdampak tanpa otorisasi.

### 6.3 Human Approval and Closed-Loop Execution

1. AI menghasilkan rekomendasi atau sistem menerima permintaan tindakan dari pengguna.
2. Pengguna yang berwenang meninjau detail, alasan, dampak, dan data pendukung.
3. Sistem menentukan pihak yang berhak menyetujui berdasarkan jenis tindakan, role, permission, serta batas kewenangan yang berlaku.
4. Pengguna menyetujui atau menolak tindakan. Keputusan dan alasannya dicatat jika diperlukan.
5. Sebelum eksekusi, backend memvalidasi ulang identitas, tenant context, permission, status persetujuan, dan kondisi data terkini.
6. Sistem membuat catatan eksekusi dengan identitas unik untuk mendukung idempotensi dan audit.
7. Backend menjalankan tindakan yang telah disetujui.
8. Status, hasil, waktu, dan identitas pelaksana dicatat dalam riwayat aktivitas.
9. Sistem memantau konfirmasi atau penyelesaian tindakan jika proses melibatkan pihak atau layanan eksternal.
10. Jika eksekusi gagal, sistem mencatat kegagalan dan melakukan retry sesuai kebijakan. Tindakan tidak boleh dianggap berhasil sebelum hasilnya terkonfirmasi.

Persetujuan manusia tidak menggantikan validasi backend. Setiap eksekusi tetap harus memenuhi aturan otorisasi dan integritas data.

### 6.4 Supplier Order via WhatsApp

1. AI atau pengguna menghasilkan usulan kebutuhan pengadaan.
2. Pengguna yang berwenang meninjau usulan dan membuat purchase order.
3. Purchase order harus melewati persetujuan internal sesuai role, permission, dan batas kewenangan.
4. Setelah disetujui, backend menyimpan purchase order dan status persetujuannya.
5. Backend mengirim informasi purchase order kepada supplier melalui WhatsApp Business Cloud API.
6. Sistem menyimpan ID pesan, waktu pengiriman, dan status komunikasi.
7. Webhook menerima respons supplier.
8. Server memvalidasi keaslian webhook, mencegah pemrosesan event duplikat, dan mencocokkan respons dengan supplier serta purchase order yang benar.
9. Status purchase order diperbarui berdasarkan respons supplier yang tervalidasi.
10. Pengguna yang berwenang menerima pembaruan status melalui AIBO.

Pesan terkirim tidak otomatis berarti supplier menyetujui pesanan. Persetujuan internal, konfirmasi supplier, pengiriman barang, dan penerimaan barang merupakan tahapan yang berbeda.

Setiap perubahan penting terhadap purchase order harus mengikuti aturan otorisasi, pencatatan riwayat, dan kebutuhan persetujuan ulang yang berlaku.

## 7. Background Jobs and Reliability

AIBO menggunakan background jobs untuk proses yang tidak harus diselesaikan dalam siklus request-response pengguna.

Proses yang memerlukan background jobs meliputi:

- Membuat Morning Brief secara terjadwal.
- Menjalankan pemantauan dan pembaruan progress Missions.
- Memproses webhook dan event integrasi eksternal.
- Menangani retry pengiriman pesan WhatsApp dan notifikasi.
- Mengirim notifikasi terjadwal atau berdasarkan event.
- Menjalankan agregasi data dan pembuatan laporan terjadwal.
- Menjalankan proses operasional lain yang membutuhkan eksekusi asynchronous.

Prinsip keandalan:

- Setiap job penting harus memiliki status yang tersimpan secara persisten.
- Status job minimal membedakan queued, processing, completed, dan failed.
- Retry harus memiliki batas percobaan dan kebijakan backoff yang terkendali.
- Kegagalan permanen harus dapat diidentifikasi dan ditangani tanpa mengulang proses secara tidak terkendali.
- Job harus memiliki identitas unik dan mekanisme idempotensi untuk mencegah eksekusi ganda.
- Job yang memproses data tenant wajib membawa dan memvalidasi tenant context.
- Event webhook harus diverifikasi, dicatat, dan diproses secara aman terhadap pengiriman duplikat.
- Kegagalan job penting harus tercatat dan dapat dipantau oleh pihak yang berwenang.

Teknologi scheduler, queue, dan worker ditentukan pada tahap desain teknis dan pemilihan infrastruktur.

## 8. Security Boundaries

Keamanan AIBO diterapkan secara berlapis pada frontend, application server, database, integrasi eksternal, dan background jobs.

Prinsip keamanan:

**Authentication and Authorization**
- Setiap request yang membutuhkan akses pengguna wajib melewati autentikasi dan otorisasi.
- Backend wajib memvalidasi identitas, tenant context, role, dan permission pada setiap tindakan yang dilindungi.
- Hak akses harus mengikuti prinsip least privilege dan aturan RBAC kontekstual.
- Validasi permission tidak boleh hanya mengandalkan pembatasan tampilan frontend.
- Akses ke tabel yang mengandung kolom biaya sensitif (`purchase_price`, `unit_cost`, `unit_cost_snapshot`) wajib melalui backend Next.js; browser tidak boleh mengaksesnya langsung via Supabase Data API (`MED-02`).

**Tenant Isolation**
- Setiap akses data operasional wajib dibatasi berdasarkan tenant yang telah tervalidasi.
- RLS digunakan sebagai lapisan perlindungan tambahan pada database.
- Isolasi tenant wajib berlaku pada API, query database, file access, laporan, webhook, dan background jobs.
- Pengguna satu tenant tidak boleh membaca atau mengubah data tenant lain.

**Platform Administration**
- Identitas dan sesi System Administrator dipisahkan dari pengguna tenant.
- System Administrator tidak memiliki akses otomatis ke data operasional tenant.
- Akses khusus melalui break-glass harus memiliki alasan, otorisasi, batas waktu, dan audit trail.
- Aktivitas administrasi platform harus tercatat dan dapat ditinjau sesuai kewenangan.

**Secrets and External Integrations**
- Secret Gemini dan WhatsApp hanya disimpan serta digunakan di lingkungan server.
- Secret tidak boleh dikirim ke browser atau dimasukkan ke source code.
- Webhook wajib diverifikasi menggunakan mekanisme resmi penyedia layanan.
- Event eksternal harus divalidasi sebelum memengaruhi data operasional.

**Data Protection and Audit**
- Data yang dikirim ke AI harus dibatasi pada konteks yang diperlukan untuk tugas terkait.
- Perubahan penting seperti transaksi, stok, persetujuan, pengadaan, dan pengelolaan pengguna harus tercatat sesuai kebijakan audit.
- Data sensitif harus dilindungi berdasarkan klasifikasi dan kebutuhan akses.
- Aktivitas yang gagal, ditolak, atau membutuhkan akses khusus harus dapat ditelusuri.

## 9. Deployment View

AIBO menggunakan arsitektur deployment berbasis layanan yang saling terintegrasi.

Komponen deployment utama:

- **Frontend and Application Server:** Next.js dengan server-side runtime untuk antarmuka pengguna, API, dan business logic.
- **Database and Tenant Authentication:** Supabase PostgreSQL dan Supabase Auth untuk data operasional serta autentikasi pengguna tenant. Data subscription (`Basic`, `Pro`, `Enterprise`, *grace period* 7 hari), batch/FEFO inventory, transaksi POS/retur/exchange, dan audit log berada di bawah perlindungan transaksi database dan RLS.
- **Platform Administration:** Antarmuka, backend, dan mekanisme autentikasi terpisah untuk System Administrator.
- **AI Service:** Gemini API sebagai layanan eksternal untuk analisis dan rekomendasi bisnis.
- **Messaging Service:** WhatsApp Business Cloud API untuk komunikasi dan notifikasi melalui WhatsApp.
- **Background Processing:** Scheduler, queue, dan worker untuk menjalankan proses asynchronous.
- **File Storage:** **Supabase Storage** dengan **4 private buckets** (`onboarding-documents`, `return-evidence`, `data-imports`, `report-exports`; **0 public bucket** per `LCK-39`) untuk dokumen bisnis pendaftaran, bukti retur, file impor, dan hasil ekspor.
- **Observability and Recovery:** Logging, monitoring, alerting, backup, serta mekanisme pemulihan layanan.

Pemisahan platform administration dari tenant application merupakan batas identitas, akses, dan tanggung jawab sistem. Hal tersebut tidak secara otomatis mengharuskan penggunaan proyek hosting, database, atau infrastruktur fisik yang berbeda.

Pemilihan vendor hosting, teknologi queue, worker, object storage, dan layanan observability ditentukan pada tahap desain teknis.

Konfigurasi deployment production harus memenuhi kebutuhan keamanan, ketersediaan, skalabilitas, backup, dan pemulihan yang ditetapkan dalam TECH_SPEC.md.

## 10. Open Architecture Decisions

Bagian ini hanya mencakup keputusan teknis implementasi yang masih membutuhkan penetapan sebelum atau selama tahap pengembangan.

Keputusan yang masih terbuka *(catatan: `DBM-02` telah `LOCKED` di `LCK-33`, `DBM-05` di `LCK-35`, `API-03` di `LCK-36`, `AIB-01` di `LCK-37`, `INF-01` di `LCK-38`, dan `INF-02` di `LCK-39`; **0 item `OPEN` wajib sebelum coding tersisa**)*:

1. Teknologi background jobs, queue, scheduler, dan worker (`INF-04`).
2. Strategi realtime update untuk dashboard, notifikasi, dan Missions (`API-06`).
3. Platform hosting dan strategi deployment aplikasi (`INF-03`).
4. Pipeline CI/CD dan strategi pengelolaan environment (`INF-03`).
5. Implementasi logging, monitoring, alerting, retensi data/legal (`return-evidence` & `onboarding-documents`), dan hardening AV/CAPTCHA pra-production (`INF-05`, `DBM-08`, `LCK-39`).
6. Strategi backup, restore, disaster recovery, serta pengujian pemulihan (`INF-06`).
7. Batas allowlist field prompt, retensi prompt, kuota harian/bulanan AI komersial, kuota storage/egress video, dan jadwal *Morning Brief* (`AIB-03`, `AIB-04`, `PBR-12`; spesifikasi model & adapter Gemini sudah `LOCKED` di `LCK-37`/`LCK-38`, metode forecasting & cold start sudah `LOCKED` di `LCK-30`).
8. Implementasi teknis WhatsApp Business Cloud API per tenant, termasuk onboarding akun, penyimpanan token terenkripsi, validasi balasan konfirmasi supplier, webhook, idempotensi, dan retry (`PBR-08`, `INF-05`).
9. Eksekusi pengujian otomatis (unit, integration, authorization, 18 skenario automated RLS test `RLS-T01`–`RLS-T18`, 10 tes keamanan Storage `STG-T01`–`STG-T10`, serta seluruh acceptance gate scaffolding `LCK-38`/`LCK-39` yang masih berstatus `BELUM DIUJI LIVE`) pada tahap implementasi.

Keputusan bisnis dan prinsip arsitektur yang telah dikunci dalam `drafts/DECISION_LOG_DRAFT.md` (`LCK-01`–`LCK-39`) tidak boleh dibuka kembali hanya karena tercantum dalam daftar keputusan teknis.

## 11. Related Documents

- `drafts/DECISION_LOG_DRAFT.md` — catatan keputusan produk dan arsitektur (`LOCKED` & `OPEN`).
- `docs/PRD.md` — kebutuhan produk dan acceptance criteria.
- `docs/TECH_SPEC.md` — teknologi dan spesifikasi implementasi.
- `docs/DATABASE_SCHEMA.md` — rancangan struktur database.
- `docs/API_SPEC.md` — spesifikasi endpoint dan kontrak API.
- `docs/SECURITY.md` — kebijakan dan persyaratan keamanan.
- `docs/UI_UX_GUIDELINE.md` — pedoman antarmuka dan pengalaman pengguna.
- `docs/AI_AGENT_GUIDELINE.md` — pedoman implementasi dan perilaku AI Agent.
- `docs/DEPLOYMENT.md` — panduan deployment dan operasional.
- `README.md` *(belum dibuat)* — pengenalan proyek dan cara menjalankan aplikasi.
