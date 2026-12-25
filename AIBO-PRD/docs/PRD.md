# AIBO --- Product Requirements Document (PRD)

**Nama Produk:** AIBO\
**Kepanjangan:** Artificial Intelligence Bisnis Operasional\
**Versi:** Baseline v1.0\
**Status:** Baseline pra-implementasi (`LCK-01`–`LCK-39` terkunci; seluruh keputusan bisnis & teknis wajib sebelum coding [`DBM-01`–`DBM-06`, `API-03`, `AIB-01`, `INF-01`, `INF-02`] selesai — **0 item `OPEN` wajib sebelum coding tersisa**; 18 item `Boleh Ditunda` tercatat di `drafts/DECISION_LOG_DRAFT.md`).

------------------------------------------------------------------------

## 1. Product Overview

AIBO adalah platform SaaS berbasis AI untuk membantu pemilik dan
pengelola supermarket menjalankan operasional bisnis secara lebih
terstruktur. AIBO membaca dan menganalisis data operasional, mendeteksi
masalah atau peluang, memberikan rekomendasi tindakan, menjalankan
tindakan setelah memperoleh persetujuan pengguna, lalu memantau hasilnya
sampai selesai.

AIBO berperan sebagai asisten operasional. AIBO tidak menggantikan
keputusan pemilik atau pengelola supermarket.

Konsep utama: - **Morning Brief:** ringkasan kondisi bisnis dan hal-hal
yang perlu diperhatikan. - **Dashboard:** pusat pemantauan kondisi
operasional. - **AI Chat:** tempat pengguna berinteraksi dengan AI. -
**Human in the Loop:** tindakan yang berdampak pada operasional
memerlukan persetujuan pengguna. - **Closed Loop Execution:** AI tidak
berhenti pada rekomendasi; sistem memantau proses dan hasil tindakan.

## 2. Problem Statement

Operasional supermarket melibatkan banyak aktivitas dan data, seperti
penjualan, stok barang, penerimaan barang, pemasok, dan laporan. Pemilik
atau pengelola perlu memantau informasi tersebut dan menentukan tindakan
yang tepat.

AIBO ditujukan untuk membantu pengguna: - Memahami kondisi operasional
dari data yang tersedia. - Menemukan masalah seperti stok menipis atau
perubahan performa penjualan. - Mendapatkan rekomendasi tindakan yang
relevan. - Menyetujui dan memantau pelaksanaan tindakan. - Melihat
riwayat tindakan dan hasilnya.

## 3. Product Goals

1.  Menyediakan satu platform untuk memantau aktivitas operasional
    supermarket.
2.  Mengubah data operasional menjadi informasi dan rekomendasi yang
    mudah dipahami.
3.  Membantu pengguna menindaklanjuti rekomendasi melalui alur
    persetujuan.
4.  Memantau status tindakan sampai selesai atau membutuhkan intervensi.
5.  Mendukung banyak supermarket dalam satu layanan SaaS dengan isolasi
    data setiap bisnis.
6.  Mendukung supermarket yang baru beroperasi maupun yang sudah
    memiliki data historis.

## 4. Target Users

### 4.1 Business Owner

Pemilik supermarket yang memantau kondisi bisnis, menerima ringkasan dan
rekomendasi, serta menyetujui tindakan penting.

### 4.2 Manager

Pengelola operasional yang memantau stok, penjualan, penerimaan barang,
dan pelaksanaan misi.

### 4.3 Cashier

Petugas yang melakukan transaksi penjualan melalui modul Kasir sesuai
hak aksesnya.

### 4.4 System Administrator

Pengelola teknis platform yang menangani konfigurasi dan dukungan
sistem. Hak akses administrator platform harus dibedakan dari pengguna
internal supermarket.

## 5. Product Structure

Struktur navigasi utama: 1. Dashboard 2. Inventory 3. Kasir 4. Sales 5.
Missions 6. Reports 7. Settings

Morning Brief dan AI Recommendations ditampilkan sebagai bagian dari
pengalaman Dashboard, bukan menu utama tersendiri. AI Chat tersedia
sebagai akses interaksi AI, bukan menu utama pada sidebar. Pengelolaan
supplier menjadi bagian dari pengaturan/fitur terkait, bukan menu utama
tersendiri.

## 6. Functional Requirements

### 6.1 Authentication and Access

- Pengguna tenant terdiri dari Owner, Manager, dan Cashier.
- Autentikasi pengguna tenant menggunakan Supabase Auth.
- Setiap akun pengguna hanya dapat menjadi anggota satu tenant.
- Setiap tenant merepresentasikan satu lokasi supermarket.
- System Administrator menggunakan identitas dan sesi autentikasi terpisah dari pengguna tenant.
- System Administrator bukan anggota tenant dan tidak memiliki akses otomatis terhadap data operasional tenant.
- Hak akses ditentukan berdasarkan role, permission, dan konteks tindakan.
- Backend wajib memvalidasi autentikasi, tenant context, dan permission pada setiap request yang membutuhkan perlindungan akses.
- PostgreSQL Row Level Security (RLS) digunakan sebagai lapisan perlindungan tambahan.
- Data antar-tenant tidak boleh dapat diakses atau diubah oleh pengguna tenant lain.
- Akses khusus System Administrator terhadap data tenant hanya diperbolehkan melalui mekanisme break-glass yang memiliki otorisasi, alasan, batas waktu, dan audit trail.

- Calon Owner mendaftar melalui formulir publik; AIBO melakukan pemeriksaan dokumen bisnis (mendukung alur revisi dan pengajuan ulang dokumen); calon Owner dapat memeriksa status pendaftaran melalui endpoint status pendaftaran yang dilindungi token akses khusus terikat pada aplikasinya (tanpa akses ke dokumen bisnis maupun data operasional tenant per `LOW-03`); setelah disetujui, calon Owner menyelesaikan pembayaran dan tenant diaktifkan setelah pembayaran berhasil diverifikasi oleh backend (`LCK-27`).
- Owner wajib melakukan verifikasi email. Token undangan staf berlaku selama **72 jam** (`LCK-27`).
- **Pengelolaan akun Cashier (`LCK-26`):** Manager boleh mengundang akun Cashier, mengubah data akun Cashier sesuai kewenangannya, serta menonaktifkan dan mengaktifkan kembali akun Cashier. Manager tidak boleh mengelola akun Owner atau Manager lain dan tidak boleh menaikkan hak aksesnya sendiri. Seluruh perubahan role dan status akun wajib tercatat dalam `audit_logs`.
- Paket langganan (subscription) terdiri dari **Basic**, **Pro**, dan **Enterprise** dengan *grace period* pembayaran selama **7 hari**. Upgrade dan downgrade mengikuti kebijakan subscription yang ditetapkan. Data tenant tidak langsung dihapus ketika subscription berakhir.
- MFA wajib untuk Owner dan System Administrator (opsional untuk Manager dan Cashier). Password minimum 12 karakter.

Detail implementasi autentikasi dan authorization mengikuti TECH_SPEC.md dan SECURITY.md.

### 6.2 Setup Configuration and Onboarding

Pada proses awal setelah tenant diaktifkan, pengguna mengisi informasi bisnis: - Nama
supermarket. - Jenis bisnis. - Lama bisnis beroperasi. - Jumlah
karyawan.

Pengguna dapat memilih salah satu jalur: - **Existing Business:**
mengimpor data melalui XLSX atau CSV menggunakan **3 template resmi** yang dapat diunduh (Produk + Stok Awal, Supplier, dan Riwayat Penjualan). Sistem wajib menjalankan **validasi sebelum import** dan menampilkan **dry-run preview** sebelum pemrosesan akhir, menggunakan pendekatan **partial success** (baris valid tetap diproses, sedangkan baris gagal dilaporkan lengkap dengan alasannya agar dapat diperiksa pengguna) (`LCK-29`). - **New Business:** memulai penggunaan
dari kondisi awal tanpa data historis yang harus diimpor.

Sistem melakukan proses AI Learning/Business Profiling berdasarkan data
yang tersedia. Default analisis penjualan menggunakan rolling 30 hari terakhir (data lebih lama tetap disimpan sebagai histori) dengan aturan *cold start* deterministik (`LCK-30`):
- **Data < 7 hari:** hanya menampilkan fakta operasional tanpa memberikan prediksi.
- **Data 7–29 hari:** prediksi dapat ditampilkan dengan label **kepercayaan rendah** (*low confidence*).
- **Data ≥ 30 hari:** forecasting menggunakan analisis lebih lengkap.

Sistem harus menjelaskan bahwa kualitas rekomendasi dan prediksi
bergantung pada kelengkapan serta kualitas data.

### 6.3 Dashboard

Dashboard menjadi pusat pemantauan kondisi supermarket dan
menampilkan: - **Today's Brief / Morning Brief:** ringkasan kondisi dan
hal penting yang perlu diperhatikan. - **KPI:** indikator utama
operasional yang dihitung dari data sistem. - **AI Recommendations:**
rekomendasi yang dihasilkan berdasarkan data dan aturan yang relevan. -
**Active Missions:** tindakan yang sedang berjalan atau menunggu
proses. - **Sales Trend:** tren penjualan berdasarkan periode yang
dipilih. - **Stock Alerts:** peringatan stok yang perlu diperhatikan.

Angka KPI, tren, dan metrik harus dihitung oleh backend dari data
transaksi dan inventori. Model AI tidak boleh menjadi sumber perhitungan
angka utama.

### 6.4 Inventory

Modul Inventory digunakan untuk mengelola dan memantau data persediaan
barang. Kebutuhan meliputi: - Melihat daftar barang dan informasi
stok. - Melihat detail barang (harga pembelian supplier tidak boleh ditampilkan kepada Cashier, ditegakkan di backend per `LCK-26`). - Menambah dan memperbarui data barang, termasuk atribut `allow_decimal_quantity` (default `false`; dapat diatur `true` untuk barang timbangan/curah dengan validasi kuantitas dan konsistensi satuan di backend per `LCK-25`). -
Memantau perubahan stok melalui catatan pergerakan stok (`inventory_movements`). -
**Stok tidak boleh menjadi negatif** (ditegakkan keras melalui batas database `CHECK (quantity >= 0)` tanpa konfigurasi tenant untuk mengizinkan stok negatif per `LCK-28`). - Produk mendukung pencatatan **batch** dan **tanggal kedaluwarsa** (*expiry date*). - Pengelolaan pengeluaran dan pemantauan barang kedaluwarsa menggunakan prinsip **FEFO** (*First Expired, First Out*). - Penyesuaian stok (*stock adjustment*) hanya boleh dilakukan oleh Owner atau Manager melalui prosedur resmi yang tercatat di `inventory_movements` dan `audit_logs`. -
Menampilkan peringatan stok minimum dan peringatan barang mendekati/melewati tanggal kedaluwarsa sesuai aturan yang ditetapkan. - Menghubungkan perubahan stok dengan transaksi penjualan, penerimaan barang, penyesuaian, dan retur.

- **Perlindungan Data Historis & Deaktivasi (`LCK-34` / `DBM-04`):** Entitas master yang terhubung ke histori operasional (`profiles`, `products`, `categories`, `suppliers`) tidak dihapus permanen melainkan dinonaktifkan (`is_active = false`), sehingga riwayat penjualan, penerimaan barang, PO, pergerakan stok, dan laporan historis tetap utuh dan dapat ditelusuri. Penonaktifan ditolak bila masih terdapat transaksi/PO aktif yang terikat atau menyisakan tenant tanpa `Owner` aktif.

Detail metode penilaian HPP (COGS) tetap mengacu pada `DBM-07` di `DECISION_LOG_DRAFT.md`.

### 6.5 Kasir

#### 6.5.1 Sales Transaction

Kasir dapat mencatat transaksi penjualan melalui alur status yang terkontrol (`MED-04`): transaksi dibuat berstatus **`open`** (`POST /sales`, item & diskon dapat diubah selama terbuka tanpa mengurangi stok), berlanjut ke **`pending_payment`** saat pembayaran dimulai dan divalidasi backend, dan hanya berubah menjadi **`completed`** (lunas) setelah pembayaran tervalidasi — **pengurangan stok dilakukan secara atomik pada saat transaksi berhasil diselesaikan (`completed`)** dan tidak boleh menghasilkan stok negatif (`LCK-28`). Transaksi yang belum selesai tidak dianggap lunas dan tidak boleh mengurangi stok.

Aturan transaksi penjualan:
- Pembayaran satu transaksi hanya menggunakan **satu metode pembayaran**. *Split payment* tidak didukung (`LCK-17`).
- **Metode pembayaran POS (`LCK-22`):** mencakup `cash`, `debit`, `credit_card`, `transfer`, dan `qris_manual` (**QRIS manual** tanpa integrasi payment gateway diperbolehkan dan dicatat Cashier sebagai pembayaran **non-tunai**). Sistem wajib membedakan pencatatan QRIS manual dari pembayaran yang diverifikasi otomatis melalui payment gateway dan tidak boleh mengklaim verifikasi otomatis tanpa integrasi atau konfirmasi yang valid.
- Mendukung **diskon per item dan per transaksi** (`LCK-22`).
- **Pajak POS (`LCK-22`):** nonaktif secara default (`0%`). Owner dapat mengaktifkan dan mengatur tarif pajak pada **tingkat tenant** (bukan per produk) serta memilih mode **`inclusive`** atau **`exclusive`**. Seluruh perhitungan pajak dilakukan oleh backend.
- Validasi kuantitas mengikuti atribut `allow_decimal_quantity` per produk di backend (`LCK-25`).
- Cashier dapat membatalkan transaksi yang belum dibayar atau belum selesai (`open` / `pending_payment`) tanpa persetujuan Manager.
- Pembatalan (*void*) transaksi yang sudah berhasil dibayar atau selesai (`completed`) **hanya** memerlukan persetujuan **Manager** (tidak ada kewenangan fallback Owner untuk void transaksi terbayar per `LCK-23`).
- Pengurangan stok mengikuti prinsip FEFO untuk produk yang melacak batch dan tanggal kedaluwarsa.

#### 6.5.2 Goods Receiving

Penerimaan barang dari pemasok (termasuk pencatatan batch dan tanggal kedaluwarsa bila berlaku) **hanya dilakukan oleh Owner atau Manager** (`LCK-26`). Barang fisik **boleh diterima ketika PO berstatus `sent` tanpa harus menunggu konfirmasi WhatsApp supplier** (`LCK-31`). Cashier tidak memiliki kewenangan menerima barang dari supplier dan tidak boleh mengakses harga pembelian supplier.

#### 6.5.3 Goods Arrival Confirmation

Owner atau Manager dapat mengonfirmasi barang yang benar-benar tiba. Sistem perlu
membedakan barang yang dipesan, dikonfirmasi pemasok, dan diterima.

#### 6.5.4 Transaction History

Pengguna dapat melihat riwayat transaksi sesuai hak akses yang ditegakkan di backend. **Cashier hanya dapat melihat riwayat transaksi miliknya sendiri (berdasarkan `sales.cashier_id = auth.uid()`)** (`LCK-26`, `LCK-32`, `HIGH-01`); pengelolaan *cashier shift* tidak termasuk scope MVP.

#### 6.5.5 Return Product and Exchange

Sistem mendukung **retur dan penukaran barang (*exchange*)** sebagai bagian dari scope MVP (`LCK-18`, `LCK-23`).

Aturan retur, penukaran, dan refund (`LCK-18`, `LCK-23`, `LCK-31`):
- **Alur status resmi:** `submitted → approved → inspected → completed` (serta `rejected` dan `cancelled` sebelum selesai).
- Batas waktu pengajuan retur adalah **7 hari kalender** sejak transaksi dan dapat dikonfigurasi oleh Owner.
- **Kemasan sudah dibuka:** Barang retur dengan kemasan yang sudah dibuka wajib melampirkan **bukti foto/video** (disimpan di private Supabase Storage), **struk/bukti pembelian**, dan **alasan**.
- Cashier bertugas mengajukan retur; Manager menyetujui atau menolak pengajuan retur; Owner dapat memantau seluruh proses retur.
- **Approver cadangan (fallback):** Owner dapat menjadi approver cadangan khusus untuk pengembalian barang apabila Manager tidak tersedia, termasuk **menentukan metode refund alternatif** untuk transaksi non-tunai, dan penggunaannya **wajib disertai alasan serta tercatat dalam `audit_logs`** (`LCK-23`, `LCK-31`).
- **Penukaran barang (*exchange*):** wajib terhubung dengan transaksi penjualan baru, dan backend menghitung **selisih harga** yang harus dibayar pelanggan atau dikembalikan kepada pelanggan (`LCK-23`).
- **Inspeksi & `write_off` (`LCK-23`, `MED-01`):** Barang retur wajib melalui pemeriksaan kondisi sebelum dikembalikan ke stok layak jual (*restock*). Barang retur yang dinyatakan tidak layak dijual kembali dicatat pada hasil pemeriksaan retur sebagai **`disposition = 'write_off'`** dan **tidak masuk stok tersedia** serta **tidak mengurangi stok aktif untuk kedua kalinya** (karena stok sudah berkurang saat penjualan awal). Pencatatan `inventory_movements` tipe `write_off` hanya digunakan untuk mengeluarkan barang rusak/kedaluwarsa yang masih berada dalam stok aktif.
- Refund transaksi tunai dilakukan menggunakan uang tunai.
- Refund transaksi non-tunai menggunakan metode pembayaran asal jika memungkinkan; penggunaan metode alternatif membutuhkan keputusan Manager (atau Owner ketika bertindak sebagai approver pengganti Manager, dengan alasan & audit log wajib).

#### 6.5.6 Receipt

Sistem menyediakan bukti/struk transaksi.

### 6.6 Sales

Modul Sales menyajikan informasi dan analisis penjualan, termasuk tren
berdasarkan rentang waktu. Semua metrik harus berasal dari perhitungan
backend yang dapat ditelusuri ke data transaksi.

Detail metrik, filter, dan visualisasi ditetapkan pada tahap desain UI
dan data.

### 6.7 Missions

Missions merupakan modul untuk mengelola tindakan yang direkomendasikan
atau dijalankan AIBO.

#### 6.7.1 Mission Board

Pada antarmuka pengguna, misi dikelompokkan ke dalam **3 kolom utama** (`LCK-24`):
- **Running:** `in_progress`
- **Waiting:** `waiting_approval`, `pending`, `waiting_external`
- **Completed:** `completed`

Status `failed` dan `cancelled` ditampilkan melalui **arsip atau filter terpisah**, bukan sebagai kolom utama. Seluruh 7 status backend `missions` tetap tersimpan dan dapat dilacak.

**Aturan Action Ditolak / Kedaluwarsa (`LCK-31`):** Penolakan (`rejected`) atau kedaluwarsanya (`expired`) sebuah AI/mission action **tidak otomatis mengakhiri Mission**. Mission tetap berada di **Waiting** jika action pengganti masih memungkinkan sehingga Owner/Manager dapat membuat action pengganti. Jika tidak memungkinkan, Owner/Manager harus menyelesaikan/membatalkan Mission secara eksplisit dengan alasan dan pencatatan `audit_logs`.

#### 6.7.2 Mission Timeline

Riwayat proses misi dapat menampilkan tahapan seperti: 1. Mission
Created 2. Owner Approved 3. Supplier Notified 4. Supplier Confirmed 5.
Completed

Tahapan yang relevan dapat berbeda menurut jenis misi.

#### 6.7.3 AI Monitoring

AIBO memantau perkembangan misi dan mengidentifikasi apakah tindakan
berhasil, tertunda, atau memerlukan intervensi pengguna.

#### 6.7.4 Action History

Pengguna dapat melihat riwayat tindakan, perubahan status, persetujuan,
dan hasil proses.

### 6.8 Supplier Management and Purchase Order

Sistem mendukung pengelolaan informasi pemasok dan pengadaan barang (*Purchase Order*) yang terikat pada tenant yang memilikinya.

Aturan Purchase Order (PO) (`LCK-20`, `LCK-31`):
- AI hanya memberikan **rekomendasi** Purchase Order berdasarkan analisis data (rekomendasi memiliki masa kedaluwarsa default **7 hari** bila tidak ditinjau, dan status `cancelled` bila dibatalkan setelah disetujui sebelum dikonversi menjadi Mission).
- Pembuatan PO dilakukan oleh manusia.
- PO membutuhkan persetujuan internal sebelum dapat dikirim ke pemasok.
- Owner memiliki kewenangan penuh atas persetujuan PO.
- Manager memiliki kewenangan persetujuan PO sesuai batas yang didelegasikan oleh Owner.
- Perubahan terhadap PO yang sudah disetujui wajib melalui proses **persetujuan ulang**.
- **Pembatalan PO:** Manager hanya boleh membatalkan PO berstatus `draft`, `pending_approval`, dan `rejected`. Pembatalan PO berstatus `approved` atau `sent` memerlukan persetujuan **Owner**. Owner dapat membatalkan PO berstatus `confirmed` selama belum ada barang diterima, dengan alasan wajib dicatat.
- **Penerimaan & Short-Close:** Barang boleh diterima saat PO berstatus `sent` tanpa harus menunggu konfirmasi WhatsApp supplier. Penutupan PO yang diterima sebagian (`partially_received`) dilakukan melalui mekanisme **short-close oleh Owner** dengan alasan wajib dan `audit_logs` (tanpa status baru).
- Pengiriman pesan ke pemasok tidak berarti pesanan sudah dikonfirmasi pemasok.

Detail atribut pemasok tambahan, pemilihan pemasok utama, dan pengelolaan beberapa kontak masih perlu ditetapkan (`PBR-07`).

### 6.9 WhatsApp Integration

AIBO menggunakan WhatsApp Business Cloud API dari Meta untuk komunikasi dengan pemasok.

Setiap tenant menggunakan akun WhatsApp Business miliknya sendiri. Integrasi dan konfigurasi WhatsApp harus terisolasi berdasarkan tenant. **Pengaturan aktivasi fitur WhatsApp (`is_enabled`) dipisahkan dari status koneksi teknis** (`disconnected`, `pending_verification`, `connected`, `token_expired`, `auth_failed`, `error`) (`LCK-31`). Secret WhatsApp tidak boleh muncul pada API response maupun `audit_logs`.

Kebutuhan:
- Sistem menyiapkan pesan berdasarkan misi atau tindakan yang telah disetujui oleh pengguna berwenang.
- Pesan dikirim melalui WhatsApp Business Cloud API menggunakan konfigurasi akun tenant terkait.
- Sistem mencatat status pengiriman, identitas pesan, dan respons yang diterima jika tersedia.
- Webhook pesan masuk harus diverifikasi sebelum diproses.
- Event webhook harus ditangani secara idempotent agar event duplikat tidak menyebabkan pemrosesan berulang.
- Respons pemasok hanya dapat memperbarui status misi atau pesanan setelah melewati validasi sistem.
- Kegagalan pengiriman, respons tidak valid, atau tidak adanya respons harus ditangani tanpa menganggap pesanan berhasil.

Pengiriman pesan tidak boleh dianggap sebagai konfirmasi pesanan. Mekanisme validasi konfirmasi pemasok masih menjadi keputusan terbuka dan harus mengikuti keputusan pengguna berwenang.

### 6.10 Reports

Modul Reports menyediakan laporan operasional berdasarkan data yang
tercatat di sistem. Pengguna dapat melihat laporan sesuai rentang waktu
dan hak akses.

Daftar laporan, format ekspor, serta filter final masih perlu
ditetapkan.

### 6.11 Settings

Settings menyediakan pengaturan bisnis dan aplikasi yang diperlukan,
termasuk konfigurasi profil bisnis, konfigurasi pajak POS tingkat tenant (aktif/nonaktif default `0%`, tarif, mode `inclusive`/`exclusive` per `LCK-22`), batas hari pengajuan retur (default 7 hari), batas delegasi persetujuan PO untuk Manager, pengelolaan pengguna tenant (undangan berlaku 72 jam), pengelolaan data pemasok, integrasi WhatsApp tenant, serta informasi paket langganan (`Basic`, `Pro`, `Enterprise`) dan status *grace period*. Tidak tersedia pengaturan untuk mengizinkan stok negatif (`LCK-28`).

Pengaturan yang berdampak pada integrasi, keuangan, atau tindakan operasional harus dibatasi berdasarkan hak akses.

### 6.12 AI Chat

Pengguna dapat bertanya kepada AI mengenai kondisi dan data operasional
yang tersedia. Jawaban harus menggunakan konteks tenant yang sedang
aktif dan tidak boleh membocorkan data tenant lain.

AI Chat menggunakan Google Gemini API sebagai penyedia model AI.

## 7. AI Requirements

1.  **AI Provider:** Google Gemini API (server-side adapter dengan kelas Gemini Flash stabil + 1 fallback stabil, allowlist 5 `recommendation_type` & 5 `suggestedActionDraft`, validasi Zod `.strict()`, kontrol biaya/timeout/retry, dan larangan automatic Function Calling/Tool Execution ke DB/POS/PO/WhatsApp pada MVP per `LCK-03` & `LCK-37`).
2.  Backend mengambil dan menghitung data operasional yang diperlukan
    sebelum konteks diberikan kepada model.
3.  AI digunakan untuk membantu interpretasi data, menyusun ringkasan,
    mendeteksi pola, dan menghasilkan rekomendasi.
4.  Model tidak boleh mengarang angka penjualan, stok, atau metrik
    keuangan.
5.  Rekomendasi yang mengubah kondisi operasional harus melalui
    persetujuan pengguna.
6.  Setelah disetujui, sistem menjalankan tindakan melalui
    layanan/backend yang sesuai.
7.  Sistem mencatat status, hasil, dan riwayat tindakan.
8.  AI Monitoring memantau progres dan memberi tahu pengguna jika proses
    tertunda, gagal, atau membutuhkan keputusan.
9.  AI harus membedakan fakta dari data, estimasi, dan rekomendasi.
10. **Forecasting deterministik & cold start (`LCK-30`):** Backend menghitung rata-rata penjualan 7 hari, rata-rata penjualan 30 hari, dan *days of supply* secara deterministik. Data `< 7` hari hanya menampilkan fakta (tanpa prediksi); data `7–29` hari dapat menampilkan prediksi dengan label kepercayaan rendah; data `≥ 30` hari menggunakan analisis forecasting lebih lengkap. AI tidak boleh menghasilkan prediksi tanpa dukungan data yang memadai.

## 8. Multi-Tenant Architecture Requirements

AIBO merupakan SaaS multi-tenant untuk supermarket. Setiap tenant merepresentasikan tepat satu lokasi supermarket.

Persyaratan:

- Setiap supermarket direpresentasikan sebagai satu tenant.
- Satu tenant hanya mewakili satu lokasi supermarket.
- Pengelolaan banyak cabang dalam satu tenant tidak termasuk ruang lingkup AIBO.
- Setiap data bisnis harus memiliki relasi tenant yang jelas.
- Satu akun pengguna hanya dapat menjadi anggota satu tenant.
- Semua query dan operasi backend harus dibatasi berdasarkan tenant context yang telah divalidasi.
- Pengguna dari satu tenant tidak boleh membaca atau mengubah data tenant lain.
- Integrasi pemasok dan konfigurasi WhatsApp harus terisolasi sesuai tenant.
- Proses AI hanya boleh menerima konteks data dari tenant yang meminta layanan.
- Log, file impor, laporan, dan riwayat misi harus mengikuti batas isolasi tenant.
- PostgreSQL RLS wajib diterapkan pada tabel yang menyimpan data tenant.
- Pengujian keamanan harus mencakup upaya akses lintas tenant.

## 9. Non-Functional Requirements

### 9.1 Security

-   Terapkan autentikasi dan otorisasi pada endpoint backend.
-   Terapkan MFA wajib untuk Owner dan System Administrator (opsional untuk Manager dan Cashier) serta panjang password minimum 12 karakter.
-   Validasi input dan file unggahan pada **4 private buckets Supabase Storage** (`onboarding-documents`, `return-evidence`, `data-imports`, `report-exports`; **0 public bucket**): dokumen bisnis onboarding `PDF`/`JPEG`/`PNG` maks `10 MB/file` & maks `5 file` per aplikasi; file impor CSV/XLSX maks `10 MB` & `10.000 baris`; foto bukti retur maks `10 MB/file`, video maks `25 MB/file`, maks `3 file` per retur; serta kontrol request API (Server-Managed Auth `HttpOnly`, distributed rate limiting Upstash Redis, CSRF, CORS same-origin, & security headers per `LCK-36`, `LCK-39`).
-   Lindungi kredensial API dan token integrasi.
-   Terapkan isolasi data tenant pada seluruh jalur akses.
-   Catat aktivitas penting seperti persetujuan, perubahan data, dan akses break-glass.

### 9.2 Performance

-   Dashboard dan halaman operasional harus memuat data secara wajar
    untuk ukuran data yang ditargetkan.
-   Proses impor dan pekerjaan AI yang memerlukan waktu lama sebaiknya
    berjalan sebagai proses latar belakang.
-   Batas performa dan target beban masih TBD.

### 9.3 Reliability

-   Perubahan stok dan transaksi harus konsisten.
-   Proses pengiriman pesan dan pembaruan misi harus menangani
    kegagalan.
-   Tindakan yang sama tidak boleh dieksekusi berulang akibat retry atau
    webhook duplikat.
-   Status proses harus dapat ditelusuri.

### 9.4 Responsive

Antarmuka harus dapat digunakan pada desktop dan perangkat mobile.

## 10. Acceptance Criteria

AIBO dapat dinyatakan memenuhi dasar kebutuhan produk apabila: 1.
Supermarket dapat membuat akun dan menyelesaikan onboarding. 2.
Supermarket baru dapat memulai tanpa impor data historis. 3. Supermarket
yang sudah berjalan dapat mengimpor data melalui format yang didukung.
4. Pengguna dapat mengakses Dashboard, Inventory, Kasir, Sales,
Missions, Reports, dan Settings sesuai hak akses. 5. Transaksi penjualan
dan penerimaan barang memperbarui data terkait secara konsisten. 6.
Dashboard menampilkan metrik yang dihitung dari data sistem. 7. AI dapat
memberikan ringkasan dan rekomendasi berdasarkan data tenant aktif. 8.
Tindakan operasional memerlukan persetujuan sebelum dieksekusi. 9.
Status misi dan riwayat tindakannya dapat dipantau. 10. Integrasi
WhatsApp mencatat status pengiriman dan respons yang tersedia tanpa
menganggap pesan terkirim sebagai konfirmasi pemasok. 11. Pengujian
membuktikan bahwa tenant tidak dapat mengakses data tenant lain.

## 11. Scope

### In Scope

-   SaaS multi-tenant untuk supermarket (1 tenant = 1 lokasi supermarket).
-   Subscription paket Basic, Pro, dan Enterprise dengan *grace period* 7 hari dan kebijakan retensi data pasca-berakhirnya langganan.
-   Onboarding bisnis baru dan bisnis yang sudah berjalan.
-   Impor data XLSX/CSV.
-   Dashboard dan Morning Brief.
-   Inventory dengan batch, tanggal kedaluwarsa, FEFO, larangan mutlak stok negatif (`CHECK (quantity >= 0)`), atribut `allow_decimal_quantity`, dan riwayat pergerakan stok.
-   Kasir (POS) dengan 1 metode pembayaran per transaksi (`cash`, `debit`, `credit_card`, `transfer`, `qris_manual` non-tunai dengan penanda verifikasi manual vs gateway), pajak tingkat tenant (default 0%, `inclusive`/`exclusive`), diskon per item & transaksi, cancel/void (void terbayar eksklusif Manager), retur (dengan fallback Owner teraudit), dan *exchange* (terhubung transaksi baru + selisih harga + `write_off`).
-   Sales analytics.
-   Procurement / Purchase Order dengan approval berjenjang dan re-approval saat perubahan.
-   Missions dan AI Monitoring.
-   Reports.
-   Settings.
-   AI Chat dengan Gemini API.
-   Rekomendasi AI dengan persetujuan pengguna.
-   Integrasi WhatsApp Business Cloud API per tenant untuk komunikasi pemasok.

### Out of Scope

Hal-hal berikut tidak termasuk dalam ruang lingkup implementasi awal:

- Pengelolaan banyak cabang dalam satu tenant. Setiap tenant hanya merepresentasikan satu lokasi supermarket.
- Pengelolaan *cashier shift* (buka/tutup shift kasir) — scoping riwayat transaksi Cashier pada MVP menggunakan `sales.cashier_id` (`HIGH-01`).
- Pembayaran gabungan (*split payment*) pada satu transaksi POS.
- Integrasi payment gateway otomatis untuk QRIS dan metode pembayaran POS lainnya (pencatatan QRIS manual non-gateway termasuk scope MVP per `LCK-22`).
- Integrasi akuntansi atau sistem eksternal lain yang belum ditetapkan.
- Metode forecasting lanjutan di luar kemampuan analisis AI yang ditetapkan untuk MVP.
- Otomatisasi lanjutan komunikasi dan konfirmasi pemasok di luar alur yang telah disetujui pengguna.

## 12. Open Decisions (TBD)

Keputusan berikut masih membutuhkan penetapan lebih lanjut (rincian lengkap berada pada `drafts/DECISION_LOG_DRAFT.md`; seluruh keputusan Batch 1 & tambahannya telah dikunci penuh pada `LCK-22`–`LCK-30`):

1. Daftar KPI final, rumus metrik, dan format ekspor laporan (`PBR-06`).
2. Detail atribut pemasok tambahan dan multi-kontak (`PBR-07`).
3. Mekanisme validasi konfirmasi supplier melalui WhatsApp (`PBR-08`).
4. Format struk/printer kasir, identitas visual/perangkat target, dan kanal notifikasi tambahan (`PBR-09`, `PBR-10`, `PBR-11`).
5. Metode penilaian HPP (COGS) untuk laporan laba kotor (`DBM-07`).
6. Detail infrastruktur production (hosting, queue/worker, monitoring, backup — `INF-03`–`INF-06`; object storage Supabase Storage sudah `LOCKED` di `LCK-39`).
7. Harga paket Basic/Pro/Enterprise, kuota per paket (termasuk **kuota storage & evaluasi biaya egress video retur** per `LCK-39`), vendor payment gateway billing, aturan prorasi upgrade/downgrade, dan durasi retensi data pasca-berakhirnya langganan serta **retensi legal bukti retur & dokumen onboarding** (`PBR-12`, `DBM-08`).
8. Integrasi payment gateway QRIS otomatis untuk POS pada versi berikutnya (`PBR-12`).

Keputusan teknis implementasi yang tidak termasuk keputusan produk dikelola melalui TECH_SPEC.md dan dokumen teknis terkait.

Keputusan produk dan arsitektur yang telah dikunci (`LCK-01`–`LCK-39`) harus mengikuti `drafts/DECISION_LOG_DRAFT.md` dan tidak boleh dianggap sebagai TBD kembali.

## 13. Product Principles

-   **Owner remains in control:** pemilik/pengelola tetap memegang
    keputusan akhir untuk tindakan penting.
-   **Data before AI:** angka dan metrik berasal dari backend, bukan
    tebakan model.
-   **Human in the Loop:** tindakan yang berdampak pada operasional
    harus disetujui.
-   **Closed Loop Execution:** tindakan dipantau sampai selesai atau
    membutuhkan intervensi.
-   **Tenant isolation:** data setiap supermarket harus terpisah dan
    terlindungi.
-   **Transparent AI:** sistem membedakan data faktual, estimasi, dan
    rekomendasi.
