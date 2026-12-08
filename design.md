# Design System & UI Guidelines — Animora

Dokumen ini menjadi acuan visual tunggal untuk tahap *build* antarmuka **Animora** menggunakan Tailwind CSS v4. Konsep desain mengacu langsung pada gaya minimalis **Product List Page** pada gambar referensi: **bersih, ringan, monokromatik dengan ruang bernapas yang nyaman, dan bebas dari elemen dekoratif yang memaksa**.

---

## 1. Prinsip Desain Utama

1. **Simple & Clean (Anti-Clutter)**:
   - Setiap elemen di layar harus punya fungsi jelas.
   - **Jangan memaksakan penambahan badge** (seperti badge *"Terlaris"*, *"Diskon %"*, *"Verified"*, *"Obat Resmi"*, rating bintang, atau penghitung stok) di atas gambar atau di dalam *product card* pada halaman katalog.
   - Informasi tambahan (seperti detail label dokter pada obat atau deskripsi lengkap) ditempatkan secara rapi di halaman detail produk, bukan menumpuk di kartu katalog.
2. **Container Seimbang (`max-w-[1280px]`) dengan Skala Paragraf Proporsional**:
   - Seluruh halaman utama menggunakan container terpusat yang proporsional (**`mx-auto w-full max-w-[1280px] px-6 sm:px-8 lg:px-12`**) agar nyaman dibaca tanpa terasa terlalu sempit atau terlalu melebar.
   - Ukuran teks paragraf disesuaikan agar seimbang dengan lebar container (`15px`–`16px` pada hero & intro, `13.5px`–`14px` pada deskripsi produk dan tautan footer).
   - **Navbar Fixed (`fixed top-0 inset-x-0 z-40 bg-white border-b border-[#E5E5E5]`)**: Bar navigasi menempel di atas saat halaman digulir, dan area `<main>` otomatis diberi `padding-top` sesuai tinggi navbar agar konten teratas tidak pernah tertutup.
   - **Footer Editorial & Wordmark Penuh (`bg-[#F3F3F3] text-[#111111]`)**: Footer memakai latar abu-abu lembut `#F3F3F3` agar jelas terpisah dari kanvas putih `#FFFFFF`, menampilkan ringkasan platform, tautan jelajah, pill peran ekosistem, dua aksi cepat (`AI Scan Foto` & `Konsultasi Pakar`), serta teks **`animora`** berukuran besar penuh dari kiri ke kanan di bagian bawah.
3. **Hierarki Visual Monokrom**:
   - Fokus warna ada pada kontras **Putih Bersih + Abu-abu Lembut + Hitam Solid**. Gambar produk hewan/perlengkapan menjadi warna alami satu-satunya di dalam grid.

---

## 2. Palet Warna & Token Tailwind v4

Berikut token warna yang disesuaikan persis dengan referensi gambar, siap dimasukkan ke blok `@theme` di `resources/css/app.css`:

| Peran Warna | Kode Hex | Penggunaan |
| :--- | :--- | :--- |
| **Page Canvas** | `#FFFFFF` | Latar belakang utama seluruh halaman website |
| **Image Box & Hero Surface** | `#EAECEF` | Latar kotak foto produk (`aspect-square`) dan kotak *hero banner* |
| **Input & Pill Surface** | `#F5F5F5` | Latar kotak *search bar* dan permukaan abu-abu halus |
| **Primary Ink / Active** | `#111111` | Teks judul, logo `animora`, tombol solid (`Show more`, harga aktif, ikon keranjang aktif, checkbox tercentang) |
| **Secondary Text** | `#737373` | Deskripsi 2 baris pada card, *breadcrumb* induk, jumlah item filter (`120`), teks navigasi sekunder |
| **Muted / Placeholder** | `#A3A3A3` | Placeholder `Search...`, angka skala harga |
| **Border / Hairline** | `#E5E5E5` | Garis tepi tipis `1px` pada pill kategori, tombol harga default, checkbox non-aktif, dan pemisah |
| **Wishlist Active Accent** | `#DC2626` | **Satu-satunya aksen warna** di katalog — hanya muncul saat ikon hati (favorit) dalam kondisi aktif/diklik |

### Referensi `@theme` untuk `resources/css/app.css`

```css
@theme {
    --font-sans: 'Plus Jakarta Sans', 'Instrument Sans', ui-sans-serif, system-ui, sans-serif;

    --color-canvas: #FFFFFF;
    --color-surface: #EAECEF;
    --color-surface-subtle: #F5F5F5;
    --color-ink: #111111;
    --color-ink-muted: #737373;
    --color-ink-subtle: #A3A3A3;
    --color-line: #E5E5E5;
    --color-heart: #DC2626;
}
```

---

## 3. Tipografi & Skala Ukuran

- **Font Family**: `Plus Jakarta Sans` (atau `Inter` / `Instrument Sans` yang sudah tersedia di template Laravel).
- **Skala Teks**:
  - **Brand Wordmark (`animora`)**: `20px`–`22px`, `font-bold`, `tracking-tight`, `#111111`.
  - **Page / Section Title** (`Animora Collection`): `18px`–`20px`, `font-semibold`, `#111111`.
  - **Hero Banner Heading**: `24px`–`28px`, `font-semibold`, `leading-tight`, `#111111`.
  - **Product Card Title**: `15px`–`16px`, `font-semibold`, `#111111`, `truncate` (1 baris).
  - **Product Card Description**: `12px`–`13px`, `font-normal`, `#737373`, `line-clamp-2`, `leading-relaxed`.
  - **Price Pill Text**: `12px`–`13px`, `font-medium`.
  - **Filter Label & Nav Link**: `12px`–`13px`, `font-medium` / `font-normal`.

---

## 4. Anatomi Box & Layout Halaman Katalog (Referensi Gambar)

Seluruh halaman berada di dalam wrapper utama:
```html
<div class="mx-auto w-full max-w-[1280px] px-6 sm:px-8 lg:px-12">
```

### 4.1. Header Fixed (2 Baris Ringkas)
- **Baris 1 (Top Utility Bar — tinggi `~64px`)**:
  - **Kiri**: Ikon menu hamburger minimalis (`20px`, `#111111`) untuk drawer navigasi/AI Scan/Portal Role.
  - **Tengah**: Wordmark `animora` (`#111111`).
  - **Kanan**: Link teks ringan (`AI Scan`, `Pakar`, `FAQ`) dalam `#737373` hover `#111111`, diikuti 3 ikon outline tipis (`18px`): Notifikasi (lonceng), Keranjang (tas belanja), dan Akun (lingkaran profil).
- **Baris 2 (Search & Quick Filter Bar — `pb-5`)**:
  - Susunan horizontal fleksibel dengan `gap-2.5` dan sudut membulat penuh (`rounded-full`):
  - **Dropdown Kategori**: Pill border `#E5E5E5`, teks `Semua Kategori` + chevron bawah (`px-4 py-2 text-xs`).
  - **Pill Cepat Kiri**: 2 pill ringan (`Terbaru`, `Obat Dokter`) dengan border `#E5E5E5` dan latar `#FFFFFF`.
  - **Search Bar Utama**: `flex-1`, latar `#F5F5F5`, `rounded-full`, placeholder `Search...` dengan ikon kaca pembesar di kanan (`px-4 py-2 text-xs`).
  - **Pill Cepat Kanan (Jenis Hewan)**: 3–4 pill ringkas (`Kucing`, `Anjing`, `Burung`, `Lainnya`) dengan gaya identik pill kiri (`rounded-full border border-[#E5E5E5]`).

### 4.2. Hero / Collection Banner
- **Box**: `rounded-2xl` (`16px`), tinggi kompak (`min-h-[170px] md:min-h-[200px]`), latar `#EAECEF`, tanpa border, tanpa shadow tebal.
- **Isi**:
  - **Kiri**: Foto bersih perlengkapan/hewan peliharaan yang menyatu lembut dengan latar abu-abu `#EAECEF`.
  - **Kanan**: Blok teks rata kiri dengan jarak nyaman (`p-8 md:p-10`):
    - Label kecil: `- Animora Care` (`11px`, `#737373`)
    - Judul: `Temukan Kebutuhan Terbaik untuk Sahabat Kecilmu` (`24px`, `font-semibold`, `#111111`)
    - Subjudul 2 baris: Deskripsi singkat tentang perlengkapan, obat berlabel dokter, dan AI Scan (`12px`, `#737373`).
  - *Catatan*: Tidak perlu menaruh banyak tombol warna-warni di dalam banner; jika ada aksi menuju AI Scan, cukup 1 teks/link sederhana atau tombol pill hitam minimalis.

### 4.3. Breadcrumb & Judul Halaman
- **Breadcrumb**: `Home > Animora Collection` (`11px`, `#A3A3A3`, bagian aktif `#737373`).
- **Judul Seksi**: `Animora Collection` (`18px`, `font-semibold`, `#111111`, `mt-1 mb-6`).

### 4.4. Konten Utama (Sidebar Filter + Grid Produk 3 Kolom)
- Struktur Grid: `grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-8` (sidebar ramping `200px` di kiri, area produk fleksibel di kanan).

#### A. Sidebar Filter Kiri (`w-[200px]`)
Setiap blok filter dipisahkan dengan jarak vertikal `space-y-6`:
1. **Header Blok**: Judul kategori di kiri (`12px font-semibold #111111`), tombol `Reset` di kanan (`11px #A3A3A3 hover:#111111`).
2. **Daftar Checkbox**:
   - Kotak checkbox kecil (`14px × 14px`, `rounded-[4px]`): tidak aktif = border `#D4D4D4` putih; aktif = latar solid `#111111` dengan centang putih.
   - Label teks (`12px #737373`, saat aktif `#111111 font-medium`) dan jumlah angka di kanan rata (`11px #A3A3A3`, misal `120`, `36`).
3. **Tombol `Show more`**:
   - Tombol pill penuh (`w-full rounded-full py-1.5 text-[11px] font-medium`): gaya default border `#E5E5E5` latar `#FFFFFF` atau saat ditekan/aktif solid `#111111` teks putih (sesuai variasi di foto referensi).
4. **Filter Harga (Range Slider)**:
   - Garis track tipis `2px` (`#E5E5E5` dasar, `#111111` rentang aktif) dengan titik slider bulat hitam `#111111` dan label nominal kecil di bawah (`10K`, `100K`, `500K`, `5.000K`).
5. **Kelompok Filter untuk Animora**:
   - **Kategori**: Makanan, Perlengkapan, Aksesoris, Obat Dokter
   - **Jenis Hewan**: Kucing, Anjing, Burung, Ikan, Hewan Kecil
   - **Tipe Toko / Brand**: Toko Resmi, Penjual Obat Terverifikasi, Brand Populer
   - **Harga**: Slider rentang harga

#### B. Grid Produk Kanan (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6`)
**Aturan Ketat Product Card (Persis Referensi Foto)**:
- **Container Card**: Latar `#FFFFFF`, padding minimal atau tanpa kotak border luar yang berat (hanya kotak gambar yang jelas membentuk grid rapi).
- **1. Box Gambar**:
  - `aspect-square w-full rounded-2xl bg-[#EAECEF] overflow-hidden`
  - Foto produk di tengah dengan proporsi rapi (`object-cover` atau `object-contain p-4`).
  - **Dilarang menaruh badge, label diskon, ikon verifikasi, atau teks apa pun di atas gambar**.
- **2. Judul Produk** (`mt-3`):
  - `text-[15px] font-semibold text-[#111111] truncate`
  - Contoh: `Royal Canin Indoor 2kg`, `Obat Tetes Mata Hewan`, `Kandang Lipat Minimalis`.
- **3. Deskripsi Singkat** (`mt-1`):
  - `text-[12px] text-[#737373] leading-relaxed line-clamp-2`
  - Untuk produk obat berlabel dokter, informasi ringkas seperti *"Obat tetes mata berlabel dokter untuk iritasi ringan."* cukup dituliskan alami pada deskripsi ini tanpa badge tambahan.
- **4. Baris Aksi Bawah** (`mt-3 flex items-center justify-between`):
  - **Kiri — Price Pill**:
    - Default: `px-3 py-1.5 rounded-lg border border-[#E5E5E5] bg-white text-[12px] font-medium text-[#111111]` (contoh: `Rp 150.000`).
    - Hover / Selected Card: `bg-[#111111] border-[#111111] text-white` (seperti kartu pertama `Rp 399.000` di foto).
  - **Kanan — Dua Ikon Aksi (`flex items-center gap-2`)**:
    - **Wishlist (Heart)**: Ikon outline `#737373`; saat aktif/di-wishlist berubah solid `#DC2626` (merah hati).
    - **Keranjang (Shopping Bag)**: Ikon outline dalam lingkaran atau tanpa latar (`#737373`); saat aktif/hover berubah lingkaran solid `#111111` dengan ikon tas putih (`w-7 h-7 rounded-full flex items-center justify-center`).

---

## 5. Konsistensi Halaman Lainnya di Animora

Agar seluruh platform tetap terasa satu kesatuan yang *simple & clean*, halaman di luar katalog mengikuti aturan box, margin `max-w-[1120px]`, dan warna yang sama:

1. **Halaman AI Agent Scan — Mora AI (`/ai-scan`)**:
   - Halaman penuh tersendiri bergaya ruang kerja AI minimalis dengan **sidebar kiri buka-tutup** (`Scan Baru`, navigasi ke Beranda/Katalog/Obat Dokter/Pakar, alat `Kamera Cepat`, dan `Riwayat Scan`), tombol **Kembali** yang selalu mudah diakses di bar atas maupun bawah sidebar, ikon maskot **Mora AI** di tengah, **3 kolom template kasus cepat** (`Scan Kulit & Bulu`, `Scan Mata & Telinga`, `Saran Perawatan & Obat`), serta kotak input bawah dengan fitur unggah foto, **analisis cepat lewat kamera**, pemilih jenis hewan, dan kartu hasil terstruktur berisi solusi awal + contoh produk rekomendasi.
2. **Halaman Autentikasi Terpisah (`/login`, `/admin/login`, `/register`)**:
   - Seluruh halaman login dan registrasi tampil penuh satu layar (`lg:h-[100dvh] lg:overflow-hidden`) **tanpa navbar maupun footer storefront** agar fokus dan tidak bergeser, dilengkapi tombol `Kembali ke Beranda`.
   - `/login` melayani `User`, `Penjual`, `Penjual Obat`, dan `Ahli Pakar`, sementara `/admin/login` memiliki URL dan panel gelap `#111111` terpisah.
   - `/register` memakai layout kartu 2 kolom yang sama dengan **3 tab langkah bertahap** (`1. Akun`, `2. Detail/Legalitas`, `3. Konfirmasi/Verifikasi`) tanpa opsi daftar Admin.
3. **Halaman Artikel & Edukasi (`/edukasi`) dan FAQ Home**:
   - Seksi FAQ ditempatkan di halaman Home tepat di atas footer dengan gaya akordeon monokrom minimalis berisi pertanyaan nyata seputar Mora AI, obat berlabel dokter, dan konsultasi pakar.
   - Halaman `/edukasi` menampilkan tata letak unggulan asimetris (1 kartu utama berlatar gelap + 3 kartu horizontal kanan), grid 3 kolom artikel terbaru dengan filter kategori (`Semua`, `Kesehatan`, `Nutrisi`, `Perawatan`), fitur `Buat Diskusi`, serta dialog pembaca artikel dengan ruang komentar diskusi dan tautan ke produk terkait.
4. **Halaman Detail Produk & Obat (`/products/{slug}`)**:
   - 2 kolom (`foto kotak abu-abu #EAECEF rounded-2xl` di kiri, info produk di kanan).
   - Khusus produk kategori **Obat Dokter**, tampilkan kotak info medis yang tenang (`rounded-xl bg-[#F5F5F5] p-4`) berisi keterangan: Penjual Obat Terverifikasi, Nomor/Foto Label Dokter, Dosis, dan Peringatan — disajikan sebagai teks terstruktur yang rapi, bukan banner warna mencolok.
5. **Halaman Ahli Pakar & Ruang Chat (`/experts`, `/consultations/{id}`)**:
   - Daftar pakar memakai card bersih dengan foto avatar `rounded-2xl bg-[#EAECEF]`, nama, spesialisasi 1 baris, deskripsi singkat 2 baris, serta dua aksi sejajar di bawah: pill tarif (`Rp 50.000`) dan tombol pill hitam `Chat` / `Hire`.
   - Ruang chat memakai gelembung pesan minimalis: pesan user `#111111` teks putih, pesan pakar `#F5F5F5` teks `#111111`.
6. **Dashboard Penjual (`/seller/dashboard`)**:
   - Tata letak 3 bagian penuh: rel navigasi vertikal gelap kiri (`w-[74px] bg-[#111111]`), area tengah (kartu sapaan + ilustrasi toko hewan, 3 kartu produk toko dengan kartu tengah disorot gelap `#111111`, serta grafik penjualan `Mingguan`/`Bulanan`), dan panel statistik kanan (`#F4F5F7`) berisi 3 metrik ringkas, pembeli terbaru, serta tombol tambah produk non-obat.
7. **Dashboard Penjual Obat, Pakar, & Admin**:
   - Memakai container proporsional, kartu statistik putih dengan border tipis `1px #E5E5E5` (`rounded-2xl`), tabel bersih tanpa garis vertikal berlebihan, dan status verifikasi memakai teks indikator sederhana (`Pending` / `Verified` / `Rejected`) tanpa warna neon atau dekorasi berlebihan.

---

## 6. Checklist Kepatuhan Saat Tahap Build

- [ ] Container utama menggunakan `mx-auto w-full max-w-[1280px] px-6 sm:px-8 lg:px-12`, navbar `position: fixed`, dan halaman `/login` terpisah URL dari `/admin/login`.
- [ ] Footer menggunakan warna pembeda `#F3F3F3` dengan kolom informatif di atas dan wordmark `animora` tebal penuh dari kiri ke kanan di bawah.
- [ ] Latar halaman `#FFFFFF`, latar kotak foto & banner `#EAECEF`, latar search bar `#F5F5F5`.
- [ ] Product card hanya berisi: Gambar (`rounded-2xl`), Judul (1 baris), Deskripsi (2 baris), Price Pill, Ikon Wishlist, dan Ikon Tas Belanja.
- [ ] **Tidak ada badge tambahan** di atas foto atau di dalam product card katalog.
- [ ] Hover/active state pada tombol harga dan tas belanja menggunakan warna solid `#111111`.
- [ ] Tampilan responsif rapi dari mobile (`1 kolom`), tablet (`2 kolom`), hingga desktop (`sidebar 200px + 3 kolom`).
