---
name: ai-coo-onboarding-design
description: Panduan desain dan komponen UI untuk halaman onboarding AI COO (Business Setup & AI Auto-Configuration).
---

Sumber: Figma `TK5oS0Wh6JERszb7kE5ipi`, frame `fitur-setup` (`32:2`).

Aturan pakai:
- Salin teks, label, hex, dan ukuran persis seperti di bawah.
- **[FIGMA]** = nilai asli (berlaku untuk semua yang tidak diberi tanda).
- **[TURUNAN]** = tidak ada di Figma; usulan implementasi.
- Ukuran dalam px.

## 1. Overview & Layout Structure

**Tujuan:** onboarding toko: isi informasi bisnis, pilih sumber data, lihat hasil AI Business Profiling dan skema database, lalu generate workspace.

**Artboard:** 1728 × 1117, background `#FFFFFF`.

| Zona | y | Tinggi | Isi |
|---|---|---|---|
| Header (`top`) | 0 | 79 | Brand, tombol `Bantuan`, hairline di y=63 |
| Title (`heading`) | 79 | 157 | Eyebrow, H1, subtitle |
| Stepper (`progress`) | 236 | 83 | 4 langkah, kartu 1576 × 64 (offset atas 9.5) |
| Konten (`isi`) | 319 | 706 | Grid 2 kolom (offset atas 20), tinggi panel 606 |
| Footer (`action bar`) | 1025 | 92 | Privasi (kiri), 2 tombol (kanan) |

**Grid**

| Properti | Nilai |
|---|---|
| Margin halaman kiri/kanan | 76 |
| Lebar konten | 1576 |
| Kolom kiri (Asisten AI) | 527 |
| Gap kolom | 24 |
| Kolom kanan (Form) | 1015 |

Catatan frame asli:
- Panel kanan berakhir di x=1642, sedangkan stepper dan footer di x=1652. **[TURUNAN]** pakai `grid-template-columns: 527px minmax(0, 1fr)` agar tepi kanan rata.
- Hairline header/footer hanya 1440 dari 1728. **[TURUNAN]** buat selebar viewport.

**Posisi vertikal blok judul:** eyebrow y=20, H1 y=39, subtitle y=89 (jarak antar elemen 4).

## 2. Color Tokens

| Token | Hex | Penggunaan |
|---|---|---|
| `bg-page` / `surface` | `#FFFFFF` | Halaman, header, footer, panel, chip, input chat, tombol sekunder |
| `text-primary` | `#141D28` | H1, judul, label, body bubble, nilai input, wordmark, `Bantuan` |
| `text-secondary` | `#535B64` | Subtitle, caption, placeholder, `Workspace setup`, step 4, ikon chevron & lock |
| `text-muted` | `#687970` | Sublabel step belum aktif (`Selesai`) |
| `text-chip` | `#314A53` | Teks quick prompt chip |
| `text-accent` | `#004964` | Eyebrow, sublabel step, nomor section, judul info box, mono tag, tombol sekunder, ikon |
| `accent-marker` | `#057B96` | Titik eyebrow, radio terpilih, titik status `Skema terdeteksi` |
| `primary` | `#04786A` | Tombol primer, lingkaran step aktif |
| `brand-dark` | `#063F32` | Kotak logo |
| `masthead-bg` | `#07383B` | Header panel asisten |
| `masthead-chip-bg` | `#164A58` | Badge `PANDUAN INTERAKTIF`, avatar asisten |
| `masthead-chip-border` | `#386771` | Border badge & avatar asisten |
| `masthead-ring` | `#75D6D961` | Cincin orbit (alpha 38%) |
| `masthead-subtext` | `#CFEDDC` | `Online · Siap membantu` |
| `online-dot` | `#7DC5E4` | Titik online |
| `border` | `#DCE7DE` | Hairline, stepper, panel, input, divider, kartu nonaktif, konektor belum aktif |
| `connector-on` | `#BCE5D0` | Konektor stepper 1–2 dan 2–3 |
| `step-active-bg` | `#EFF9F3` | Latar step aktif |
| `step-pending-num-bg` | `#E1F4E9` | Lingkaran step 2 & 3 |
| `step-idle-num-bg` | `#EEF2EE` | Lingkaran step 4 |
| `badge-bg` | `#E8F7EF` | Nomor section, badge status |
| `bubble-bg` / `bubble-border` | `#F3F7F3` / `#EBF1EC` | Bubble chat |
| `info-bg` / `info-border` | `#EDFAF2` / `#D1EBDD` | Kotak Universal DB System |
| `info-icon-bg` | `#DDF3E6` | Kotak ikon database |
| `chip-bg` / `chip-border` | `#F4F8F5` / `#DBE8DE` | Quick prompt chip |
| `chat-input-border` | `#C9DACE` | Border input chat |
| `send-bg` | `#E3F5EA` | Tombol kirim |
| `field-bg` | `#FCFDFC` | Input & dropdown form |
| `card-selected-bg` / `card-selected-border` | `#F0FAF4` / `#77AEC9` | Kartu radio terpilih |
| `upload-border` | `#BDE2E0` | Baris file terunggah |
| `radio-border` | `#B0BEC0` | Radio tidak terpilih |
| `schema-bg` / `schema-border` | `#F1F8F2` / `#DEEBE0` | Kotak hasil profiling |
| `schema-icon-bg` | `#DFF3E7` | Ikon profiling |
| `table-chip-border` | `#D9E8E7` | Chip nama tabel |
| `btn-secondary-border` | `#BFD6C9` | Tombol `Konsultasi via AI Chatbot` |

```css
:root {
  --bg-page: #FFFFFF; --text-primary: #141D28; --text-secondary: #535B64;
  --text-muted: #687970; --text-chip: #314A53; --text-accent: #004964;
  --accent-marker: #057B96; --primary: #04786A; --brand-dark: #063F32;
  --masthead-bg: #07383B; --masthead-chip-bg: #164A58; --masthead-chip-border: #386771;
  --masthead-ring: #75D6D961; --masthead-subtext: #CFEDDC; --online-dot: #7DC5E4;
  --border: #DCE7DE; --connector-on: #BCE5D0; --step-active-bg: #EFF9F3;
  --step-pending-num-bg: #E1F4E9; --step-idle-num-bg: #EEF2EE; --badge-bg: #E8F7EF;
  --bubble-bg: #F3F7F3; --bubble-border: #EBF1EC; --info-bg: #EDFAF2;
  --info-border: #D1EBDD; --info-icon-bg: #DDF3E6; --chip-bg: #F4F8F5;
  --chip-border: #DBE8DE; --chat-input-border: #C9DACE; --send-bg: #E3F5EA;
  --field-bg: #FCFDFC; --card-selected-bg: #F0FAF4; --card-selected-border: #77AEC9;
  --upload-border: #BDE2E0; --radio-border: #B0BEC0; --schema-bg: #F1F8F2;
  --schema-border: #DEEBE0; --schema-icon-bg: #DFF3E7; --table-chip-border: #D9E8E7;
  --btn-secondary-border: #BFD6C9;
}
```

## 3. Typography

Font: **Inter** (400, 500, 600, 700) dan **IBM Plex Mono** (500, khusus nama tabel). Muat keduanya; fallback `sans-serif` dan `monospace`.

| Jenis | Font | Size / LH | Weight | Tracking | Warna |
|---|---|---|---|---|---|
| H1 | Inter | 37 / 46 | 700 | -1.6 | `#141D28` |
| Wordmark `AIBO` | Inter | 21 / 26 | 700 | -0.8 | `#141D28` |
| Nama asisten | Inter | 19 / 24 | 700 | 0 | `#FFFFFF` |
| Section Title | Inter | 16 / 22 | 700 | 0 | `#141D28` |
| Eyebrow | Inter | 10 / 15 | 700 | 1.5 | `#004964` |
| Subtitle | Inter | 14 / 21 | 400 | 0 | `#535B64` |
| Step title | Inter | 13 / 17 | 600 | 0 | `#141D28` (step 4: `#535B64`) |
| Step sublabel | Inter | 10 / 14 | 500 | 0 | `#004964` (step 4: `#687970`) |
| Step number | Inter | 12 / 16 | 700 | 0 | lihat Stepper |
| Label | Inter | 12 / 16 | 600 | 0 | `#141D28` |
| Nilai input | Inter | 13 / 18 | 500 | 0 | `#141D28` |
| Body (bubble) | Inter | 13 / 21 | 400 | 0 | `#141D28` |
| Judul kartu radio | Inter | 12 / 17 | 700 | 0 | `#141D28` |
| Deskripsi kartu | Inter | 12 / 17 | 400 | 0 | `#535B64` |
| Status profiling | Inter | 12 / 17 | 500 | 0 | `#141D28` |
| Info title | Inter | 12 / 16 | 700 | 0 | `#004964` |
| Caption | Inter | 11 / 16 | 400 | 0 | `#535B64` |
| Caption skema | Inter | 11 / 15 | 400 | 0 | `#535B64` |
| Nama file | Inter | 11 / 15 | 600 | 0 | `#141D28` |
| Status unggah | Inter | 11 / 15 | 500 | 0 | `#004964` |
| Button | Inter | 13 / 18 | 600 | 0 | putih / `#004964` |
| Tombol `Bantuan` | Inter | 12 / 17 | 600 | 0 | `#141D28` |
| Label header | Inter | 12 / 18 | 500 | 0 | `#535B64` |
| Privasi | Inter | 12 / 18 | 500 | 0 | `#535B64` |
| Placeholder chat | Inter | 12 / 17 | 400 | 0 | `#535B64` |
| Chip prompt | Inter | 11 / 15 | 500 | 0 | `#314A53` (`✦`: 600, `#004964`) |
| Presence | Inter | 11 / 15 | 500 | 0 | `#CFEDDC` |
| Badge masthead | Inter | 9 / 13 | 700 | 1.1 | `#FFFFFF` |
| Meta chat | Inter | 9 / 15 | 700 | 1 | `#004964` |
| Waktu chat | Inter | 10 / 15 | 500 | 0 | `#535B64` |
| Nomor section | Inter | 10 / 14 | 700 | 0 | `#004964` |
| Badge status | Inter | 10 / 14 | 600 | 0 | `#004964` |
| Mono tag | IBM Plex Mono | 10 / 14 | 500 | 0 | `#004964` |

## 4. Spacing, Radius & Borders

**Skala utama:** 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 76. Jangan dibulatkan ke kelipatan 4 (contoh Tailwind: `gap-[9px]`, `px-[11px]`).

| Radius | Elemen |
|---|---|
| 14 | Panel kiri & kanan |
| 12 | Stepper, avatar asisten, badge status |
| 10 | Bubble chat |
| 9 | Logo, kartu radio |
| 8 | Tombol, step aktif, info box, ikon database, input chat, tombol kirim, kotak skema |
| 7 | Input/dropdown, quick prompt chip |
| 6 | Ikon profiling |
| 5 | Badge masthead, nomor section, baris file |
| 4 | Chip tabel |
| penuh | Lingkaran step, radio, dot |

**Border:** selalu 1px solid, di dalam (`box-sizing: border-box`). Warna per elemen ada di tabel token.

**Shadow:** tidak ada di seluruh frame. **Gradient:** tidak ada.

## 5. Detail Komponen & State

### Header

```
[logo 34] 10 [AIBO] 10 [divider 1×20] 10 [Workspace setup]        [(?) Bantuan]
```

- Posisi: brand di x=76, y=22.5 (215 × 34). Tombol di x=1556, y=23.
- Logo: 34 × 34, `#063F32`, radius 9, glyph putih 20 × 17 di (7, 8.5).

```svg
<svg width="20" height="17" viewBox="8 9.5 20 17" fill="#fff" aria-hidden="true"><path d="M28 26.5H22.4444C22.4444 26.5 22.16 21.0485 19.5291 20.5992C17.9607 20.3313 16.6094 20.7139 15.6948 21.6392C14.3092 23.0408 14.25 26.5 14.25 26.5C14.25 26.5 14.1908 23.0407 12.8052 21.6392C11.4196 20.2376 8 20.1777 8 20.1777C8 20.1777 11.4196 20.1178 12.8052 18.7162C14.1908 17.3146 14.25 10.4835 14.25 10.4835C14.25 10.4835 14.3092 17.3146 15.6948 18.7162C16.5903 19.6221 17.33 19.8366 19.3436 19.8967C21.3572 19.9568 14.515 9.5 14.515 9.5H20.0706L28 26.5Z"/></svg>
```

- Tombol `Bantuan`: 96 × 33, padding-x 12, ikon help 16 (`#004964`), gap 7, border `#DCE7DE`, radius 8.

### Stepper

Kartu 1576 × 64, border `#DCE7DE`, radius 12, padding-x 16. Item tinggi 46, lingkaran 30 (inset kiri 12), gap ke teks 11, gap title–sublabel 1. Konektor 154 × 1 (fleksibel).

| # | Title | Sublabel | Lebar |
|---|---|---|---|
| 1 | `Business Information` | `Informasi bisnis` | 264 |
| 2 | `Business Data & Import` | `Sumber data` | 269 |
| 3 | `AI Learning & Business Profiling` | `Profiling otomatis` | 336 |
| 4 | `Finished` | `Selesai` | 213 |

| State | Latar item | Lingkaran | Angka | Title | Sublabel |
|---|---|---|---|---|---|
| Aktif (step 1) | `#EFF9F3` | `#04786A` | `#FFFFFF` | `#141D28` | `#004964` |
| Berikutnya (step 2, 3) | transparan | `#E1F4E9` | `#004964` | `#141D28` | `#004964` |
| Belum aktif (step 4) | transparan | `#EEF2EE` | `#535B64` | `#535B64` | `#687970` |
| Selesai **[TURUNAN]** | transparan | `#04786A` + ikon check putih | — | `#141D28` | `#004964` |

Konektor: 1→2 dan 2→3 `#BCE5D0`; 3→4 `#DCE7DE`.
**[TURUNAN]** Step aktif diberi `aria-current="step"`.

### Panel Asisten AI (kiri)

527 × 606, border `#DCE7DE`, radius 14, `overflow: hidden`.

**Masthead** (525 × 147, `#07383B`)
- Badge `PANDUAN INTERAKTIF`: posisi (19, 16), 154 × 23, `#164A58`, border `#386771`, radius 5, ikon spark 11, gap 6, padding-x 9.
- Identitas: posisi (19, 50). Avatar 46 (`#164A58`, border `#386771`, radius 12, spark 26), gap 11.
  - `AI AIBO Assistant`
  - dot 6 `#7DC5E4`, gap 6, `Online · Siap membantu`
- Dekorasi: 5 lingkaran sepusat di (361, 72), diameter 54, 86, 120, 154, 190; stroke 1px `#75D6D961`, terpotong tepi masthead.
- Spark putih: 34 di (344, 55); 12 di (386, 36); 12 di (305, 100).

**Percakapan** (525 × 457, padding 18 kiri/kanan, 16 atas, 17 bawah)
- Disusun `flex-col justify-between` (jarak antar blok 48.25).

1. Meta: `ASISTEN ONBOARDING` (kiri), `Baru saja` (kanan).
2. Bubble: 489 × 91, padding 14, `#F3F7F3`, border `#EBF1EC`, radius 10. Teks:
   > **Halo Keyy!** Mari siapkan AI AIBO sesuai kebutuhan bisnismu. AI akan melakukan **Business Profiling** & membuat **struktur database otomatis** secara instan agar pas dengan operasional tokomu.

   Bagian tebal terlihat di render; weight-nya tidak tersedia di metadata. **[TURUNAN]** gunakan 700.
3. Info box: 489 × 54, padding 11 × 10, `#EDFAF2`, border `#D1EBDD`, radius 8. Ikon database 16 dalam kotak 30 (`#DDF3E6`, radius 8), gap 9.
   - `Universal DB System:`
   - `AI otomatis mendesain tabel sesuai jenis usaha Anda.`
4. Chip: 178 × 29, padding 11 × 7, `#F4F8F5`, border `#DBE8DE`, radius 7. `✦`, gap 6, `Apa itu Business Profiling?`
5. Input chat: 489 × 42, border `#C9DACE`, radius 8, padding-left 11. Placeholder `Tulis pertanyaan untuk AI COO…`. Tombol kirim 28 × 28 (`#E3F5EA`, radius 8, ikon 15), inset kanan 11.

### Panel Form Utama (kanan)

1015 × 606, border `#DCE7DE`, radius 14, padding 20 atas, 21 kiri/kanan. Divider 1px `#DCE7DE`, jarak 11 di atas dan bawahnya.

**Section heading (semua section):** badge nomor 24 × 22 (`#E8F7EF`, radius 5), gap 9, Section Title. Jarak ke isi 11.

#### `01 Business Information`

Grid 2 × 2: kolom 480.5 (`1fr 1fr`), gap kolom 12, gap baris 9. Field: label 16, gap 4, kontrol 38. Kontrol: `#FCFDFC`, border `#DCE7DE`, radius 7, padding 10 × 12.

| Label | Tipe | Nilai |
|---|---|---|
| `Nama Toko` | input | `Kopi & Bakery` |
| `Jenis Usaha` | dropdown | `F&B / Kafe & Bakery` |
| `Lama Bisnis` | dropdown | `1-2 Tahun` |
| `Jumlah Karyawan` | dropdown | `4 Orang` |

Chevron 15, `#535B64`, inset kanan 12.

#### `02 Business Data`

Radio group, 2 kartu tinggi 122, gap 10 (kiri 483, kanan 480), padding 14 atas, 12 kiri/kanan, radius 9. Judul: ikon 16, gap 7, teks; radio 15 di kanan. Deskripsi di y=39.

| Properti | Terpilih | Tidak terpilih |
|---|---|---|
| Latar | `#F0FAF4` | `#FFFFFF` |
| Border | `#77AEC9` | `#DCE7DE` |
| Radio | putih, border `#057B96`, dot 7 `#057B96` | putih, border `#B0BEC0` |

- Kartu 1: `Import Spreadsheet (.xlsx / .csv)` — `Unggah data penjualan 30 hari terakhir agar AI langsung melakukan Business Profiling.`
- Kartu 2: `Mulai Bisnis Baru` — `Mulai dari awal, AI akan mempelajari bisnis bertahap lewat transaksi Kasir.`

**File terunggah** (hanya kartu 1, y=81): 459 × 27, putih, border `#BDE2E0`, radius 5, padding-x 9. Ikon sheet 13, gap 6, `sales_30days.xlsx (32.4 KB)`, gap 6, `- Berhasil diunggah`, ikon check 14 (`#057B96`) di kanan.

#### `03 AI Learning & Business Profiling Status`

- Badge kanan heading: 113 × 20, `#E8F7EF`, radius 12, padding-x 8, dot 6 `#057B96`, gap 6, `Skema terdeteksi`.
- Kotak: 973 × 90, `#F1F8F2`, border `#DEEBE0`, radius 8, padding 13 × 11.
- Ikon spark 15 dalam kotak 25 (`#DFF3E7`, radius 6), gap 9.
- Baris 1: `AI melakukan Business Profiling berdasarkan data transaksi 30 hari terakhir.`
- Baris 2 (gap 5): `Skema tabel yang dibuat otomatis:`
- Chip (gap 5 dari baris 2, antar chip 5): tinggi 22, padding 4 × 7, putih, border `#D9E8E7`, radius 4, mono.

```
products   ingredients_inventory   supplier_orders   sales_transactions   daily_briefing
```

### Footer Bar

Tinggi 92, putih, hairline atas 1px `#DCE7DE`.

- Kiri (x=76): ikon lock 16, gap 9, `Data hanya digunakan untuk menyiapkan workspace ini.`
- Kanan (berakhir x=1652, offset atas 25): 2 tombol, gap 12, tinggi 42, radius 8, ikon 17, gap 9.

| Tombol | Lebar | Padding-x | Latar | Border | Teks/ikon | Ikon |
|---|---|---|---|---|---|---|
| `Konsultasi via AI Chatbot` | 216 | 16 | `#FFFFFF` | `#BFD6C9` | `#004964` | chat (kiri) |
| `Generate AI Database & Mulai` | 243 | 15 | `#04786A` | — | `#FFFFFF` | panah (kanan) |

### State interaktif **[TURUNAN]**

Figma hanya memuat state default, step aktif, radio terpilih, file berhasil diunggah, dan skema terdeteksi.

| State | Aturan |
|---|---|
| Hover tombol primer | `filter: brightness(0.92)` |
| Hover tombol sekunder, chip, `Bantuan` | latar `#F4F8F5` |
| Focus-visible | `outline: 2px solid #057B96; outline-offset: 2px` |
| Disabled | `opacity: .5; cursor: not-allowed` |
| Loading tombol primer | spinner 17 menggantikan panah, tombol disabled, label tetap |
| Sebelum file diunggah | baris file diganti area unggah, border dashed `#BDE2E0` |

## 6. Responsive Guidelines

Seluruh bagian ini **[TURUNAN]** (Figma hanya berisi desktop 1728).

| Breakpoint | Aturan |
|---|---|
| ≥1280 | 2 kolom `minmax(360px, 527px) minmax(0, 1fr)`, gap 24, margin `clamp(32px, 4.4vw, 76px)`, form 2 × 2 |
| 768–1279 | 1 kolom: form di atas, asisten di bawah; margin 32; form tetap 2 × 2; kartu radio tetap 2 kolom |
| <768 | margin 16; form 1 kolom; kartu radio 1 kolom (tinggi auto); footer menumpuk, tombol `width: 100%`, primer di atas |

- Stepper: <1280 sublabel step nonaktif disembunyikan; <768 hanya lingkaran + konektor, title step aktif saja.
- H1: `clamp(26px, 4vw, 37px)`, line-height 1.24.
- Header <768: sembunyikan `Workspace setup` dan divider; `Bantuan` jadi ikon saja dengan `aria-label="Bantuan"`.
- Chip tabel: `flex-wrap: wrap`. Nama file: `truncate`.
- Target sentuh minimal 44 × 44 di mobile.
- Ganti tinggi tetap (606, 122, 90) menjadi `min-height` atau auto.
