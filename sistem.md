# Sistem Arsitektur & Spesifikasi Aplikasi — Animora

## 1. Gambaran Umum

**Animora** adalah platform *e-commerce* dan layanan perawatan hewan peliharaan terpadu yang menghubungkan pemilik hewan dengan toko perlengkapan, penjual obat hewan terverifikasi, ahli pakar hewan, serta asisten **AI Agent** berbasis analisis foto.

Tujuan utama Animora adalah menyederhanakan perjalanan pemilik hewan dalam:
1. Membeli kebutuhan harian hewan (makanan, kandang, mainan, perlengkapan *grooming*, aksesoris).
2. Mengenali indikasi awal masalah kesehatan hewan melalui foto menggunakan **AI Agent**, lengkap dengan solusi penanganan awal dan rekomendasi produk yang relevan.
3. Mendapatkan obat hewan yang aman dan legal dari penjual terverifikasi yang memiliki **label dokter hewan**.
4. Berkonsultasi via *chat* atau melakukan *hire* (pemesanan jasa) kepada **ahli pakar khusus hewan peliharaan**.

---

## 2. Tech Stack (Sesuai Lingkungan Workspace)

Berdasarkan konfigurasi proyek pada `composer.json` dan `package.json`:
- **Backend Framework**: Laravel `^13.17` (PHP `^8.3`)
- **Frontend Styling & Build**: Tailwind CSS v4 (`@tailwindcss/vite` `^4.0.0`) + Vite `^8.0.0`
- **Database**: **Supabase (PostgreSQL 17)** melalui koneksi `pgsql` Supavisor Pooler (`ap-southeast-1`) dengan penerapan *Row Level Security (RLS)* pada schema `public`.
- **Autentikasi & OAuth**: Email/Password + **Login Google melalui Google Cloud Console (OAuth 2.0)** pada portal pengguna, penjual, penjual obat, dan ahli pakar (`/login`, `/register`), sementara `/admin/login` tetap memakai jalur terpisah khusus Administrator.
- **Integrasi AI Agent**: Multimodal Vision LLM API (menerima unggahan foto hewan + konteks gejala singkat, menghasilkan output terstruktur berisi indikasi awal, saran perawatan, tingkat urgensi, serta *query* rekomendasi produk/obat dari katalog Animora)
- **Real-time Communication (Chat Pakar)**: Laravel Reverb / WebSockets atau *polling* terstruktur pada modul konsultasi
- **Payment & Media Storage**: Payment Gateway lokal (Midtrans/Xendit) dan Storage publik/privat untuk foto produk, dokumen verifikasi, serta foto unggahan AI Scan.

---

## 3. Role Pengguna & Hak Akses (RBAC)

Animora memiliki **5 role** utama dengan pemisahan wewenang yang jelas demi keamanan transaksi dan keselamatan hewan (terutama pada peredaran obat):

| Role | Deskripsi | Hak Akses Utama | Batasan Penting |
| :--- | :--- | :--- | :--- |
| **User** (Pemilik Hewan) | Pengguna umum yang berbelanja, memakai AI Scan, dan berkonsultasi dengan pakar. | - Jelajah katalog, filter, pencarian, *wishlist*, keranjang, *checkout*<br>- Upload foto hewan ke **AI Agent** & melihat hasil analisis + rekomendasi produk<br>- Chat konsultasi & *hire* jasa **Ahli Pakar**<br>- Membagikan hasil AI Scan ke ruang chat pakar<br>- Melacak pesanan & memberi ulasan | Tidak dapat mengakses halaman penjual, verifikasi pakar, atau panel admin. |
| **Admin** | Pengelola platform, moderator katalog, dan verifikator legalitas. | - Verifikasi & *approval* akun **Penjual Obat** (cek izin usaha/apotek hewan & dokumen keabsahan)<br>- Validasi produk obat yang wajib menyertakan **label dokter**<br>- Verifikasi & *approval* **Ahli Pakar** (cek sertifikasi/STR/portofolio)<br>- Kelola kategori, jenis hewan, komplain/*dispute*, pencairan dana, dan moderasi konten/AI | Tidak bertindak sebagai dokter yang memberi diagnosis langsung di chat user. |
| **Penjual** (Perlengkapan, Aksesoris, Makanan) | Merchant umum yang menjual kebutuhan non-medis hewan. | - Kelola profil toko<br>- CRUD produk kategori makanan, perlengkapan, kandang, *grooming*, dan aksesoris<br>- Kelola stok, harga, dan varian<br>- Proses pesanan masuk & input resi pengiriman | **Dilarang/diblokir di level sistem** untuk membuat atau menjual produk pada kategori **Obat Hewan**. |
| **Penjual Obat** (Terverifikasi & Label Dokter) | Merchant khusus yang sudah lulus verifikasi Admin untuk menjual obat-obatan hewan. | - Semua fitur manajemen toko & pesanan<br>- CRUD produk **Obat Hewan** dengan input wajib: nomor izin/registrasi, **label dokter hewan**, indikasi, dosis anjuran, peringatan, dan jenis hewan target<br>- Menjual produk non-obat pendamping (opsional sesuai kebijakan) | Akun tidak aktif untuk berjualan obat sebelum berstatus `verified` oleh Admin; produk obat wajib lolos pengecekan kelengkapan label dokter. |
| **Ahli Pakar Hewan** | Dokter hewan, paramedis veteriner, atau spesialis perilaku/nutrisi hewan terverifikasi. | - Mengatur profil keahlian, spesialisasi hewan, jadwal tersedia, dan tarif (chat / hire)<br>- Menerima & membalas **konsultasi chat** dari User<br>- Menerima permintaan **hire/booking** pendampingan atau layanan khusus<br>- Melihat ringkasan foto & hasil **AI Agent** yang dibagikan User untuk ditinjau ulang secara profesional<br>- Merekomendasikan produk/obat berlabel dokter langsung ke chat User | Wajib terverifikasi Admin sebelum tampil di direktori pakar. |

---

## 4. Fitur Inti & Alur Kerja Sistem

### 4.1. E-Commerce Multi-Kategori & Multi-Vendor
1. **Katalog Terstruktur**:
   - Kategori utama: **Makanan Hewan**, **Perlengkapan & Kandang**, **Aksesoris**, dan **Obat Hewan (Label Dokter)**.
   - Filter berdasarkan: Kategori, Jenis Hewan (Kucing, Anjing, Burung, Ikan, Reptil, Hewan Kecil), Tipe Penjual / Brand, serta Rentang Harga.
2. **Pemisahan Keamanan Obat**:
   - Produk obat hanya muncul dari toko berstatus `verified_pharmacy` / `penjual_obat` yang telah disetujui Admin.
   - Pada halaman detail produk obat, sistem menampilkan informasi terstruktur: keterangan label dokter, komposisi/indikasi, aturan pakai, dan jenis hewan yang sesuai.
3. **Keranjang & Checkout**:
   - Mendukung belanja lintas toko dalam satu keranjang (dikelompokkan per toko untuk perhitungan ongkos kirim).
   - Status pesanan: `menunggu_pembayaran` -> `diproses` -> `dikirim` -> `selesai` / `dibatalkan`.

---

### 4.2. AI Agent Scan Penyakit Hewan (Foto -> Solusi -> Produk)
Alur kerja fitur unggulan Animora:
1. **Input User**:
   - User mengunggah foto area tubuh/kondisi hewan (misal: kulit kemerahan, bulu rontok, mata berair, telinga kotor, luka ringan) beserta isian singkat opsional (jenis hewan, perkiraan usia, keluhan singkat).
2. **Proses AI Agent**:
   - Backend memvalidasi gambar (ukuran, format aman) lalu mengirimkannya ke AI Vision Agent dengan *system prompt* terstruktur khusus kesehatan hewan.
   - AI Agent melakukan analisis visual dan mencocokkan kebutuhan penanganan dengan katalog produk Animora yang tersedia (baik makanan khusus, alat perawatan/perlengkapan, maupun obat berlabel dokter yang relevan).
3. **Output AI Agent**:
   - **Indikasi / Kemungkinan Kondisi**: Penjelasan ringan yang mudah dipahami pemilik hewan (bukan vonis medis mutlak).
   - **Tingkat Urgensi**: Indikator ringan (`Perawatan Mandiri`, `Pantau & Konsultasi`, atau `Segera ke Dokter Hewan`).
   - **Solusi & Langkah Awal**: Langkah pertolongan pertama atau perawatan harian di rumah.
   - **Contoh Rekomendasi Produk**: Daftar produk nyata dari database Animora (perlengkapan kebersihan, pakan sensitif, atau obat berlabel dokter dari Penjual Obat terverifikasi) yang bisa langsung diklik ke halaman produk atau dimasukkan ke keranjang.
   - **Aksi Lanjutan**: Tombol cepat untuk **"Konsultasikan Hasil Ini ke Ahli Pakar"** (otomatis melampirkan foto & ringkasan AI ke sesi chat pakar).
4. **Disclaimer Medis Wajib**:
   - Setiap hasil AI wajib menyertakan catatan ringkas bahwa analisis AI bersifat skrining awal dan tidak menggantikan pemeriksaan fisik dokter hewan.

---

### 4.3. Konsultasi Chat & Hire Ahli Pakar Hewan
Animora membedakan dua mode interaksi dengan Ahli Pakar:
1. **Konsultasi Chat**:
   - User memilih Ahli Pakar berdasarkan spesialisasi (misal: Dokter Hewan Umum, Spesialis Kucing/Anjing, Nutrisi, Pelatihan/Perilaku).
   - Sesi chat mendukung pengiriman teks, foto hewan, ringkasan hasil **AI Scan**, serta kartu rekomendasi produk dari pakar.
2. **Hire Pakar (Pemesanan Layanan / Pendampingan)**:
   - User dapat mengajukan pemesanan jasa pakar (misal: pendampingan perawatan hewan sakit, konsultasi nutrisi terprogram, kunjungan/sesi privat terjadwal).
   - Alur status: `pengajuan` -> `disetujui_pakar` -> `pembayaran` -> `berjalan` -> `selesai`.

---

### 4.4. Sistem Verifikasi Penjual Obat & Ahli Pakar (Admin)
1. **Onboarding Penjual Obat**:
   - Mendaftar dengan memilih role Penjual Obat -> mengunggah dokumen izin usaha/klinik/apotek hewan & bukti kerja sama/pengawasan dokter hewan.
   - Status awal `pending`. Selama `pending`, toko tidak bisa mempublikasikan produk obat.
   - Admin meninjau dokumen -> `approved` atau `rejected` (dengan alasan penolakan).
   - Setiap produk obat yang dibuat Penjual Obat wajib mengunggah foto kemasan yang memperlihatkan **label dokter** / keterangan resmi untuk divalidasi Admin.
2. **Onboarding Ahli Pakar**:
   - Mengunggah ijazah/STR/sertifikat keahlian, pengalaman praktik, dan tarif layanan.
   - Admin memverifikasi sebelum profil pakar muncul di halaman pencarian pakar.

---

## 5. Rancangan Entitas Database Utama

Berikut entitas inti yang direkomendasikan untuk tahap implementasi migrasi Laravel:

1. **`users`**: `id`, `name`, `email`, `password` (nullable untuk akun Google), `google_id` (unique nullable), `auth_provider` (`email`, `google`), `role` (`user`, `admin`, `seller`, `medicine_seller`, `expert`), `avatar`, `phone`, `created_at`.
2. **`stores`**: `id`, `user_id`, `name`, `slug`, `type` (`general`, `medicine`), `verification_status` (`pending`, `verified`, `rejected`), `verification_document_path`, `verified_by`, `verified_at`, `city`.
3. **`expert_profiles`**: `id`, `user_id`, `specialty`, `pet_focus`, `bio`, `license_number`, `certificate_path`, `verification_status`, `chat_rate`, `hire_rate`, `is_available`.
4. **`categories` & `pet_types`**: Pengelompokan kategori barang (Makanan, Perlengkapan, Aksesoris, Obat Dokter) dan jenis hewan.
5. **`products`**: `id`, `store_id`, `category_id`, `pet_type_id`, `name`, `slug`, `short_description`, `description`, `price`, `stock`, `image_path`, `is_medicine` (boolean), `is_active`.
6. **`medicine_details`** (relasi 1-to-1 untuk produk obat): `id`, `product_id`, `doctor_label_number`, `doctor_label_image_path`, `active_ingredients`, `dosage_instruction`, `warnings`, `approval_status` (`pending`, `approved`, `rejected`).
7. **`ai_diagnoses`**: `id`, `user_id`, `pet_type`, `image_path`, `user_notes`, `ai_summary`, `urgency_level`, `recommended_solutions` (JSON), `recommended_product_ids` (JSON), `created_at`.
8. **`consultations` & `consultation_messages`**: `id`, `user_id`, `expert_id`, `type` (`chat`, `hire`), `ai_diagnosis_id` (nullable), `status`, `fee`, `schedule_at`, `ended_at` + tabel pesan (`sender_id`, `message`, `attachment_path`, `recommended_product_id`).
9. **`orders`, `order_items`, `wishlists`, `carts`**: Entitas standar transaksi *e-commerce* multi-toko.

---

## 6. Struktur Halaman Utama (Sitemap Ringkas)

- **Publik & User**:
  - `/` — Beranda & Katalog Produk (layout grid bersih sesuai `design.md`)
  - `/products/{slug}` — Detail Produk / Detail Obat Berlabel Dokter
  - `/ai-scan` — Halaman Unggah Foto Hewan & Hasil Analisis AI Agent + Rekomendasi Produk
  - `/experts` — Direktori Ahli Pakar (filter spesialisasi, pilih Chat atau Hire)
  - `/consultations/{id}` — Ruang Chat Konsultasi & Status Hire
  - `/cart` & `/checkout` — Keranjang & Pembayaran
  - `/orders` — Riwayat Pesanan & Riwayat AI Scan
- **Panel Penjual & Penjual Obat**:
  - `/seller/dashboard` — Ringkasan Pesanan & Status Verifikasi Toko
  - `/seller/products` — Manajemen Produk (khusus Penjual Obat memiliki form tambahan detail Label Dokter)
  - `/seller/orders` — Proses Pesanan & Pengiriman
- **Panel Ahli Pakar**:
  - `/expert/dashboard` — Antrean Chat Konsultasi & Permintaan Hire
  - `/expert/profile` — Pengaturan Tarif, Jadwal, dan Sertifikasi
- **Panel Admin**:
  - `/admin/verifications` — Antrean Verifikasi Penjual Obat, Produk Label Dokter, dan Ahli Pakar
  - `/admin/catalog` — Kelola Kategori, Jenis Hewan, & Moderasi Produk
  - `/admin/transactions` — Monitoring Pesanan & Penyelesaian Kendala

---

## 7. Kebutuhan Non-Fungsional & Keamanan

1. **Otorisasi Ketat Berbasis Middleware & Policy Laravel**:
   - `StorePolicy` & `ProductPolicy` memastikan *Penjual* biasa tidak pernah bisa mengirim request pembuatan produk dengan `is_medicine = true` atau memilih kategori obat.
   - `MedicineSellerMiddleware` memblokir publikasi produk obat jika `verification_status !== 'verified'`.
2. **Privasi Foto & Data Konsultasi**:
   - Foto unggahan AI Scan dan chat konsultasi disimpan secara aman dan hanya dapat diakses oleh User pemilik serta Ahli Pakar yang diberi izin pada sesi tersebut.
3. **Resiliensi AI Agent**:
   - Jika API AI mengalami *timeout* atau gambar buram/tidak valid, sistem mengembalikan pesan error yang jelas dan menyarankan foto ulang dengan pencahayaan cukup atau langsung menghubungi Ahli Pakar.
