# AIBO UI/UX Guideline

**Document status:** Baseline v1.0 *(Pra-Implementasi; syarat OPEN wajib sebelum coding tercatat di `drafts/DECISION_LOG_DRAFT.md`)*  
**Product:** AIBO — Artificial Intelligence Bisnis Operasional  
**Document purpose:** Menjadi pedoman desain dan interaksi antarmuka AIBO agar konsisten, mudah digunakan, responsif, dan mendukung alur kerja operasional supermarket.

---

## 1. Tujuan dan Prinsip Desain

Antarmuka AIBO harus membantu pemilik dan staf supermarket memahami kondisi operasional serta menyelesaikan pekerjaan tanpa menambah kerumitan.

Prinsip utama:

1. **Clarity first** — informasi penting harus mudah ditemukan dan dipahami.
2. **Action-oriented** — setiap insight atau peringatan yang membutuhkan tindakan harus memiliki langkah lanjutan yang jelas.
3. **Consistent** — komponen, istilah, warna status, dan pola interaksi harus konsisten di seluruh modul.
4. **Data-informed** — tampilkan data yang relevan untuk keputusan, bukan memenuhi layar dengan angka.
5. **Human approval** — tindakan AI yang berdampak pada operasional tidak boleh berjalan tanpa persetujuan pengguna yang berwenang.
6. **Responsive** — alur utama tetap dapat digunakan pada desktop, tablet, dan perangkat mobile.
7. **Accessible** — teks terbaca, kontras memadai, dan status tidak disampaikan melalui warna saja.

## 2. Pengguna dan Kebutuhan

### 2.1 Business Owner

Membutuhkan gambaran kondisi supermarket, ringkasan performa, rekomendasi prioritas, serta kontrol terhadap tindakan penting.

### 2.2 Manager

Membutuhkan pemantauan stok, penjualan, misi operasional, supplier, dan tindak lanjut rekomendasi.

### 2.3 Cashier

Membutuhkan antarmuka kasir yang cepat, jelas, minim langkah, dan mengurangi kesalahan transaksi.

### 2.4 System Administrator

Pengelola platform AIBO yang menggunakan **antarmuka administrasi dan autentikasi terpisah** dari aplikasi tenant (`LCK-14`). System Administrator bukan role pengguna tenant, menangani aplikasi pendaftaran tenant, status subscription (`Basic`/`Pro`/`Enterprise`), konfigurasi platform, dan dukungan teknis, serta **tidak memiliki akses otomatis** ke data operasional supermarket. Akses khusus hanya dilakukan melalui alur *break-glass* yang menuntut alasan, otorisasi, batas waktu, dan audit trail.

Tampilkan menu dan aksi berdasarkan role serta permission. Menyembunyikan tombol di frontend bukan pengganti pemeriksaan otorisasi di backend.

## 3. Struktur Navigasi

Gunakan navigasi utama yang konsisten untuk aplikasi tenant:

- Dashboard
- Inventory
- Kasir
- Sales
- Missions
- Reports
- Settings

AI Chat dapat diakses sebagai fitur bantuan kontekstual atau entry point yang mudah ditemukan, tetapi tidak perlu menjadi menu utama tersendiri jika membuat navigasi terlalu padat. Pengelolaan supplier dapat ditempatkan di dalam Settings atau area operasional yang paling sesuai dengan hasil validasi alur produk.

AIBO dirancang untuk **satu tenant = satu lokasi supermarket** (`LCK-12`) dan **satu akun = satu tenant** (`LCK-13`). Jangan menambahkan pemilih cabang (*branch selector*), dashboard multi-cabang, navigasi cabang, maupun *tenant switcher*.

### 3.1 Navigasi Desktop

- Gunakan sidebar untuk menu utama.
- Berikan penanda aktif yang jelas pada halaman yang sedang dibuka.
- Sediakan area konten utama dengan hierarki judul, deskripsi singkat, dan aksi utama.
- Pertahankan akses ke profil pengguna dan notifikasi pada area header.

### 3.2 Navigasi Mobile

- Gunakan pola navigasi yang sesuai untuk layar kecil, misalnya drawer atau bottom navigation untuk menu yang paling sering dipakai.
- Jangan memaksakan seluruh menu desktop ke dalam satu baris.
- Pastikan aksi penting tetap mudah dijangkau dan tidak tertutup keyboard atau elemen perangkat.

## 4. Layout dan Hierarki Informasi

Urutan umum halaman:

1. Breadcrumb (jika diperlukan).
2. Judul halaman.
3. Deskripsi atau konteks singkat.
4. Aksi utama.
5. Ringkasan informasi atau KPI.
6. Konten utama berupa tabel, daftar, grafik, atau formulir.
7. Pagination, filter, dan informasi tambahan.

Gunakan ruang kosong secara konsisten. Hindari menampilkan terlalu banyak kartu KPI dalam satu baris, tabel yang terlalu padat, atau beberapa panel yang semuanya bersaing menjadi fokus utama.

Setiap halaman harus memiliki satu fokus utama dan satu aksi primer yang paling menonjol.

## 5. Design System

### 5.1 Warna

Tetapkan token warna terpusat sebelum implementasi. Palet final perlu disepakati melalui desain visual dan pengujian kontras.

Makna warna status:

- **Success:** proses berhasil atau kondisi sehat.
- **Warning:** perlu perhatian, tetapi belum menjadi kegagalan.
- **Danger:** kegagalan, risiko tinggi, atau tindakan destruktif.
- **Info:** informasi netral atau penjelasan.
- **Neutral:** struktur, teks sekunder, border, dan permukaan.

Jangan mengandalkan warna saja untuk membedakan status. Sertakan label teks atau ikon yang memiliki makna jelas.

### 5.2 Tipografi

- Gunakan satu keluarga font utama yang mudah dibaca.
- Buat skala tipografi konsisten untuk heading, body, label, dan caption.
- Hindari ukuran teks terlalu kecil, terutama pada tabel dan formulir.
- Gunakan angka tabular bila tersedia untuk kolom nominal atau metrik agar angka mudah dibandingkan.

### 5.3 Spacing, Radius, dan Elevation

- Gunakan skala spacing yang konsisten.
- Terapkan radius komponen secara seragam.
- Gunakan shadow secara hemat untuk membedakan tingkat permukaan, bukan sebagai dekorasi.
- Pastikan border dan pemisah cukup terlihat tanpa membuat layar terasa penuh.

### 5.4 Komponen Dasar

Bangun komponen reusable untuk:

- Button: primary, secondary, tertiary/ghost, danger.
- Input, textarea, select, checkbox, radio, switch.
- Search field dan filter.
- Card dan KPI card.
- Badge/status label.
- Table dan pagination.
- Modal/dialog dan confirmation dialog.
- Dropdown menu dan tooltip.
- Tabs.
- Toast/notification.
- Empty state, loading state, dan error state.
- Date range selector.
- Chart container dan legend.

Setiap komponen harus memiliki state default, hover, focus, disabled, loading, error, dan selected bila relevan.

## 6. Pedoman per Halaman

### 6.1 Dashboard

Tujuan: memberi gambaran cepat tentang kondisi operasional hari ini.

Prioritaskan:

- Today's Brief atau ringkasan kondisi hari ini.
- KPI utama yang telah didefinisikan di PRD.
- Rekomendasi AI dan alasan singkatnya.
- Active Missions dan status progres.
- Tren penjualan.
- Peringatan stok.

Ketentuan:

- Urutkan informasi berdasarkan urgensi dan dampak.
- Setiap alert harus menjelaskan masalah, konteks, dan tindakan berikutnya.
- Hindari grafik tanpa judul, satuan, rentang waktu, atau label yang jelas.
- Bedakan data aktual, estimasi, dan rekomendasi AI.

### 6.2 Inventory

Tujuan: membantu staf menemukan produk dan memahami kondisi stok serta kedaluwarsa.

Sediakan:

- Pencarian produk (nama, SKU, barcode).
- Filter kategori, status stok, dan status kedaluwarsa (*expiring soon* / *expired*).
- Informasi nama/SKU produk, stok tersedia, satuan, status stok, atribut dukungan kuantitas desimal (`allow_decimal_quantity`, default bilangan bulat per `LCK-25`), serta informasi **batch dan tanggal kedaluwarsa** (diurutkan dengan prinsip **FEFO**, `LCK-19`).
- Detail produk, daftar batch aktif, dan riwayat pergerakan stok (`inventory_movements`, hanya untuk role berwenang). **Harga pembelian supplier tidak ditampilkan dan tidak dikirim ke Cashier** (`LCK-26`).
- Aksi penyesuaian stok (*stock adjustment*) dan **penerimaan barang dari supplier** (`goods_receipts`) **hanya** untuk Owner dan Manager (disembunyikan dari Cashier dan tetap ditegakkan di backend, `LCK-19`, `LCK-26`).

Ketentuan:

- Tampilkan stok rendah, stok habis, serta barang mendekati/melewati tanggal kedaluwarsa dengan label teks dan ikon yang jelas (jangan warna saja).
- Konfirmasi aksi yang mengubah stok dan wajibkan input alasan penyesuaian.
- Tampilkan pesan yang jelas bila transaksi/penyesuaian ditolak karena stok tidak mencukupi (stok **tidak boleh negatif** secara mutlak tanpa opsi override tenant per `LCK-28`).
- Sesuaikan langkah input kuantitas dengan atribut `allow_decimal_quantity` dan satuan produk (`LCK-25`).
- Jangan mengubah stok hanya karena pengguna membuka atau melihat detail produk.
- Tampilkan satuan secara konsisten.

### 6.3 Kasir

Tujuan: mendukung transaksi yang cepat, akurat, dan patuh pada aturan pembayaran, pajak, diskon, pembatalan/void, serta retur/exchange.

Prioritaskan:

- Pencarian atau pemilihan produk (dengan informasi stok tersedia; tanpa harga pembelian supplier untuk Cashier).
- Keranjang transaksi dengan input kuantitas sesuai `allow_decimal_quantity` (`LCK-25`), diskon per item, dan diskon per transaksi (`LCK-22`).
- Kuantitas, subtotal per item, ringkasan pajak tingkat tenant (bila diaktifkan Owner, dengan penanda mode `inclusive` atau `exclusive` per `LCK-22`), dan total transaksi dari backend.
- Pemilihan **satu metode pembayaran per transaksi** dari 5 metode resmi: `cash`, `debit`, `credit_card`, `transfer`, dan `qris_manual` (**jangan** menampilkan antarmuka *split payment*, `LCK-17`, `LCK-22`). Untuk **QRIS manual** (non-tunai, tanpa payment gateway), tampilkan label status secara jujur sebagai *"QRIS Manual (Dicatat Kasir)"* dan **jangan** menampilkan badge/klaim *"Terverifikasi Otomatis"* tanpa integrasi gateway yang valid (`LCK-22`).
- Konfirmasi dan hasil transaksi.
- Akses ke struk, riwayat transaksi (untuk Cashier **hanya menampilkan transaksi miliknya sendiri** berdasarkan `sales.cashier_id` per `LCK-26` & `HIGH-01` — MVP tidak memiliki UI buka/tutup *cashier shift*), pembatalan/void, serta **Retur & Exchange** (bagian dari MVP, `LCK-18`, `LCK-23`).

Ketentuan:

- Aksi tambah produk, ubah kuantitas, dan hapus item hanya tersedia saat transaksi masih berstatus `open` (`MED-04`).
- Total akhir harus terlihat jelas dan mencerminkan hasil perhitungan backend.
- Berikan validasi sebelum pembayaran dimulai (`pending_payment`) dan transaksi diselesaikan (`completed`); jangan menandai transaksi belum terbayar sebagai lunas.
- Cegah klik berulang yang dapat membuat pembayaran/transaksi ganda (kirim `idempotencyKey`).
- Setelah transaksi berhasil (`completed`), tampilkan nomor atau identitas transaksi dan status yang jelas.
- **Cancel vs Void (`LCK-17`, `LCK-23`):**
  - Transaksi yang belum dibayar atau belum selesai (`open` / `pending_payment`) dapat dibatalkan Cashier dengan dialog konfirmasi dan alasan.
  - Permintaan *void* atas transaksi yang sudah dibayar/selesai (`completed`) **hanya** dapat disetujui oleh **Manager** (wajib alasan; **tidak ada tombol atau alur fallback Owner** untuk void transaksi terbayar; jangan izinkan Cashier mengeksekusi void transaksi terbayar sendiri).
- **Retur & Exchange (`LCK-18`, `LCK-23`, `LCK-31`, `MED-01`):**
  - Tampilkan status kelayakan batas waktu retur (default 7 hari kalender, mengikuti konfigurasi Owner) dan alur resmi `submitted → approved → inspected → completed`.
  - Jika barang retur memiliki **kemasan yang sudah dibuka**, wajibkan unggah **bukti foto/video**, verifikasi **struk/bukti pembelian**, dan **alasan** pada form pengajuan (`LCK-31`).
  - Pisahkan secara jelas tahap **Pengajuan** (Cashier), **Persetujuan/Penolakan** (Manager sebagai approver utama; **Owner sebagai approver cadangan/fallback** dengan input alasan wajib bila Manager tidak tersedia), **Inspeksi Barang** (`restock` vs `write_off`), dan **Pemantauan** (Owner).
  - Untuk **Exchange**, tampilkan tautan ke transaksi penjualan pengganti dan tampilkan **selisih harga** secara eksplisit (jumlah yang harus dibayar pelanggan atau dikembalikan kepada pelanggan).
  - Tandai barang retur yang gagal inspeksi dengan status **`write_off`** dan tegaskan bahwa barang tidak masuk kembali ke stok tersedia (serta tidak memotong ulang stok aktif).
  - Tampilkan metode refund secara eksplisit: tunai → tunai; non-tunai → metode pembayaran asal (tampilkan field keputusan & alasan wajib bila Manager — atau Owner saat menjadi fallback approver — memilih metode refund alternatif per `LCK-31`).
- Desain harus tetap usable pada ukuran layar perangkat kasir yang ditetapkan.

### 6.4 Sales

Tujuan: membantu pengguna membaca performa penjualan.

Sediakan ringkasan dan visualisasi dengan rentang waktu, filter, satuan, serta definisi metrik yang jelas. Pengguna harus dapat membedakan nilai penjualan, jumlah transaksi, produk terlaris, dan metrik lain yang memang tersedia.

Jangan menyamakan omzet dengan laba. Jika data biaya belum tersedia atau belum tervalidasi, jangan menampilkan label laba seolah-olah nilainya akurat.

### 6.5 Missions

Tujuan: menampilkan rekomendasi atau pekerjaan operasional dari identifikasi masalah sampai tindak lanjut.

Setiap mission sebaiknya menampilkan:

- Judul dan ringkasan masalah.
- Alasan atau bukti yang mendasari rekomendasi.
- Prioritas.
- Status dan progres.
- Penanggung jawab bila fitur tersebut tersedia.
- Rencana tindakan.
- Riwayat aktivitas.

Untuk tampilan Mission Board (`LCK-24`, `PRD.md` §6.7.1, `API_SPEC.md` §5.11), gunakan **3 kolom utama**:
- **Running:** `in_progress`
- **Waiting:** `waiting_approval`, `pending`, `waiting_external`
- **Completed:** `completed`

Status `failed` dan `cancelled` ditampilkan melalui **arsip atau filter terpisah**, bukan sebagai kolom utama, sementara seluruh 7 status backend `missions` dan 10 status langkah `mission_actions` tetap dapat dilacak pada detail dan riwayat misi. Jika sebuah AI/mission action ditolak (`rejected`) atau kedaluwarsa (`expired`), **Mission tetap berada di kolom Waiting** dengan aksi membuat action pengganti atau menutup/membatalkan Mission secara eksplisit beserta alasan wajib (`LCK-31`).

Untuk tindakan yang berdampak pada operasional (termasuk **Purchase Order** sesuai `LCK-20`, `LCK-31`):

1. Tampilkan rekomendasi AI beserta bukti, masa kedaluwarsa default **7 hari**, opsi approve/reject, dan opsi batal (`cancelled`) sebelum konversi — serta tombol bagi manusia untuk membuat draft PO (AI tidak membuat/mengirim PO otomatis).
2. Tampilkan ringkasan tindakan, nilai transaksi, dan dampaknya sebelum persetujuan.
3. Minta persetujuan dari role yang berwenang (Owner penuh; Manager sesuai batas delegasi). Jika PO yang sudah disetujui diubah, tampilkan peringatan eksplisit bahwa PO memerlukan **persetujuan ulang**.
4. Pembatalan PO berstatus `draft`/`pending_approval`/`rejected` tersedia bagi Manager & Owner; pembatalan PO berstatus `approved`/`sent`/`confirmed` (bila belum ada penerimaan) serta aksi **short-close** pada `partially_received` hanya ditampilkan bagi **Owner** dengan dialog alasan wajib (`LCK-31`).
5. Setelah disetujui, tampilkan status eksekusi/pengiriman (`sent`); sediakan aksi pencatatan penerimaan barang sejak status `sent` tanpa harus menunggu konfirmasi WA supplier (`LCK-31`).
6. Bedakan secara jelas antara `sent` (pesan WhatsApp terkirim), `confirmed` (konfirmasi supplier tervalidasi), `partially_received`/`received` (barang fisik diterima / *short-closed*), `failed`, dan `cancelled`.
7. Sediakan riwayat aktivitas dan informasi tindak lanjut.

Jangan menggunakan label “berhasil” atau “dikonfirmasi” hanya karena pesan telah dikirim. Bedakan status dibuat, menunggu persetujuan, disetujui, dikirim, dikonfirmasi, diproses, berhasil, gagal, dan dibatalkan sesuai state machine backend.

### 6.6 Reports

Tujuan: menyediakan laporan yang dapat dibaca dan ditinjau kembali.

- Tampilkan periode laporan secara eksplisit.
- Berikan filter yang relevan.
- Gunakan format angka dan tanggal yang konsisten.
- Sediakan empty state ketika belum ada data.
- Jika ekspor tersedia, tampilkan format file dan periode yang akan diekspor sebelum pengguna menjalankan aksi.

### 6.7 Settings

Kelompokkan pengaturan berdasarkan topik:
- **Profil Bisnis & Kebijakan Operasional:** profil supermarket, **konfigurasi pajak POS tingkat tenant** (aktif/nonaktif default `0%`, tarif pajak, mode `inclusive`/`exclusive` per `LCK-22`), batas hari pengajuan retur (default 7 hari, Owner), batas delegasi persetujuan PO untuk Manager (Owner). **Jangan** menyediakan toggle untuk mengizinkan stok negatif (`LCK-28`).
- **Impor Data (Onboarding Existing Business, `LCK-29`):** tombol unduh **3 template resmi** CSV/XLSX, unggah & validasi, tampilan **dry-run preview** (jumlah baris valid vs gagal) sebelum konfirmasi eksekusi (*partial success*), serta tampilan/unduhan laporan baris gagal beserta alasannya.
- **Pengguna, Role & Keamanan Akun:** manajemen staf/undangan (dengan informasi masa berlaku token **72 jam** per `LCK-27`), aktivasi **MFA** (wajib untuk Owner, opsional untuk Manager/Cashier per `LCK-21`). Untuk role `Manager`, hanya tampilkan aksi mengundang, mengubah data, menonaktifkan, dan mengaktifkan kembali akun `Cashier` — sembunyikan aksi ubah akun `Owner`/`Manager` lain maupun ubah role sendiri (tetap ditegakkan backend per `LCK-26`).
- **Supplier:** daftar dan kontak supplier.
- **Integrasi WhatsApp Tenant (`LCK-15`, `LCK-31`):** Pisahkan secara visual antara **toggle aktivasi fitur (`is_enabled`)** oleh Owner dan **indikator status koneksi teknis** (`disconnected`, `pending_verification`, `connected`, `token_expired`, `auth_failed`, `error`); sediakan aksi perbarui kredensial/reconnect dan putus koneksi; jangan pernah menampilkan kembali access token atau secret yang sudah tersimpan.
- **Langganan (Subscription):** informasi paket aktif (`Basic`, `Pro`, `Enterprise`), status pembayaran, dan peringatan jelas bila akun berada dalam *grace period* 7 hari (`LCK-16`).

Jangan menampilkan konfigurasi teknis sensitif atau secret kepada pengguna. Perubahan pengaturan penting harus memiliki validasi, feedback keberhasilan/kegagalan, dan konfirmasi bila berdampak luas.

### 6.8 AI Chat dan Rekomendasi

AI harus menyampaikan informasi dengan struktur yang mudah dipindai:

- Kesimpulan singkat.
- Data atau konteks pendukung.
- Rekomendasi.
- Risiko atau asumsi.
- Aksi berikutnya, bila relevan.

Tandai dengan jelas mana fakta dari data sistem, hasil perhitungan backend, dan interpretasi/rekomendasi AI. Terapkan tampilan *cold start* sesuai `LCK-30`:
- **Data < 7 hari:** tampilkan hanya fakta operasional & stok minimum (tanpa kartu/grafik prediksi).
- **Data 7–29 hari:** tampilkan prediksi disertai badge/label jelas **Kepercayaan Rendah (Data Terbatas)**.
- **Data ≥ 30 hari:** tampilkan analisis forecasting lengkap berbasis rolling 30 hari terakhir.

Untuk analisis penjualan default, konteks analisis menggunakan rolling 30 hari terakhir. Riwayat yang lebih lama tetap tersedia untuk laporan historis, tetapi tidak otomatis dimasukkan seluruhnya ke konteks AI.

AI tidak boleh menjalankan tindakan operasional yang memerlukan persetujuan tanpa approval eksplisit dari pengguna berwenang. Tampilkan detail tindakan sebelum approval, bukan hanya tombol “Setujui”.

## 7. Tabel, Formulir, dan Filter

### 7.1 Tabel

- Gunakan header kolom yang deskriptif.
- Rata kanan angka dan nominal; rata kiri teks.
- Sediakan pagination untuk data besar.
- Pertahankan filter dan pencarian ketika pengguna berpindah halaman jika memungkinkan.
- Tampilkan loading, empty, dan error state.
- Pada mobile, gunakan horizontal scroll yang jelas atau ubah tabel menjadi daftar kartu. Jangan mengecilkan semua kolom hingga tidak terbaca.

### 7.2 Formulir

- Kelompokkan field yang berkaitan.
- Beri label permanen; jangan hanya mengandalkan placeholder.
- Tandai field wajib dan opsional.
- Validasi dekat dengan field yang bermasalah.
- Pertahankan input pengguna ketika validasi gagal.
- Jelaskan konsekuensi untuk perubahan yang penting.

### 7.3 Filter dan Pencarian

- Tampilkan filter aktif.
- Sediakan cara untuk menghapus filter.
- Gunakan rentang tanggal yang eksplisit.
- Jangan mengubah hasil pencarian tanpa feedback ketika pengguna sedang mengetik; gunakan debounce bila diperlukan.

## 8. Status Sistem dan Feedback

Setiap interaksi penting harus memberikan feedback.

- **Loading:** gunakan indikator yang sesuai; untuk pemuatan konten panjang, skeleton dapat digunakan.
- **Success:** jelaskan aksi yang berhasil.
- **Error:** jelaskan masalah dengan bahasa yang dapat ditindaklanjuti.
- **Empty:** jelaskan mengapa belum ada data dan langkah yang dapat dilakukan.
- **Disabled:** bila tidak jelas, jelaskan mengapa aksi tidak tersedia.
- **Pending:** tampilkan bahwa proses belum selesai dan jangan menyebutnya berhasil.

Untuk operasi yang memerlukan waktu, tampilkan status proses dan izinkan pengguna kembali tanpa kehilangan konteks.

## 9. Dialog, Konfirmasi, dan Notifikasi

Gunakan dialog konfirmasi untuk tindakan yang berisiko atau sulit dibatalkan, bukan untuk setiap klik kecil.

Dialog harus menjelaskan:

- Tindakan yang akan dilakukan.
- Objek yang terdampak.
- Dampak penting.
- Pilihan untuk membatalkan atau melanjutkan.

Gunakan notifikasi singkat untuk feedback. Notifikasi tidak boleh menjadi satu-satunya tempat menyimpan informasi penting; status permanen harus tetap terlihat pada halaman atau riwayat terkait.

## 10. Responsive Design

Rancang berdasarkan kebutuhan konten, bukan sekadar menyalin layout desktop ke layar kecil.

- **Desktop:** manfaatkan ruang untuk tabel, dashboard, dan panel berdampingan.
- **Tablet:** kurangi jumlah kolom atau susun panel secara vertikal.
- **Mobile:** prioritaskan tugas utama, gunakan kontrol yang mudah disentuh, dan hindari overflow horizontal yang tidak disengaja.

Uji setidaknya halaman Dashboard, Inventory, Kasir, Missions, dan Settings pada beberapa lebar layar.

## 11. Accessibility

- Pastikan kontras teks dan komponen memadai.
- Semua fungsi utama dapat diakses menggunakan keyboard.
- Tampilkan focus state yang jelas.
- Gunakan label yang terhubung dengan input.
- Gunakan heading secara berurutan.
- Berikan teks alternatif untuk gambar informatif.
- Jangan menyampaikan status hanya dengan warna.
- Gunakan bahasa antarmuka yang konsisten dan mudah dipahami.

## 12. Bahasa dan Microcopy

Gunakan Bahasa Indonesia sebagai bahasa antarmuka utama kecuali keputusan produk menetapkan sebaliknya.

Microcopy harus:

- Singkat dan spesifik.
- Menjelaskan hasil atau konsekuensi.
- Menghindari istilah teknis yang tidak dibutuhkan pengguna.
- Konsisten dalam istilah, misalnya “Stok”, “Supplier”, “Misi”, dan “Persetujuan”.

Contoh:
- Hindari: “Terjadi error.”
- Gunakan: “Data produk gagal dimuat. Periksa koneksi lalu coba lagi.”

Jangan membuat klaim bahwa AI telah melakukan tindakan jika sistem baru membuat rekomendasi atau mengirim permintaan.

## 13. Konsistensi Data dan Format

- Gunakan format tanggal dan waktu yang konsisten, mengikuti zona waktu tenant atau konfigurasi aplikasi yang ditetapkan.
- Gunakan format mata uang yang konsisten.
- Tampilkan satuan pada metrik dan grafik.
- Bedakan nilai nol, data kosong, dan data yang belum tersedia.
- Tampilkan periode data pada grafik dan laporan.
- Jangan membuat angka contoh terlihat seperti data produksi.

## 14. Aturan Implementasi Frontend

- Gunakan design tokens untuk warna, tipografi, spacing, radius, dan elevation.
- Buat komponen reusable dan hindari duplikasi pola UI.
- Pisahkan state loading, error, empty, dan success.
- Pastikan komponen menerima data melalui kontrak yang jelas.
- Jangan menaruh secret atau kredensial API di frontend.
- Jangan menganggap kontrol UI sebagai mekanisme keamanan; otorisasi tetap diperiksa server-side.
- Gunakan data mock hanya selama pengembangan dan tandai dengan jelas.
- Hindari hardcode angka bisnis yang seharusnya berasal dari API.

## 15. Checklist Review UI/UX

Sebelum sebuah halaman dianggap siap:

- [ ] Tujuan halaman dan aksi utamanya jelas.
- [ ] Navigasi konsisten dan menu mengikuti role.
- [ ] Informasi memiliki hierarki yang mudah dipindai.
- [ ] Loading, empty, error, success, dan disabled state tersedia.
- [ ] Form memiliki label dan validasi yang jelas.
- [ ] Aksi berisiko memiliki konfirmasi yang sesuai.
- [ ] Status proses tidak menyesatkan pengguna.
- [ ] Data memiliki satuan, periode, dan format yang jelas.
- [ ] Layout diuji pada desktop, tablet, dan mobile.
- [ ] Keyboard focus dan kontras dapat digunakan.
- [ ] Tidak ada secret atau data sensitif yang terekspos.
- [ ] Aksi AI yang memerlukan persetujuan mengikuti alur human approval (termasuk re-approval saat PO disetujui diubah), menampilkan pembedaan `facts`/`estimates`/`recommendations`/`limitations` sesuai 5 `recommendation_type` allowlist, serta menangani fallback `503 AI_PROVIDER_UNAVAILABLE` secara jelas tanpa menghambat operasional utama (`LCK-30`, `LCK-37`).
- [ ] Tidak ada elemen multi-cabang (`LCK-12`), tenant switcher (`LCK-13`), maupun UI *split payment* (`LCK-17`).
- [ ] Informasi batch/tanggal kedaluwarsa (FEFO), status retur/inspeksi, batas upload (dokumen onboarding `PDF`/`JPEG`/`PNG` maks `10 MB/file`, maks `5 file`; `10 MB`/`10.000` baris CSV/XLSX; foto `10 MB` & video `25 MB` maks `3` file bukti retur dengan `preload="metadata"` & upload TUS untuk `> 6 MB`), serta umpan balik `429 Too Many Requests` / pagination tampil jelas bila relevan (`LCK-18`, `LCK-19`, `LCK-36`, `LCK-39`).

## 16. Keputusan yang Masih Perlu Dikunci

Hal-hal berikut perlu disepakati sebelum desain visual final dan implementasi lanjutan (mengacu pada `drafts/DECISION_LOG_DRAFT.md`; seluruh keputusan Batch 1 & tambahannya pada `LCK-22`–`LCK-30` sudah dikunci penuh):

1. Palet warna final dan brand assets (`PBR-10`).
2. Font utama (`PBR-10`).
3. Pola navigasi mobile (`PBR-10`).
4. Ukuran layar dan perangkat target untuk Kasir (`PBR-10`).
5. Daftar KPI final dan definisi setiap metrik (`PBR-06`).
6. Komponen grafik dan library visualisasi (`PBR-10`).
7. Format struk dan kebutuhan printer kasir (`PBR-09`).
8. Detail notifikasi dan preferensi pengguna (`PBR-11`).

Dokumen ini telah diselaraskan dengan `drafts/DECISION_LOG_DRAFT.md` (`LCK-01`–`LCK-39`), `PRD.md`, `DATABASE_SCHEMA.md`, dan `API_SPEC.md`. Jika keputusan produk berubah, UI/UX harus diperbarui agar tidak menampilkan alur atau data yang tidak didukung sistem.
