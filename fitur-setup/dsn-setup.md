---
name: ai-AIBO-onboarding-design
description: Panduan desain dan komponen UI untuk halaman onboarding AI AIBO (Business Setup & AI Auto-Configuration).
---

# AI AIBO Onboarding — Design System & UI Guide

Dokumen ini adalah sumber kebenaran untuk membangun halaman onboarding **AIBO** (Business Setup & AI Auto-Configuration). Semua nilai diambil dari layer Figma frame `fitur-setup`. Jika ada nilai yang tidak tercantum, jangan menebak; tanyakan atau gunakan fallback yang ditandai.

---

## 1. Overview & Layout Structure

### Tujuan Halaman

Halaman onboarding workspace tempat pengguna mengatur profil bisnis (Business Information), memilih sumber data (Business Data & Import), dan melihat status AI Learning & Business Profiling. Pengguna dibantu oleh panel asisten AI di sisi kiri.

### Frame / Artboard

- Nama frame: `fitur-setup`
- Ukuran: **1728 × 1117 px**
- Background: `#ffffff`
- Layout: absolute positioning (setiap zona punya `top` tetap)

### Zona Utama (dari atas ke bawah)

| Zona | Nama layer | Posisi (top) | Ukuran | Keterangan |
|---|---|---|---|---|
| Header | `top` | 0 | 1728 × 79 | Brand + tombol Bantuan. Padding horizontal 76 px. |
| Title & Heading | `heading` | 79 | 1728 × 157 | Eyebrow, H1, subtitle. Padding atas 20, kiri & kanan 76, gap 4. |
| Stepper | `progress` | 236 | 1728 × 83 | 4 langkah dalam satu kartu. Padding horizontal 76. |
| Konten 2 kolom | `isi` | 319 | 1728 × 706 | Padding 20 vertikal, 76 horizontal, gap 24. |
| Footer | `action bar` | 1025 | 1728 × 92 | Teks privasi kiri, tombol kanan. Padding horizontal 76. |

Kontrol vertikal: 79 + 157 = 236, 236 + 83 = 319, 319 + 706 = 1025, 1025 + 92 = 1117.

### Grid & Kolom (Konten 2 Kolom)

- **Margin halaman (kiri & kanan):** 76 px → lebar konten = 1728 − 152 = **1576 px**
- **Kolom kiri — Assistant guide:** lebar **527 px**, tinggi 606 px
- **Gap antar kolom:** **24 px**
- **Kolom kanan — Business setup form:** lebar **1015 px**, tinggi 606 px
- Total kolom: 527 + 24 + 1015 = 1566 px (sisa 10 px dari 1576 px; aman jika kolom kanan dibuat `fill`)
- Kedua kolom: tinggi sama (606 px), background `#ffffff`, border 1 px `#dce7de`, radius 14 px

---

## 2. Color Tokens

Nama token di bawah adalah penamaan turunan berdasarkan peran di desain. Nilai hex adalah nilai asli dari layer.

### 2.1 Brand & Aksen

| Token | Hex | Digunakan di |
|---|---|---|
| `brand-deep` | `#063f32` | Background logo mark — gunakan file `logo-aibo.svg` (34×34) |
| `primary` | `#04786a` | Tombol primer "Generate AI Database & Mulai"; lingkaran nomor step aktif (Step 1) |
| `accent-teal` | `#004964` | Eyebrow "ONBOARDING WORKSPACE", ikon sekunder, teks label kecil, nomor section, chip tabel, teks tombol sekunder, ikon kunci/chat/sheet |
| `accent-emerald` | `#057b96` | Marker eyebrow (7×7), radio terpilih (border & dot), status dot "Skema terdeteksi", ikon check upload |
| `accent-sky` | `#7dc5e4` | Dot presence "Online · Siap membantu" (6×6) |
| `ring-base` | `#75d6d9` | Warna dasar orbit ring (dipakai dengan opacity 0.38) |
| `ring-border` | `rgba(117,214,217,0.38)` | Border orbit ring 1 px di header panel asisten |

### 2.2 Teks

| Token | Hex | Digunakan di |
|---|---|---|
| `text-primary` | `#141d28` | Wordmark "AIBO", H1, judul section, label field, nilai input, judul opsi, body utama chat |
| `text-secondary` | `#535b64` | Subtitle, "Workspace setup", "Baru saja", placeholder input, deskripsi opsi, teks privasi, teks ikon chevron |
| `text-muted` | `#687970` | Subtitle step "Selesai" |
| `text-on-dark` | `#ffffff` | Judul asisten, label "PANDUAN INTERAKTIF", angka step aktif, teks tombol primer, nomor step aktif |
| `text-on-dark-muted` | `#cfeddc` | Status "Online · Siap membantu" |
| `text-chip` | `#314a53` | Teks chip "Apa itu Business Profiling?" |

### 2.3 Surface / Background

| Token | Hex | Digunakan di |
|---|---|---|
| `surface-white` | `#ffffff` | Background frame, header, kartu kolom kiri & kanan, kartu stepper, kartu opsi Business Data (tidak aktif), tombol sekunder, chip tabel, bubble area footer |
| `surface-input` | `#fcfdfc` | Field input & dropdown di `01 Business Information` |
| `surface-panel-dark` | `#07383b` | Header gelap panel Asisten AI (tinggi 147 px) |
| `surface-dark-elevated` | `#164a58` | Badge "PANDUAN INTERAKTIF" dan kotak ikon sparkle di header gelap |
| `surface-step-active` | `#eff9f3` | Latar item stepper aktif (Step 1, 264 × 46) |
| `surface-tint` | `#e8f7ef` | Kotak nomor section (01, 02, 03), pill "Skema terdeteksi" |
| `surface-step-upcoming` | `#e1f4e9` | Lingkaran nomor Step 2 dan Step 3 (belum aktif, sudah terbuka) |
| `surface-step-locked` | `#eef2ee` | Lingkaran nomor Step 4 "Finished" |
| `surface-option-selected` | `#f0faf4` | Latar kartu "Import Spreadsheet" saat aktif |
| `surface-db-info` | `#edfaf2` | Kotak info "Universal DB System" |
| `surface-db-icon` | `#ddf3e6` | Kotak ikon database di dalam kotak info Universal DB System |
| `surface-bubble` | `#f3f7f3` | Bubble chat asisten "Halo Keyy!" |
| `surface-chip` | `#f4f8f5` | Quick prompt chip "Apa itu Business Profiling?" |
| `surface-send` | `#e3f5ea` | Tombol kirim di input chat |
| `surface-ai-status` | `#f1f8f2` | Kotak notifikasi AI Learning & Business Profiling |
| `surface-ai-icon` | `#dff3e7` | Kotak ikon spark di kotak notifikasi Profiling |

### 2.4 Border Tokens

| Token | Hex / Nilai | Digunakan di |
|---|---|---|
| `border-panel` | `#dce7de` | Kolom kiri dan kanan, kartu stepper, tombol Bantuan, divider section, hairline header & footer, kartu "Mulai Bisnis Baru" (tidak aktif) |
| `border-field` | `#dce7de` | Input dan dropdown di `01 Business Information` |
| `border-option-selected` | `#77aec9` | Kartu "Import Spreadsheet (.xlsx / .csv)" saat aktif |
| `border-option-idle` | `#dce7de` | Kartu "Mulai Bisnis Baru" saat tidak aktif |
| `border-radio-selected` | `#057b96` | Lingkaran radio terpilih (dot di dalamnya juga `#057b96`) |
| `border-radio-idle` | `#b0bec0` | Lingkaran radio tidak terpilih |
| `border-upload` | `#bde2e0` | Baris file terunggah `sales_30days.xlsx` |
| `border-chat-input` | `#c9dace` | Input chat di panel asisten |
| `border-chip` | `#dbe8de` | Quick prompt chip |
| `border-bubble` | `#ebf1ec` | Bubble chat asisten "Halo Keyy!" |
| `border-db-info` | `#d1ebdd` | Kotak info Universal DB System |
| `border-ai-status` | `#deebe0` | Kotak notifikasi AI Learning & Business Profiling |
| `border-table-chip` | `#d9e8e7` | Chip nama tabel (products, dst.) |
| `border-secondary-btn` | `#bfd6c9` | Tombol "Konsultasi via AI Chatbot" |
| `border-dark-element` | `#386771` | Badge "PANDUAN INTERAKTIF" dan kotak avatar di header gelap |
| `border-orbit` | `rgba(117,214,217,0.38)` | Lingkaran orbit dekoratif di header gelap |
| `connector-done` | `#bce5d0` | Garis penghubung Step 1→2 dan Step 2→3 di stepper |
| `connector-pending` | `#dce7de` | Garis penghubung Step 3→4 di stepper |
| `hairline` | `#dce7de` | Garis tipis pemisah header dan footer |

---

## 3. Typography

Font family tidak tercatat di data node Figma. Nilai `Inter` di bawah adalah asumsi dari tampilan visual dan perlu dikonfirmasi di panel Figma. Semua ukuran, line-height, weight, dan tracking di bawah adalah nilai asli.

> Catatan: font `Inter` dan font monospace untuk chip tabel belum dikonfirmasi dari panel Figma.

| Jenis | Contoh teks | Font | Size / Line-height | Weight | Warna | Letter-spacing |
|---|---|---|---|---|---|---|
| H1 | Business Setup & AI Auto-Configuration | Inter | 37px / 46px | 700 | `#141d28` | -1.6px |
| Wordmark | AIBO | Inter | 21px / 26px | 700 | `#141d28` | -0.8px |
| Wordmark Subtitle | Workspace setup | Inter | 12px / 18px | 500 | `#535b64` | - |
| Eyebrow | ONBOARDING WORKSPACE | Inter | 10px / 15px | 700 | `#004964` | 1.5px (uppercase) |
| Subtitle | Langkah awal agar AI AIBO memahami operasional tokomu dan membuat database otomatis | Inter | 14px / 21px | 400 | `#535b64` | - |
| Panel Title | AI AIBO Assistant | Inter | 19px / 24px | 700 | `#ffffff` | - |
| Section Title | 01 Business Information, 02 Business Data, 03 AI Learning & Business Profiling Status | Inter | 16px / 22px | 700 | `#141d28` | - |
| Section Label | ASISTEN ONBOARDING | Inter | 9px / 15px | 700 | `#004964` | 1px (uppercase) |
| Tag Badge | PANDUAN INTERAKTIF | Inter | 9px / 13px | 700 | `#ffffff` | 1.1px (uppercase) |
| Step Title (aktif, upcoming) | Business Information, Business Data & Import, AI Learning & Business Profiling | Inter | 13px / 17px | 600 | `#141d28` | - |
| Step Title (Finished) | Finished | Inter | 13px / 17px | 600 | `#535b64` | - |
| Step Subtitle | Informasi bisnis, Sumber data, Profiling otomatis | Inter | 10px / 14px | 500 | `#004964` | - |
| Step Subtitle (Selesai) | Selesai | Inter | 10px / 14px | 500 | `#687970` | - |
| Step Number | 1, 2, 3, 4 | Inter | 12px / 16px | 700 | `#ffffff` (aktif) / `#004964` (upcoming) / `#535b64` (Finished) | - |
| Status Pill | Skema terdeteksi | Inter | 10px / 14px | 600 | `#004964` | - |
| Index Number | 01, 02, 03 | Inter | 10px / 14px | 700 | `#004964` | - |
| Field Label | Nama Toko, Jenis Usaha, Lama Bisnis, Jumlah Karyawan | Inter | 12px / 16px | 600 | `#141d28` | - |
| Field Value | Kopi & Bakery, F&B / Kafe & Bakery, 1-2 Tahun, 4 Orang | Inter | 13px / 18px | 500 | `#141d28` | - |
| Option Title | Import Spreadsheet (.xlsx / .csv), Mulai Bisnis Baru | Inter | 12px / 17px | 700 | `#141d28` | - |
| Option Description | Unggah data penjualan 30 hari..., Mulai dari awal... | Inter | 12px / 17px | 400 | `#535b64` | - |
| Upload File Name | sales_30days.xlsx (32.4 KB) | Inter | 11px / 15px | 600 | `#141d28` | - |
| Upload Status | Berhasil diunggah | Inter | 11px / 15px | 500 | `#004964` | - |
| Universal DB Title | Universal DB System: | Inter | 12px / 16px | 700 | `#004964` | - |
| Universal DB Desc | AI otomatis mendesain tabel sesuai jenis usaha Anda. | Inter | 11px / 16px | 400 | `#535b64` | - |
| Body (chat) | Halo Keyy! Mari siapkan AI AIBO... | Inter | 13px / 21px | 400 | `#141d28` | - |
| Body (notifikasi) | AI melakukan Business Profiling berdasarkan data transaksi 30 hari terakhir. | Inter | 12px / 17px | 500 | `#141d28` | - |
| Caption | Skema tabel yang dibuat otomatis: | Inter | 11px / 15px | 400 | `#535b64` | - |
| Quick Prompt Chip | Apa itu Business Profiling? | Inter | 11px / 15px | 500 | `#314a53` | - |
| Input Placeholder | Tulis pertanyaan untuk AI AIBO… | Inter | 12px / 17px | 400 | `#535b64` | - |
| Mono Tag | products, ingredients_inventory, supplier_orders, sales_transactions, daily_briefing | `ui-monospace, SFMono-Regular, Menlo, monospace` | 10px / 14px | 500 | `#004964` | - |
| Presence | Online · Siap membantu | Inter | 11px / 15px | 500 | `#cfeddc` | - |
| Meta | Baru saja | Inter | 10px / 15px | 500 | `#535b64` | - |
| Privacy Text | Data hanya digunakan untuk menyiapkan workspace ini. | Inter | 12px / 18px | 500 | `#535b64` | - |
| Button Primary | Generate AI Database & Mulai | Inter | 13px / 18px | 600 | `#ffffff` | - |
| Button Secondary | Konsultasi via AI Chatbot | Inter | 13px / 18px | 600 | `#004964` | - |
| Button Header | Bantuan | Inter | 12px / 17px | 600 | `#141d28` | - |

---

## 4. Spacing, Radius & Borders

### 4.1 Skala Spacing & Padding

| Nilai (px) | Dipakai untuk |
|---|---|
| 2 | Gap vertikal dot status |
| 3 | Padding vertikal chip tabel dan pill "Skema terdeteksi" |
| 4 | Gap heading, gap label-input, padding vertikal badge & chip tabel |
| 5 | Gap antar chip tabel |
| 6 | Gap ikon-teks di kartu, padding vertikal chip, gap dot presence |
| 7 | Padding vertikal tombol Bantuan, gap item file upload |
| 8 | Padding horizontal tombol Bantuan, gap di kartu opsi, padding horizontal pill, gap logo-badge |
| 9 | Gap tombol footer, padding notifikasi, gap blok di kolom 01 |
| 10 | Gap logo ke wordmark, padding horizontal kartu opsi dan notifikasi, gap stepper |
| 11 | Padding horizontal kartu Bantuan, input field, gap item stepper, gap header avatar |
| 12 | Padding horizontal item stepper aktif, gap di kolom 01, padding footer button |
| 13 | Padding bubble chat dan kartu opsi |
| 15 | Padding horizontal stepper card, gap blok di chat, padding tombol footer |
| 16 | Padding vertikal header gelap, padding vertikal kolom kiri |
| 18 | Padding horizontal kolom kiri (chat) |
| 19 | Padding header gelap (horizontal), padding vertikal kolom kanan |
| 20 | Padding vertikal area konten, padding horizontal kolom kanan |
| 24 | Gap antar kolom utama (kiri-kanan) |
| 76 | Margin horizontal halaman (header, heading, stepper, konten, footer) |

Aturan: margin halaman selalu **76 px** kiri-kanan. Gap antar blok di panel form umumnya 9–12 px.

### 4.2 Radius

| Elemen | Radius | Contoh |
|---|---|---|
| Lingkaran (dot, nomor step, radio, orbit) | `9999px` | Nomor step, radio button |
| Panel besar | 14 px | Kolom kiri dan kanan (527×606 dan 1015×606) |
| Kartu stepper | 12 px | Kartu stepper (tinggi 64 px) |
| Kotak avatar gelap | 12 px | Kotak avatar 46×46 |
| Pill "Skema terdeteksi" | 12 px | Pill status (tinggi ±20 px) |
| Bubble chat | 10 px | Bubble "Halo Keyy!" |
| Kartu opsi Business Data | 9 px | "Import Spreadsheet" dan "Mulai Bisnis Baru" |
| Logo mark | 9 px | Logo 34×34 |
| Input, dropdown, tombol sekunder & primer | 8 px | Field tinggi 38 px |
| Item stepper aktif | 8 px | 264×46 |
| Kotak info, input chat | 8 px | Universal DB System, input chat |
| Badge "PANDUAN INTERAKTIF" | 5 px | Badge header gelap |
| Kotak nomor section (01/02/03) | 5 px | 24×22 px |
| File upload row | 5 px | `sales_30days.xlsx` (tinggi 27 px) |
| Kotak ikon notifikasi | 6 px | 25×25 px |
| Chip tabel | 4 px | products, ingredients_inventory, dst. |

### 4.3 Border

Semua border berketebalan **1 px**.

| Token | Hex / Nilai | Digunakan di |
|---|---|---|
| `border-panel` | `#dce7de` | Kolom kiri dan kanan, kartu stepper, tombol Bantuan, divider section, hairline header & footer, kartu "Mulai Bisnis Baru" (tidak aktif) |
| `border-field` | `#dce7de` | Input dan dropdown di `01 Business Information` |
| `border-option-selected` | `#77aec9` | Kartu "Import Spreadsheet (.xlsx / .csv)" saat aktif |
| `border-radio-selected` | `#057b96` | Lingkaran radio terpilih (dot di dalamnya juga `#057b96`) |
| `border-radio-idle` | `#b0bec0` | Lingkaran radio tidak terpilih |
| `border-upload` | `#bde2e0` | Baris file `sales_30days.xlsx` |
| `border-chat-input` | `#c9dace` | Input chat "Tulis pertanyaan untuk AI AIBO…" |
| `border-chip` | `#dbe8de` | Quick prompt chip |
| `border-bubble` | `#ebf1ec` | Bubble chat asisten "Halo Keyy!" |
| `border-db-info` | `#d1ebdd` | Kotak info Universal DB System |
| `border-ai-status` | `#deebe0` | Kotak notifikasi AI Learning & Business Profiling |
| `border-table-chip` | `#d9e8e7` | Chip nama tabel (products, ingredients_inventory, dst.) |
| `border-secondary-btn` | `#bfd6c9` | Tombol "Konsultasi via AI Chatbot" |
| `border-dark-element` | `#386771` | Badge "PANDUAN INTERAKTIF" dan kotak avatar di header gelap |
| `border-orbit` | `rgba(117,214,217,0.38)` | Lingkaran orbit dekoratif di header gelap |
| `connector-done` | `#bce5d0` | Garis penghubung Step 1→2 dan Step 2→3 di stepper |
| `connector-pending` | `#dce7de` | Garis penghubung Step 3→4 di stepper |
| `hairline` | `#dce7de` | Garis tipis pemisah header dan footer |

### 4.4 Shadow & Elevasi

- Tidak ada shadow yang tercatat pada layer frame `fitur-setup`.
- Elevasi hanya dibentuk oleh border 1 px.
- Tidak ada state focus, hover, atau disabled di frame. Lihat bagian 6 untuk rekomendasi.

---

## 5. Detail Komponen & State

> Nilai bertanda "(perkiraan)" diukur dari screenshot dan perlu dicek ulang di panel Figma.

### 5.1 Header (tinggi 79 px)

- Layout: horizontal, padding kiri-kanan 76 px, rata tengah vertikal.
- Border bawah: 1 px `#dce7de`.
- **Logo mark:** file `../komponent/logo-aibo.svg`, ukuran 34 × 34 px, `viewBox="0 0 34 34"`, radius 9 px (`rx="9"`), background `#063F32`, path ikon "A" stilisasi warna `#ffffff`. Gunakan sebagai `<img src="../komponent/logo-aibo.svg">` atau inline SVG.
- Gap logo ke wordmark: 10 px.
- **Wordmark "AIBO":** Inter 21 / 26, weight 700, `#141d28`, letter-spacing -0.8 px.
- **Divider vertikal:** 1 px `#dce7de`, memisahkan wordmark dan label.
- **Label "Workspace setup":** Inter 12 / 18, weight 500, `#535b64`. Gap dari divider 8 px (perkiraan).
- **Tombol Bantuan (kanan):** background `#ffffff`, border 1 px `#dce7de`, radius 8 px, padding vertikal 7 px, horizontal 8 px. Ikon lingkaran tanda tanya di kiri, gap ikon-teks 6 px. Teks "Bantuan": Inter 12 / 17, weight 600, `#141d28`. Posisi rata kanan, margin kanan 76 px.

### 5.2 Title & Heading (tinggi 157 px)

- Padding atas 20 px, kiri-kanan 76 px, gap antar baris 4 px.
- **Eyebrow:** dot 7 × 7 px `#057b96`, gap 6 px (perkiraan), teks "ONBOARDING WORKSPACE" Inter 10 / 15, weight 700, `#004964`, letter-spacing 1.5 px, uppercase.
- **H1:** "Business Setup & AI Auto-Configuration", Inter 37 / 46, weight 700, `#141d28`, letter-spacing -1.6 px.
- **Subtitle:** "Langkah awal agar AI AIBO memahami operasional tokomu dan membuat database otomatis", Inter 14 / 21, weight 400, `#535b64`.

### 5.3 Stepper (tinggi kartu 64 px, zona 83 px)

- **Kartu:** background `#ffffff`, border 1 px `#dce7de`, radius 12 px, padding horizontal 15 px, rata tengah vertikal.
- **Item stepper:** tinggi 46 px, radius 8 px, gap 10 px antar item. Setiap item terdiri dari lingkaran nomor, judul, dan subtitle.
- **Lingkaran nomor:** 30 × 30 px, radius penuh, angka Inter 12 / 16, weight 700.

| State | Background item | Lingkaran | Angka | Judul (13 / 17, 600) | Subtitle (10 / 14, 500) |
|---|---|---|---|---|---|
| **Aktif** (Step 1) | `#eff9f3`, 264 × 46, radius 8, padding horizontal 12 | `#04786a` | `#ffffff` | "Business Information" `#141d28` | "Informasi bisnis" `#004964` |
| **Belum aktif** (Step 2, 3) | transparan | `#e1f4e9` | `#004964` | "Business Data & Import", "AI Learning & Business Profiling" `#141d28` | "Sumber data", "Profiling otomatis" `#004964` |
| **Finished** (Step 4) | transparan | `#eef2ee` | `#535b64` | "Finished" `#535b64` | "Selesai" `#687970` |

- **Garis penghubung:** 1 px horizontal, posisi sejajar tengah lingkaran.
  - Step 1 → 2: `#bce5d0`
  - Step 2 → 3: `#bce5d0`
  - Step 3 → 4: `#dce7de`

### 5.4 Panel Asisten AI — Kolom Kiri (527 × 606 px)

Background `#ffffff`, border 1 px `#dce7de`, radius 14 px. Susunan vertikal: header gelap → label & bubble → info Universal DB → quick prompt chip → input chat.

**a. Header gelap (tinggi 147 px)**

- Background `#07383b`, padding vertikal 16 px, horizontal 19 px.
- **Dekorasi orbit:** 3–4 lingkaran konsentris, border 1 px `rgba(117,214,217,0.38)`, berpusat di sisi kanan. Di dalamnya ada sparkle besar putih di pusat dan 2–3 sparkle kecil.
- **Badge "PANDUAN INTERAKTIF":** background `#164a58`, border 1 px `#386771`, radius 5 px, padding horizontal 8 px (perkiraan), tinggi ±22 px (perkiraan). Teks Inter 9 / 13, weight 700, `#ffffff`, letter-spacing 1.1 px, uppercase.
- **Kotak avatar sparkle (46 × 46):** background `#164a58`, border 1 px `#386771`, radius 12 px, ikon sparkle outline putih di tengah.
- **Judul "AI AIBO Assistant":** Inter 19 / 24, weight 700, `#ffffff`. Gap dari avatar 12 px (perkiraan).
- **Status presence:** dot 6 × 6 px `#7dc5e4`, gap 6 px. Teks "Online · Siap membantu": Inter 11 / 15, weight 500, `#cfeddc`.

**b. Area chat (body panel)**

- Label baris atas (rata tengah vertikal): "ASISTEN ONBOARDING" (Inter 9 / 15, weight 700, `#004964`, letter-spacing 1 px, uppercase) dan "Baru saja" di kanan (Inter 10 / 15, weight 500, `#535b64`).
- **Bubble chat:** background `#f3f7f3`, border 1 px `#ebf1ec`, radius 10 px, padding 13 px. Teks Inter 13 / 21, weight 400, `#141d28`. Teks tebal inline pada: "Halo Keyy!", "Business Profiling", "struktur database otomatis". Isi: *"Halo Keyy! Mari siapkan AI AIBO sesuai kebutuhan bisnismu. AI akan melakukan Business Profiling & membuat struktur database otomatis secara instan agar pas dengan operasional tokomu."*
- **Kotak info Universal DB System:** background `#edfaf2`, border 1 px `#d1ebdd`, radius 8 px (perkiraan), padding 10 px (perkiraan). Kotak ikon database di kiri: background `#ddf3e6`, ±28 × 28 px, radius 6 px. Judul "Universal DB System:": Inter 12 / 16, weight 700, `#004964`. Deskripsi "AI otomatis mendesain tabel sesuai jenis usaha Anda.": Inter 11 / 16, weight 400, `#535b64`.
- **Quick prompt chip "Apa itu Business Profiling?":** ikon sparkle kecil `#004964` di kiri, gap ±6 px. Teks Inter 11 / 15, weight 500, `#314a53`. Background `#f4f8f5`, border 1 px `#dbe8de`, radius 8 px (perkiraan).
- **Input chat:** lebar penuh dikurangi padding, tinggi ±38 px (perkiraan), background `#ffffff`, border 1 px `#c9dace`, radius 8 px (perkiraan), padding horizontal 11 px (perkiraan). Placeholder "Tulis pertanyaan untuk AI AIBO…": Inter 12 / 17, weight 400, `#535b64`. Tombol kirim di kanan: ±26 × 26 px (perkiraan), background `#e3f5ea`, radius 6 px (perkiraan), ikon panah `#004964`.

### 5.5 Panel Form Utama — Kolom Kanan (1015 × 606 px)

Background `#ffffff`, border 1 px `#dce7de`, radius 14 px. Tiga blok bernomor disusun vertikal, dipisahkan garis 1 px `#dce7de`.

**Pola header section (01, 02, 03):**
- Kotak nomor: background `#e8f7ef`, radius 5 px, ukuran 24 × 22 px, gap 8 px ke judul. Teks Inter 10 / 14, weight 700, `#004964`.
- Judul section: Inter 16 / 22, weight 700, `#141d28`.

**a. 01 Business Information (grid 2 × 2)**

- Grid 2 kolom, 2 baris. Gap horizontal ±16 px (perkiraan), gap vertikal ±12 px (perkiraan).
- Gap label ke kotak input: **4 px**.
- **Label field:** Inter 12 / 16, weight 600, `#141d28`.
- **Kotak input / dropdown:** tinggi 38 px, padding horizontal 11 px, radius 7 px, background `#fcfdfc`, border 1 px `#dce7de`. Nilai: Inter 13 / 18, weight 500, `#141d28`. Dropdown: ikon chevron `#535b64` di kanan.
- Isi nilai: Nama Toko = "Kopi & Bakery" (input), Jenis Usaha = "F&B / Kafe & Bakery" (dropdown), Lama Bisnis = "1-2 Tahun" (dropdown), Jumlah Karyawan = "4 Orang" (dropdown).

**b. 02 Business Data (2 kartu opsi radio)**

- Judul section: **"Business Data"**.
- Dua kartu berdampingan, lebar sama 483 px, gap 12 px (perkiraan). Radius 9 px, border 1 px, padding vertikal 13 px, horizontal 11 px, gap internal 8 px.

**Kartu AKTIF — "Import Spreadsheet (.xlsx / .csv)":**
- Background `#f0faf4`, border 1 px `#77aec9`.
- Ikon dokumen `#004964`, gap 7 px ke judul.
- Radio terpilih: 15 × 15 px, border 1 px `#057b96`. Dot tengah 7 × 7 px `#057b96`.
- Deskripsi: "Unggah data penjualan 30 hari terakhir agar AI langsung melakukan Business Profiling."
- Baris file: tinggi 27 px, padding horizontal 8 px, background `#ffffff`, border 1 px `#bde2e0`, radius 5 px. Ikon dokumen 13 × 13 px `#004964`. Nama file "sales_30days.xlsx (32.4 KB)": weight 600, `#141d28`. Status "· Berhasil diunggah": weight 500, `#004964`. Ikon centang 14 × 14 px `#057b96` di kanan.

**Kartu TIDAK AKTIF — "Mulai Bisnis Baru":**
- Background `#ffffff`, border 1 px `#dce7de`, tinggi tetap 122 px.
- Ikon toko 16 × 16 px `#535b64`, gap 7 px ke judul.
- Radio tidak terpilih: 15 × 15 px, border 1 px `#b0bec0`, tanpa dot.
- Deskripsi: "Mulai dari awal, AI akan mempelajari bisnis bertahap lewat transaksi Kasir."

**c. 03 AI Learning & Business Profiling Status**

- Baris heading: kotak nomor "03", judul section, dan pill "Skema terdeteksi" di kanan (gap 9 px antar elemen).
  - Pill: background `#e8f7ef`, radius 12 px, padding vertikal 3 px, horizontal 8 px. Dot 6 × 6 px `#057b96`, teks Inter 10 / 14, weight 600, `#004964`.
- Kotak status: background `#f1f8f2`, border 1 px `#deebe0`, radius 8 px, padding vertikal 12 px, horizontal 10 px, gap 9 px.
  - Kotak ikon 25 × 25 px, background `#dff3e7`, radius 6 px, ikon sparkle `#004964`.
  - Teks utama "AI melakukan Business Profiling berdasarkan data transaksi 30 hari terakhir.": Inter 12 / 17, weight 500, `#141d28`.
  - Label "Skema tabel yang dibuat otomatis:": Inter 11 / 15, weight 400, `#535b64`.
  - Chip tabel: `products`, `ingredients_inventory`, `supplier_orders`, `sales_transactions`, `daily_briefing`. Border 1 px `#d9e8e7`, radius 4 px, teks Inter 10 / 14, weight 500, `#004964`, gap antar chip 5 px.

### 5.6 Footer (tinggi 92 px)

- Background `#ffffff`, padding horizontal 76 px, konten rata kiri-kanan dan rata tengah vertikal.
- Hairline di atas: 1 px `#dce7de`, lebar 1440 px.
- **Kiri:** ikon gembok 16 × 16 px `#004964`, gap 9 px. Teks "Data hanya digunakan untuk menyiapkan workspace ini.": Inter 12 / 18, weight 500, `#535b64`.
- **Kanan** (gap 12 px antar tombol, tinggi 42 px, radius 8 px, padding horizontal 15 px, gap ikon-teks 9 px):
  - **Tombol sekunder "Konsultasi via AI Chatbot":** background `#ffffff`, border 1 px `#bfd6c9`, ikon chat `#004964`, teks Inter 13 / 18, weight 600, `#004964`.
  - **Tombol primer "Generate AI Database & Mulai":** background `#04786a`, tanpa border, teks Inter 13 / 18, weight 600, `#ffffff`, ikon panah kanan putih.

---

## 6. Catatan Verifikasi & Rekomendasi

### 6.1 Sudah terverifikasi dari data desain

- Header, heading, stepper, panel asisten (header gelap, bubble, Universal DB, input chat), panel form (01, 02, 03), dan footer.
- Padding, radius, dan border pada kartu opsi, Section 03, dan footer.

### 6.2 Masih perkiraan (perlu dicek ulang di Figma)

- Ukuran ikon kecil di dalam chip, kartu, dan baris status (perkiraan 10–14 px).
- Dimensi chip "Apa itu Business Profiling?" dan tinggi input chat (±38 px).
- Dimensi tombol kirim input chat (±26 × 26 px).
- Posisi dan jarak lingkaran orbit di header gelap.
- Gap antar blok di panel asisten kiri (9–12 px).
- Nama font: `Inter` dan font monospace untuk chip tabel belum tercatat di data Figma.
- Lebar hairline header dan footer (data mencatat 1440 px, perlu konfirmasi vs lebar frame 1728 px).

### 6.3 Rekomendasi Implementasi

- **Font family:** tetapkan `Inter` sebagai token font di level root, konfirmasi di panel Figma. Untuk chip tabel gunakan fallback `ui-monospace, SFMono-Regular, Menlo, monospace`.
- **Token warna hijau:** bedakan penamaan `primary` (`#04786a`, tombol), `accent-teal` (`#004964`, teks & ikon), dan `surface-panel-dark` (`#07383b`, header asisten) agar tidak tertukar saat implementasi.
- **State interaksi (belum ada di frame):**
  - Input & dropdown: state focus dengan border `#057b96` dan ring tipis.
  - Kartu opsi: state hover dengan border `#77aec9`.
  - Tombol primer: hover lebih gelap dari `#04786a`, disabled opacity 40%.
  - Tombol sekunder & Bantuan: hover background `#f3f7f3`.
- **Responsif:** lihat Section 7 untuk spesifikasi lengkap breakpoint dan perilaku tiap zona.
- **Aksesibilitas:** cek kontras teks subtitle stepper (`#004964` di atas `#eff9f3`) dan "Selesai" (`#687970`) terhadap WCAG AA. Hindari teks di bawah 11 px pada implementasi nyata.

### 6.4 Checklist Sebelum Implementasi

- [ ] Konfirmasi font family dan fallback monospace di panel Figma.
- [ ] Cek ulang semua nilai bertanda "(perkiraan)" dengan inspeksi langsung pada node.
- [ ] Konfirmasi lebar hairline header dan footer (1440 px vs 1728 px).
- [ ] Pastikan semua warna border dan background sudah dinamai sebagai token.
- [ ] Tambahkan state focus, hover, dan disabled untuk input, dropdown, radio, kartu opsi, dan tombol.
- [ ] Uji kontras teks kecil dan status stepper.

---

*Akhir dokumen `setup.md` untuk frame `fitur-setup`.*

---

## 7. Responsive Design

Desain sumber adalah fixed 1728 px. Section ini mendefinisikan bagaimana setiap zona dan komponen beradaptasi di layar yang lebih kecil.

### 7.1 Breakpoint

| Nama | Range | Perilaku umum |
|---|---|---|
| `desktop` | ≥ 1280 px | Layout penuh sesuai desain Figma. Margin 76 px. |
| `tablet` | 768 px – 1279 px | 2 kolom konten di-collapse jadi 1 kolom. Margin turun ke 32 px. |
| `mobile` | < 768 px | Semua stack vertikal. Margin 16 px. Stepper jadi horizontal scroll. |

> Lebar minimum yang disarankan untuk pengalaman optimal: **360 px**.

---

### 7.2 Header

| Elemen | Desktop | Tablet | Mobile |
|---|---|---|---|
| Padding horizontal | 76 px | 32 px | 16 px |
| Wordmark "AIBO" | Tampil | Tampil | Tampil |
| Label "Workspace setup" | Tampil | Tampil | **Sembunyikan** |
| Divider vertikal | Tampil | Tampil | **Sembunyikan** |
| Tombol Bantuan | Label + ikon | Label + ikon | **Ikon saja** |

---

### 7.3 Title & Heading

| Elemen | Desktop | Tablet | Mobile |
|---|---|---|---|
| Padding horizontal | 76 px | 32 px | 16 px |
| H1 font size | 37 px | 28 px | 22 px |
| H1 line-height | 46 px | 36 px | 30 px |
| Subtitle font size | 14 px | 14 px | 13 px |

---

### 7.4 Stepper

| State | Desktop | Tablet | Mobile |
|---|---|---|---|
| Layout | Horizontal, 1 baris | Horizontal, 1 baris, teks subtitle disembunyikan | **Horizontal scroll** (overflow-x: auto), setiap item min-width 120 px |
| Padding horizontal kartu | 15 px | 12 px | 12 px |
| Garis penghubung | Tampil | Tampil | Tampil (ikut scroll) |
| Step subtitle | Tampil | **Sembunyikan** | **Sembunyikan** |

---

### 7.5 Konten 2 Kolom

| Elemen | Desktop | Tablet | Mobile |
|---|---|---|---|
| Layout | 2 kolom (527 + 1015 px) | **1 kolom, panel asisten di atas** | **1 kolom, panel asisten di atas** |
| Padding horizontal area | 76 px | 32 px | 16 px |
| Gap antar kolom | 24 px | — | — |
| Tinggi panel asisten | 606 px (fixed) | Auto | Auto |
| Tinggi panel form | 606 px (fixed) | Auto | Auto |

**Panel Asisten di tablet & mobile:**
- Header gelap tinggi turun ke 120 px.
- Dekorasi orbit disembunyikan di mobile (< 768 px) untuk performa.
- Body chat tetap tampil penuh; input chat tetap menempel di bawah panel.

**Panel Form di tablet & mobile:**
- Grid `01 Business Information` tetap 2 kolom di tablet, **jadi 1 kolom di mobile**.
- Kartu opsi `02 Business Data` tetap 2 kolom di tablet, **jadi 1 kolom (stack) di mobile**.
- Section `03` tidak berubah struktur, chip tabel bisa wrap.

---

### 7.6 Footer

| Elemen | Desktop | Tablet | Mobile |
|---|---|---|---|
| Layout | Horizontal (privasi kiri, tombol kanan) | Horizontal | **Vertikal stack** (tombol di atas, privasi di bawah) |
| Padding horizontal | 76 px | 32 px | 16 px |
| Tombol sekunder | Tampil penuh | Tampil penuh | **Lebar penuh** (`width: 100%`) |
| Tombol primer | Tampil penuh | Tampil penuh | **Lebar penuh** (`width: 100%`) |
| Tinggi footer | 92 px | 92 px | Auto (menyesuaikan isi) |

---

### 7.7 Typography Responsif

| Jenis | Desktop | Tablet | Mobile |
|---|---|---|---|
| H1 | 37 px / 46 px | 28 px / 36 px | 22 px / 30 px |
| Subtitle heading | 14 px / 21 px | 14 px / 21 px | 13 px / 20 px |
| Panel Title (asisten) | 19 px / 24 px | 17 px / 22 px | 16 px / 22 px |
| Section Title | 16 px / 22 px | 15 px / 21 px | 14 px / 20 px |
| Semua teks lain | Tetap | Tetap | Tetap (minimum 10 px) |

---

### 7.8 Tailwind Config Mapping

Saat diimplementasikan dengan Tailwind, breakpoint dan perubahan di atas dipetakan sebagai:

```js
// tailwind.config.js
screens: {
  'mobile': { 'max': '767px' },   // < 768px
  'tablet': { 'min': '768px', 'max': '1279px' },
  'desktop': { 'min': '1280px' },
}
```

Contoh penggunaan class:
```html
<!-- Kolom konten -->
<div class="desktop:flex desktop:gap-6 tablet:block mobile:block">
  <div class="desktop:w-[527px] tablet:w-full mobile:w-full"> <!-- Panel asisten --> </div>
  <div class="desktop:flex-1 tablet:w-full mobile:w-full"> <!-- Panel form --> </div>
</div>

<!-- H1 -->
<h1 class="desktop:text-[37px] tablet:text-[28px] mobile:text-[22px]">

<!-- Footer -->
<footer class="desktop:flex-row tablet:flex-row mobile:flex-col">
```

---

### 7.9 Checklist Responsif

- [ ] Header: sembunyikan label "Workspace setup" dan divider di mobile.
- [ ] Stepper: aktifkan horizontal scroll di mobile, sembunyikan subtitle step.
- [ ] Konten: stack 1 kolom di tablet dan mobile.
- [ ] Grid Business Information: 1 kolom di mobile.
- [ ] Kartu Business Data: stack vertikal di mobile.
- [ ] Chip tabel: pastikan bisa wrap, tidak overflow.
- [ ] Footer: stack vertikal di mobile, tombol lebar penuh.
- [ ] Dekorasi orbit: sembunyikan di mobile.
- [ ] Uji di 360 px, 768 px, 1024 px, 1280 px, dan 1728 px.
