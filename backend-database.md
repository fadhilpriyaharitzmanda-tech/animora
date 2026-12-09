# Rancangan Arsitektur Backend & Relasi Database — Animora

Dokumen ini merupakan cetak biru teknis (*blueprint*) untuk pengembangan backend **Laravel 13** (`backend/`) dan skema relasi database relasional **Animora** berdasarkan spesifikasi pada [sistem.md](file:///d:/my%20projek%20coding/animora/sistem.md), panduan antarmuka [design.md](file:///d:/my%20projek%20coding/animora/design.md), serta kontrak data yang telah berjalan pada antarmuka React (`frontend/`).

---

## 1. Kondisi Awal & Tujuan Arsitektur

### 1.1. Kondisi Codebase & Infrastruktur Target
Berdasarkan pengecekan pada direktori `backend/` dan proyek cloud:
- **Framework & Runtime**: Laravel `^13.17` di atas PHP `^8.3` (`backend/composer.json`).
- **Database Target (Supabase)**: Proyek **Supabase `animora`** (`ref: jhlhxioqbosqwrswmfsn`, region `ap-southeast-1`, **PostgreSQL 17**) terkonfigurasi pada `backend/.env` dan `backend/config/database.php` (`DB_CONNECTION=pgsql`, `DB_SSLMODE=require`).
- **Autentikasi Target**: Email/Password + **Google OAuth 2.0 via Google Cloud Console** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`) pada `backend/config/services.php`.
- **API Saat Ini**: `backend/routes/api.php` saat ini masih menyediakan endpoint pratinjau/stub pada `AuthController` (`/login`, `/register`, `/admin/login`) dan `CatalogController` (`/health`, `/products`, `/products/{slug}`, `/experts`, `/ai-scan`, `/articles/{slug}/comments`) menggunakan data statis (*starter dataset*).

### 1.2. Prinsip Desain Backend Target & Standar Supabase PostgreSQL
1. **API-First untuk SPA Terpisah**: Backend bertindak sebagai REST API murni (`/api/*`) yang melayani aplikasi React (`frontend/src/services/api.js`) menggunakan autentikasi token (**Laravel Sanctum** atau *hashed Bearer API token* pada `api_tokens`).
2. **Standar Koneksi Supabase Supavisor Pooler**:
   - **Session Mode (`port 5432`)**: Digunakan untuk `php artisan migrate`, transaksi jangka pendek dengan *advisory lock*, dan *prepared statements* standar.
   - **Transaction Mode (`port 6543`)**: Digunakan untuk trafik API produksi berskala besar dengan mengaktifkan `DB_PGSQL_EMULATE_PREPARES=true` (`\PDO::ATTR_EMULATE_PREPARES => true` pada `config/database.php`) agar *prepared statements* tidak bentrok antar koneksi pooler.
3. **Konvensi Skema & Keamanan Supabase PostgreSQL**:
   - Gunakan identifier `snake_case` huruf kecil seluruhnya, primary key `bigint`, timestamp `timestamptz` (`$table->timestampsTz()`), kolom JSON sebagai `jsonb` bila butuh indeks GIN, serta **wajib membuat index pada seluruh kolom foreign key** (PostgreSQL tidak mengindeks FK secara otomatis).
   - **Row Level Security (RLS) pada Schema `public`**: Aktifkan `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` pada seluruh tabel di schema `public` agar kunci publik Supabase (`sb_publishable_...` / `anon`) tidak pernah bisa membaca data sensitif melalui Data API (PostgREST), sementara koneksi backend Laravel mengakses PostgreSQL melalui akun server terkontrol.
4. **Google Cloud Console OAuth 2.0 (Non-Admin Only)**: Login Google menautkan `google_id` pada tabel `users`, memvalidasi `email_verified === true` dari Google, dan **diblokir untuk role `admin`** (portal `/admin/login` tetap wajib kredensial internal).
5. **Pemisahan Ketat Peredaran Obat (`Zero-Trust Medicine Guard`)**: Penjual umum tidak dapat menyisipkan produk obat lewat manipulasi *payload* API karena validasi berlapis diterapkan pada *Middleware*, *FormRequest*, *Policy*, dan *Database Constraint*.
6. **Konsistensi Nominal Mata Uang**: Seluruh nominal Rupiah disimpan sebagai `bigint` (`unsignedBigInteger` / `BIGINT CHECK >= 0` di Postgres) dalam satuan Rupiah bulat untuk menghindari galat pembulatan *floating-point*.
7. **Snapshot Data Transaksi**: Item pesanan menyimpan *snapshot* nama dan harga produk saat *checkout* agar histori transaksi tetap akurat meskipun penjual mengubah harga atau menonaktifkan produk di masa depan.
8. **Privasi Media Medis & Dokumen Legalitas**: Dokumen izin apotek, STRV pakar, foto unggahan AI Scan, dan lampiran foto konsultasi disimpan di *disk* privat (`local` / Supabase Storage bucket *private*), bukan di `public/storage`, dan hanya diakses melalui URL bertanda tangan (*signed URL*) yang lolos pemeriksaan *Policy*.

---

## 2. Arsitektur Layer Backend (`backend/app/`)

Mengikuti konvensi Laravel 13 dan panduan `laravel-best-practices`, struktur komponen backend disusun sebagai berikut:

| Layer | Lokasi | Tanggung Jawab Utama |
| :--- | :--- | :--- |
| **Routes** | `routes/api.php`, `routes/channels.php` | Pengelompokan route publik, terautentikasi (`auth:sanctum`), per-role (`role:...`), dan *broadcasting channel* konsultasi real-time. |
| **Middleware** | `app/Http/Middleware/` | - `EnsureUserRole`: Memvalidasi 1 atau beberapa role di `users.role`.<br>- `EnsureVerifiedMedicineSeller`: Memblokir akses endpoint manajemen obat jika `stores.type !== 'medicine'` atau `verification_status !== 'verified'`.<br>- `EnsureVerifiedExpert`: Memblokir penerimaan chat/hire jika `expert_profiles.verification_status !== 'verified'`. |
| **Form Requests** | `app/Http/Requests/` | Validasi *input*, validasi MIME/ukuran berkas unggahan (`mimes:jpg,jpeg,png,webp,pdf`), serta otorisasi awal berbasis *Policy*. |
| **Controllers** | `app/Http/Controllers/Api/` | Tetap tipis (*thin controller*): menerima *validated request*, memanggil *Gate/Policy* dan *Action/Service*, lalu mengembalikan **Eloquent API Resource**. |
| **Actions & Services** | `app/Actions/`, `app/Services/` | Logika bisnis kompleks & integrasi eksternal:<br>- `CreateMultiStoreOrderAction`: transaksi DB + `lockForUpdate()` stok + pemecahan pesanan per toko.<br>- `AiVisionService`: kontrak & integrasi Multimodal Vision LLM API dengan *timeout*, *retry*, dan pemetaan ke produk katalog.<br>- `PaymentGatewayService`: kontrak Midtrans/Xendit + verifikasi *signature webhook*.<br>- `VerificationAuditService`: pencatatan riwayat approval/penolakan Admin. |
| **Policies** | `app/Policies/` | `StorePolicy`, `ProductPolicy`, `OrderPolicy`, `AiDiagnosisPolicy`, `ConsultationPolicy`, `EducationArticlePolicy`. |
| **Enums** | `app/Enums/` | Enum PHP 8.3 dengan key *TitleCase*: `UserRole`, `StoreType`, `VerificationStatus`, `ApprovalStatus`, `OrderStatus`, `ConsultationType`, `ConsultationStatus`, `AiUrgencyLevel`, `PaymentMethod`, `PaymentStatus`. |
| **Resources** | `app/Http/Resources/` | Transformasi JSON konsisten (`camelCase` atau sesuai kontrak `frontend/src/services/api.js`) sekaligus mencegah N+1 dengan `$this->whenLoaded()`. |
| **Events & Jobs** | `app/Events/`, `app/Jobs/` | - `ConsultationMessageSent` (*ShouldBroadcast* via Laravel Reverb/WebSocket).<br>- `ProcessAiDiagnosisJob` (opsional asinkron) & `SendPlatformNotificationJob`. |

---

## 3. Diagram Relasi Database (ERD)

Diagram berikut menggambarkan seluruh entitas inti dari [sistem.md](file:///d:/my%20projek%20coding/animora/sistem.md) beserta tabel pendukung untuk alur *multi-store checkout*, ulasan, verifikasi Admin, dan modul edukasi komunitas.

```mermaid
erDiagram
    users ||--o{ user_addresses : "memiliki alamat"
    users ||--o| stores : "memiliki 1 toko"
    users ||--o| expert_profiles : "memiliki 1 profil pakar"
    users ||--o| carts : "memiliki 1 keranjang"
    users ||--o{ wishlists : "menyimpan favorit"
    users ||--o{ orders : "membuat checkout"
    users ||--o{ ai_diagnoses : "melakukan scan"
    users ||--o{ consultations : "mengajukan konsultasi"
    users ||--o{ consultation_messages : "mengirim pesan"
    users ||--o{ product_reviews : "memberi ulasan produk"
    users ||--o{ expert_reviews : "memberi ulasan pakar"
    users ||--o{ education_articles : "menulis artikel/diskusi"
    users ||--o{ article_comments : "berkomentar"
    users ||--o{ verification_logs : "memverifikasi (admin)"

    stores ||--o{ products : "menjual"
    stores ||--o{ store_orders : "menerima sub-pesanan"
    stores ||--o{ store_payouts : "menerima pencairan"

    categories ||--o{ products : "mengelompokkan"
    pet_types ||--o{ products : "menargetkan hewan"
    pet_types ||--o{ ai_diagnoses : "konteks jenis hewan"
    pet_types ||--o{ education_articles : "topik hewan"

    products ||--o| medicine_details : "detail label dokter (obat)"
    products ||--o{ cart_items : "masuk keranjang"
    products ||--o{ wishlists : "di-wishlist"
    products ||--o{ order_items : "dibeli dalam"
    products ||--o{ product_reviews : "diulas pada"
    products ||--o{ consultation_messages : "direkomendasikan di chat"

    expert_profiles ||--o{ expert_pet_types : "menangani jenis hewan"
    pet_types ||--o{ expert_pet_types : "ditangani pakar"
    expert_profiles ||--o{ consultations : "menerima sesi"
    expert_profiles ||--o{ expert_reviews : "dinilai pada"

    carts ||--o{ cart_items : "berisi item"
    promo_codes ||--o{ orders : "diterapkan pada"
    orders ||--o{ store_orders : "dipecah per toko"
    store_orders ||--o{ order_items : "berisi item toko"
    store_orders ||--o{ order_disputes : "memiliki komplain"

    ai_diagnoses ||--o{ ai_diagnosis_products : "merekomendasikan"
    products ||--o{ ai_diagnosis_products : "direkomendasikan oleh"
    ai_diagnoses ||--o{ consultations : "dilampirkan ke sesi"

    consultations ||--o{ consultation_messages : "berisi pesan"
    consultations ||--o| expert_reviews : "diulas setelah selesai"

    education_articles ||--o{ article_comments : "memiliki diskusi"
    education_articles ||--o{ article_products : "menautkan produk"
    products ||--o{ article_products : "ditautkan di artikel"
```

---

## 4. Rancangan Skema Tabel Database Lengkap

Seluruh tabel menggunakan `bigIncrements` (`id`) dan `timestamps()` standar Laravel kecuali disebutkan khusus (seperti `notifications` yang menggunakan UUID bawaan Laravel).

### 4.1. Domain Pengguna, Autentikasi & Alamat

#### 1. `users`
Menyimpan seluruh akun dengan 5 role utama (`user`, `admin`, `seller`, `medicine_seller`, `expert`).

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint` PK | Primary key (`generated by default as identity`) |
| `name` | `text` / `varchar(120)` | Nama lengkap pengguna |
| `email` | `varchar(150)` UNIQUE | Email login unik |
| `email_verified_at` | `timestamptz` NULL | Waktu verifikasi email (otomatis terisi saat login Google terverifikasi) |
| `password` | `string` NULL | Hash bcrypt/argon2 (`nullable` bagi pengguna yang mendaftar lewat Google) |
| `google_id` | `varchar(120)` UNIQUE NULL | Sub ID unik akun Google Cloud Console OAuth |
| `auth_provider` | `varchar(20)` | `email` atau `google` (default: `email`) |
| `google_avatar_url` | `text` NULL | URL foto profil bawaan Google jika belum unggah avatar sendiri |
| `role` | `varchar(30)` INDEX | `user`, `admin`, `seller`, `medicine_seller`, `expert` (default: `user`) |
| `avatar_path` | `varchar(255)` NULL | Path foto profil unggahan |
| `phone` | `varchar(30)` NULL | Nomor telepon aktif |
| `city` | `varchar(80)` NULL | Kota domisili |
| `pet_focus` | `varchar(50)` NULL | Hewan peliharaan utama (saat registrasi User) |
| `is_active` | `boolean` | Status aktif akun (default: `true`) |
| `remember_token` | `varchar(100)` NULL | Token sesi remember me |
| `created_at`, `updated_at` | `timestamptz` | Timestamp dengan zona waktu (`timestampsTz()`) |
| `deleted_at` | `timestamptz` NULL | `SoftDeletes` |

> **Tabel Auth Pendukung**: `personal_access_tokens` (atau `api_tokens` dengan hash SHA-256) untuk token Bearer SPA, serta `password_reset_tokens` dan `sessions` yang sudah ada di migrasi awal.
> **Catatan PostgreSQL**: Pada seluruh tabel di bawah, kolom `timestamp` menggunakan `timestamptz` (`$table->timestampsTz()`), kolom `json` disarankan menggunakan `$table->jsonb()`, dan seluruh kolom FK wajib memiliki index eksplisit (`->index()`).

#### 2. `user_addresses`
Menyimpan buku alamat pengiriman milik User yang dapat disimpan langsung saat proses *checkout*.

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `user_id` | `bigint unsigned` FK | `-> users.id` (`cascadeOnDelete`) |
| `recipient_name` | `string(120)` | Nama penerima paket |
| `phone` | `string(30)` | Nomor HP penerima |
| `address_line_1` | `string(255)` | Alamat utama |
| `address_line_2` | `string(255)` NULL | Patokan / detail tambahan |
| `city` | `string(80)` | Kota/Kabupaten |
| `province` | `string(80)` | Provinsi |
| `postal_code` | `string(15)` | Kode pos |
| `is_default` | `boolean` | Alamat utama (default: `false`) |
| `created_at`, `updated_at` | `timestamp` | Timestamp |

---

### 4.2. Domain Toko, Legalitas Penjual Obat & Profil Ahli Pakar

#### 3. `stores`
Menyimpan profil toko untuk role `seller` (`type = general`) dan `medicine_seller` (`type = medicine`).

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `user_id` | `bigint unsigned` FK UNIQUE | `-> users.id` (`cascadeOnDelete`), 1 merchant memiliki 1 toko |
| `name` | `string(120)` | Nama toko / apotek hewan |
| `slug` | `string(140)` UNIQUE | Slug URL toko |
| `type` | `string(20)` | `general` atau `medicine` |
| `city` | `string(80)` | Kota lokasi toko |
| `main_category` | `string(60)` NULL | Fokus kategori utama (saat onboarding penjual umum) |
| `license_number` | `string(100)` NULL | Nomor izin klinik/apotek hewan (wajib jika `type = medicine`) |
| `vet_supervisor_name` | `string(120)` NULL | Nama dokter hewan penanggung jawab (wajib jika `type = medicine`) |
| `verification_document_path` | `string(255)` NULL | Path berkas izin di *private storage* |
| `verification_status` | `string(20)` | `pending`, `verified`, `rejected` (toko umum: `verified` / `pending` sesuai kebijakan; penjual obat wajib `pending` di awal) |
| `rejection_reason` | `text` NULL | Alasan penolakan dari Admin |
| `verified_by` | `bigint unsigned` FK NULL | `-> users.id` (`nullOnDelete`), ID Admin verifikator |
| `verified_at` | `timestamp` NULL | Waktu disetujui |
| `is_active` | `boolean` | Status operasional toko (default: `true`) |
| `created_at`, `updated_at`, `deleted_at` | `timestamp` | Timestamps & SoftDeletes |

- **Indeks Komposit**: `(type, verification_status, is_active)` untuk menyaring produk katalog dan antrean verifikasi Admin dengan cepat.

#### 4. `expert_profiles`
Menyimpan profil keahlian, dokumen legalitas STRV, tarif, dan ketersediaan untuk role `expert`.

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `user_id` | `bigint unsigned` FK UNIQUE | `-> users.id` (`cascadeOnDelete`) |
| `specialty` | `string(150)` | Judul keahlian (contoh: *Dokter Hewan Umum & Penyakit Kulit*) |
| `specialty_category` | `string(80)` INDEX | Kategori filter (`Kesehatan Umum & Kulit`, `Nutrisi Klinis`, `Perilaku & Pelatihan`, `Burung & Eksotik`) |
| `pet_focus` | `string(80)` | Fokus hewan ringkas (contoh: `Kucing & Anjing`) |
| `bio` | `text` | Deskripsi pengalaman & layanan |
| `license_number` | `string(80)` | Nomor STRV / sertifikat profesi |
| `certificate_path` | `string(255)` | Path ijazah/STRV di *private storage* |
| `certifications` | `json` NULL | Daftar teks sertifikasi yang tampil di halaman detail pakar |
| `experience_years` | `smallint unsigned` | Lama praktik (tahun, default: `0`) |
| `schedule_summary` | `string(150)` NULL | Ringkasan jadwal (contoh: *Senin - Sabtu, 09.00 - 20.00 WIB*) |
| `chat_rate` | `bigint unsigned` | Tarif konsultasi chat (Rp) |
| `hire_rate` | `bigint unsigned` | Tarif layanan hire/pendampingan (Rp) |
| `is_available` | `boolean` | Status siap menerima chat/hire (default: `true`) |
| `verification_status` | `string(20)` INDEX | `pending`, `verified`, `rejected` (default: `pending`) |
| `rejection_reason` | `text` NULL | Alasan penolakan dari Admin |
| `verified_by` | `bigint unsigned` FK NULL | `-> users.id` (`nullOnDelete`) |
| `verified_at` | `timestamp` NULL | Waktu diverifikasi |
| `rating_avg` | `decimal(3,2)` | Rata-rata rating tercache (default: `0.00`) |
| `review_count` | `integer unsigned` | Jumlah ulasan tercache (default: `0`) |
| `created_at`, `updated_at`, `deleted_at` | `timestamp` | Timestamps & SoftDeletes |

#### 5. `expert_pet_types` *(Pivot Many-to-Many)*
Menghubungkan `expert_profiles` dengan `pet_types` agar filter direktori pakar berdasarkan jenis hewan berjalan akurat tanpa `LIKE` pada string.

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `expert_profile_id` | `bigint unsigned` FK | `-> expert_profiles.id` (`cascadeOnDelete`) |
| `pet_type_id` | `bigint unsigned` FK | `-> pet_types.id` (`cascadeOnDelete`) |
| **Unique Index** | `(expert_profile_id, pet_type_id)` | Mencegah duplikasi relasi |

#### 6. `verification_logs` *(Polymorphic Audit Trail)*
Mencatat setiap keputusan verifikasi Admin terhadap `Store`, `MedicineDetail`, maupun `ExpertProfile`.

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `verifiable_type` | `string(100)` | Model target (`Store`, `MedicineDetail`, `ExpertProfile`) |
| `verifiable_id` | `bigint unsigned` | ID entitas target |
| `admin_id` | `bigint unsigned` FK | `-> users.id` (`restrictOnDelete`) |
| `action` | `string(30)` | `approved`, `rejected`, `revoked` |
| `notes` | `text` NULL | Catatan keputusan/alasan |
| `created_at` | `timestamp` | Waktu aksi |

- **Indeks**: `(verifiable_type, verifiable_id)`.

---

### 4.3. Domain Katalog, Produk Obat Berlabel Dokter & Ulasan Produk

#### 7. `categories`
Master kategori katalog utama (`Makanan`, `Perlengkapan`, `Aksesoris`, `Obat Dokter`).

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `name` | `string(80)` | Nama kategori |
| `slug` | `string(100)` UNIQUE | Slug kategori |
| `is_medicine_category` | `boolean` | Penanda kategori khusus obat dokter (default: `false`) |
| `sort_order` | `smallint unsigned` | Urutan tampil (default: `0`) |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

#### 8. `pet_types`
Master jenis hewan (`Kucing`, `Anjing`, `Burung`, `Ikan`, `Reptil`, `Hewan Kecil`).

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `name` | `string(60)` | Nama jenis hewan |
| `slug` | `string(80)` UNIQUE | Slug jenis hewan |
| `sort_order` | `smallint unsigned` | Urutan tampil (default: `0`) |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

#### 9. `products`
Tabel produk utama untuk semua kategori non-obat maupun obat dokter.

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `store_id` | `bigint unsigned` FK | `-> stores.id` (`cascadeOnDelete`) |
| `category_id` | `bigint unsigned` FK | `-> categories.id` (`restrictOnDelete`) |
| `pet_type_id` | `bigint unsigned` FK | `-> pet_types.id` (`restrictOnDelete`) |
| `name` | `string(160)` | Nama produk |
| `slug` | `string(180)` UNIQUE | Slug detail produk (`/produk/{slug}`) |
| `short_description` | `string(255)` | Ringkasan 2 baris pada kartu katalog |
| `description` | `text` | Deskripsi lengkap halaman detail |
| `specs` | `json` NULL | Spesifikasi fleksibel (berat, dimensi, material, dll.) |
| `price` | `bigint unsigned` INDEX | Harga satuan (Rp) |
| `stock` | `integer unsigned` | Stok tersedia (default: `0`) |
| `image_path` | `string(255)` NULL | Path foto utama di `public` storage |
| `visual_key` | `string(60)` NULL | Key ilustrasi fallback jika belum ada foto |
| `is_medicine` | `boolean` | Flag produk obat hewan (default: `false`) |
| `is_new` | `boolean` | Flag untuk filter pill `Terbaru` (default: `true`) |
| `is_active` | `boolean` | Status tayang produk (default: `true`) |
| `rating_avg` | `decimal(3,2)` | Rata-rata rating tercache (default: `0.00`) |
| `review_count` | `integer unsigned` | Jumlah ulasan tercache (default: `0`) |
| `created_at`, `updated_at`, `deleted_at` | `timestamp` | Timestamps & SoftDeletes |

- **Indeks Komposit**:
  - `(is_active, is_medicine, category_id, pet_type_id)` untuk filter katalog utama.
  - `(store_id, is_active)` untuk halaman manajemen produk seller.

#### 10. `medicine_details` *(Relasi 1-to-1 Wajib untuk `is_medicine = true`)*
Menyimpan data medis dan validasi **label dokter hewan** untuk produk kategori obat.

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `product_id` | `bigint unsigned` FK UNIQUE | `-> products.id` (`cascadeOnDelete`) |
| `doctor_label_number` | `string(100)` | Nomor izin / registrasi label dokter (contoh: `VET-RX-2026-0418`) |
| `doctor_label_image_path` | `string(255)` | Foto kemasan yang memperlihatkan label dokter untuk verifikasi Admin |
| `verified_doctor_name` | `string(120)` NULL | Nama dokter hewan penanggung jawab / verifikator |
| `active_ingredients` | `text` | Komposisi & kandungan aktif |
| `dosage_instruction` | `text` | Dosis anjuran & aturan pakai |
| `warnings` | `text` | Peringatan keamanan & kontraindikasi |
| `approval_status` | `string(20)` INDEX | `pending`, `approved`, `rejected` (default: `pending`) |
| `rejection_reason` | `text` NULL | Catatan revisi dari Admin |
| `approved_by` | `bigint unsigned` FK NULL | `-> users.id` (`nullOnDelete`) |
| `approved_at` | `timestamp` NULL | Waktu lolos kurasi Admin |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

#### 11. `product_reviews`
Menyimpan ulasan pembeli pada halaman detail produk (`ProductDetailPage`).

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `product_id` | `bigint unsigned` FK | `-> products.id` (`cascadeOnDelete`) |
| `user_id` | `bigint unsigned` FK | `-> users.id` (`cascadeOnDelete`) |
| `order_item_id` | `bigint unsigned` FK NULL | `-> order_items.id` (`nullOnDelete`), penanda *verified buyer* |
| `pet_context` | `string(80)` NULL | Konteks hewan peliharaan pengulas |
| `rating` | `tinyint unsigned` | Skala `1`–`5` |
| `comment` | `text` | Isi ulasan |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

---

### 4.4. Domain Keranjang, Wishlist & Transaksi Multi-Toko

#### 12. `wishlists`
| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `user_id` | `bigint unsigned` FK | `-> users.id` (`cascadeOnDelete`) |
| `product_id` | `bigint unsigned` FK | `-> products.id` (`cascadeOnDelete`) |
| `created_at` | `timestamp` | Waktu ditambahkan |
| **Unique Index** | `(user_id, product_id)` | Satu produk maksimal 1 kali di wishlist user |

#### 13. `carts` & `cart_items`
- **`carts`**: `id` (PK), `user_id` (FK `-> users.id` UNIQUE `cascadeOnDelete`), `created_at`, `updated_at`.
- **`cart_items`**: `id` (PK), `cart_id` (FK `-> carts.id` `cascadeOnDelete`), `product_id` (FK `-> products.id` `cascadeOnDelete`), `qty` (`integer unsigned`), `created_at`, `updated_at`. **Unique Index**: `(cart_id, product_id)`.

#### 14. `promo_codes`
Mendukung kupon potongan harga pada halaman checkout (misal `ANIMORA10`).

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `code` | `string(40)` UNIQUE | Kode promo huruf kapital |
| `discount_type` | `string(20)` | `percentage` atau `fixed` |
| `discount_value` | `bigint unsigned` | Persentase (misal `10`) atau nominal Rp |
| `max_discount` | `bigint unsigned` NULL | Batas maksimal potongan (Rp) |
| `min_subtotal` | `bigint unsigned` | Minimal belanja (default: `0`) |
| `starts_at`, `ends_at` | `timestamp` NULL | Masa berlaku promo |
| `usage_limit` | `integer unsigned` NULL | Kuota pemakaian |
| `used_count` | `integer unsigned` | Jumlah sudah terpakai (default: `0`) |
| `is_active` | `boolean` | Status aktif (default: `true`) |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

#### 15. `orders` *(Parent Checkout / Invoice Pembayaran)*
Mengapa dipisah antara `orders` dan `store_orders`? Karena sesuai [sistem.md](file:///d:/my%20projek%20coding/animora/sistem.md), User dapat membeli kebutuhan dari **beberapa toko berbeda dalam satu keranjang**, membayar **satu kali** di Payment Gateway (`orders`), lalu masing-masing toko memproses pengiriman dan menginput **nomor resi** secara independen (`store_orders`).

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `order_number` | `string(40)` UNIQUE | Nomor invoice unik (misal `ORD-ANM-10421`) |
| `user_id` | `bigint unsigned` FK | `-> users.id` (`restrictOnDelete`) |
| `promo_code_id` | `bigint unsigned` FK NULL | `-> promo_codes.id` (`nullOnDelete`) |
| `subtotal` | `bigint unsigned` | Total harga seluruh item sebelum ongkir & diskon |
| `shipping_total` | `bigint unsigned` | Total ongkir seluruh toko |
| `discount_total` | `bigint unsigned` | Total potongan promo (default: `0`) |
| `grand_total` | `bigint unsigned` | Total akhir yang harus dibayar |
| `payment_method` | `string(30)` | `va`, `qris`, `ewallet`, `cod` |
| `payment_status` | `string(20)` INDEX | `unpaid`, `paid`, `expired`, `refunded` |
| `payment_reference` | `string(120)` NULL | ID referensi transaksi Midtrans/Xendit |
| `paid_at` | `timestamp` NULL | Waktu pembayaran terkonfirmasi |
| `shipping_recipient_name` | `string(120)` | Snapshot nama penerima |
| `shipping_phone` | `string(30)` | Snapshot telepon penerima |
| `shipping_address_line_1` | `string(255)` | Snapshot alamat utama |
| `shipping_address_line_2` | `string(255)` NULL | Snapshot alamat tambahan |
| `shipping_city` | `string(80)` | Snapshot kota |
| `shipping_province` | `string(80)` | Snapshot provinsi |
| `shipping_postal_code` | `string(15)` | Snapshot kode pos |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

#### 16. `store_orders` *(Sub-pesanan per Toko untuk Pengiriman & Dashboard Seller)*
| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `order_id` | `bigint unsigned` FK | `-> orders.id` (`cascadeOnDelete`) |
| `store_id` | `bigint unsigned` FK | `-> stores.id` (`restrictOnDelete`) |
| `invoice_code` | `string(45)` UNIQUE | Kode pesanan per toko (misal `ORD-2401`) |
| `shipping_method` | `string(30)` | `reguler`, `ekspres`, `instan` |
| `shipping_cost` | `bigint unsigned` | Ongkos kirim spesifik toko ini |
| `subtotal` | `bigint unsigned` | Subtotal item milik toko ini |
| `status` | `string(30)` INDEX | `menunggu_pembayaran`, `diproses`, `dikirim`, `selesai`, `dibatalkan` |
| `courier_name` | `string(60)` NULL | Nama ekspedisi (JNE, SiCepat, AnterAja, Kurir Instan) |
| `tracking_number` | `string(80)` NULL | Nomor resi pengiriman |
| `shipped_at` | `timestamp` NULL | Waktu resi diinput penjual |
| `completed_at` | `timestamp` NULL | Waktu dikonfirmasi selesai |
| `cancelled_reason` | `text` NULL | Alasan pembatalan |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

- **Indeks Komposit**: `(store_id, status, created_at)` untuk query cepat dashboard penjual.

#### 17. `order_items`
| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `store_order_id` | `bigint unsigned` FK | `-> store_orders.id` (`cascadeOnDelete`) |
| `product_id` | `bigint unsigned` FK | `-> products.id` (`restrictOnDelete`) |
| `product_name_snapshot` | `string(160)` | Snapshot nama produk saat transaksi |
| `unit_price_snapshot` | `bigint unsigned` | Snapshot harga satuan saat transaksi |
| `is_medicine_snapshot` | `boolean` | Penanda apakah item merupakan obat berlabel dokter |
| `qty` | `integer unsigned` | Kuantitas dibeli |
| `line_total` | `bigint unsigned` | `unit_price_snapshot * qty` |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

#### 18. `payment_transactions` *(Polymorphic Log Payment Gateway)*
Mencatat transaksi pembayaran baik untuk belanja produk (`Order`) maupun pembayaran jasa konsultasi/hire pakar (`Consultation`).

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `payable_type` | `string(100)` | `App\Models\Order` atau `App\Models\Consultation` |
| `payable_id` | `bigint unsigned` | ID entitas terkait |
| `user_id` | `bigint unsigned` FK | `-> users.id` (`restrictOnDelete`) |
| `gateway` | `string(30)` | `midtrans`, `xendit`, `cod` |
| `external_id` | `string(120)` UNIQUE NULL | ID transaksi eksternal / order_id gateway |
| `payment_method` | `string(40)` | Kanal pembayaran aktual |
| `amount` | `bigint unsigned` | Nominal tagihan |
| `status` | `string(20)` INDEX | `pending`, `settled`, `failed`, `expired`, `refunded` |
| `raw_payload` | `json` NULL | Payload webhook mentah untuk audit |
| `paid_at` | `timestamp` NULL | Waktu sukses dibayar |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

---

### 4.5. Domain AI Agent Scan (`Mora AI`)

#### 19. `ai_diagnoses`
Menyimpan riwayat analisis foto hewan dari fitur **Mora AI** beserta hasil terstruktur dan status keandalannya.

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `user_id` | `bigint unsigned` FK NULL | `-> users.id` (`nullOnDelete`), terisi jika pengguna login |
| `pet_type_id` | `bigint unsigned` FK NULL | `-> pet_types.id` (`nullOnDelete`) |
| `pet_type_label` | `string(50)` | Label jenis hewan (`Kucing`, `Anjing`, dll.) |
| `image_path` | `string(255)` NULL | Path foto unggahan hewan pada *private storage* |
| `user_notes` | `text` NULL | Keluhan singkat & perkiraan usia dari pengguna |
| `preset_key` | `string(60)` NULL | Penanda jika berasal dari template cepat (`scan-skin`, dll.) |
| `ai_summary` | `text` | Ringkasan indikasi awal yang ramah pemilik hewan |
| `urgency_level` | `string(30)` | `self_care` (`Perawatan Mandiri`), `monitor_and_consult` (`Pantau & Konsultasi`), `urgent_vet` (`Segera ke Dokter Hewan`) |
| `recommended_solutions` | `json` | Array langkah pertolongan pertama/perawatan rumah |
| `disclaimer` | `text` | Teks disclaimer medis wajib |
| `ai_provider` | `string(60)` NULL | Nama provider/model Vision LLM |
| `raw_ai_response` | `json` NULL | Respons JSON mentah untuk *debugging* & audit |
| `latency_ms` | `integer unsigned` NULL | Durasi pemrosesan API Vision LLM |
| `status` | `string(20)` | `completed`, `failed` |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

#### 20. `ai_diagnosis_products` *(Pivot Rekomendasi Produk AI)*
> **Catatan Desain vs `sistem.md`**: Di `sistem.md` poin 5.7 ditulis `recommended_product_ids (JSON)`. Pada implementasi relasional Laravel, penggunaan tabel pivot `ai_diagnosis_products` jauh lebih aman karena menjaga *foreign key integrity*, memungkinkan *eager loading* (`$diagnosis->recommendedProducts`), dan menghindari ID produk mati jika produk dihapus. API Resource tetap mengembalikan array `recommendedProductIds` sekaligus detail objek produk agar 100% kompatibel dengan `frontend/src/services/api.js`.

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `ai_diagnosis_id` | `bigint unsigned` FK | `-> ai_diagnoses.id` (`cascadeOnDelete`) |
| `product_id` | `bigint unsigned` FK | `-> products.id` (`cascadeOnDelete`) |
| `relevance_reason` | `string(255)` NULL | Alasan singkat AI merekomendasikan produk ini |
| `sort_order` | `smallint unsigned` | Urutan prioritas tampilan (default: `0`) |
| **Unique Index** | `(ai_diagnosis_id, product_id)` | Mencegah produk kembar dalam 1 hasil scan |

---

### 4.6. Domain Konsultasi Chat, Hire Ahli Pakar & Ulasan Pakar

#### 21. `consultations`
Menangani dua mode interaksi: **Konsultasi Chat** (`type = chat`) dan **Hire / Pendampingan Terjadwal** (`type = hire`).

| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `consultation_code` | `string(40)` UNIQUE | Kode sesi (misal `CNS-2026-0081`) |
| `user_id` | `bigint unsigned` FK | `-> users.id` (`restrictOnDelete`), pemilik hewan |
| `expert_profile_id` | `bigint unsigned` FK | `-> expert_profiles.id` (`restrictOnDelete`), pakar tujuan |
| `type` | `string(20)` | `chat` atau `hire` |
| `ai_diagnosis_id` | `bigint unsigned` FK NULL | `-> ai_diagnoses.id` (`nullOnDelete`), lampiran awal hasil Mora AI |
| `pet_name_type` | `string(120)` NULL | Nama & jenis hewan (contoh: *Milo (Kucing Persia)*) |
| `notes` | `text` NULL | Kebutuhan pendampingan / keluhan awal |
| `status` | `string(30)` INDEX | `pengajuan`, `disetujui_pakar`, `pembayaran`, `berjalan`, `selesai`, `ditolak`, `dibatalkan` |
| `fee` | `bigint unsigned` | Tarif yang disepakati saat pengajuan |
| `payment_status` | `string(20)` | `unpaid`, `paid`, `refunded` |
| `scheduled_at` | `timestamp` NULL | Rencana jadwal (wajib untuk mode `hire`) |
| `started_at` | `timestamp` NULL | Waktu sesi dimulai |
| `ended_at` | `timestamp` NULL | Waktu sesi selesai |
| `is_follow_up` | `boolean` | Penanda tab *Tindak Lanjut* pada ruang chat |
| `is_archived_by_user` | `boolean` | Penanda tab *Arsip* pada ruang chat |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

- **Indeks Komposit**: `(user_id, status, updated_at)` dan `(expert_profile_id, status, scheduled_at)`.

#### 22. `consultation_messages`
| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `consultation_id` | `bigint unsigned` FK | `-> consultations.id` (`cascadeOnDelete`) |
| `sender_id` | `bigint unsigned` FK | `-> users.id` (`restrictOnDelete`) |
| `sender_role` | `string(20)` | `user`, `expert`, `system` |
| `message_type` | `string(30)` | `text`, `image`, `ai_scan_share`, `product_recommendation` |
| `message` | `text` NULL | Teks pesan atau catatan rekomendasi |
| `attachment_path` | `string(255)` NULL | Path foto kondisi hewan pada *private storage* |
| `ai_diagnosis_id` | `bigint unsigned` FK NULL | `-> ai_diagnoses.id` (`nullOnDelete`), jika pesan membagikan kartu hasil AI Scan |
| `recommended_product_id` | `bigint unsigned` FK NULL | `-> products.id` (`nullOnDelete`), jika pakar menyematkan kartu produk/obat |
| `read_at` | `timestamp` NULL | Waktu dibaca pihak lawan (untuk indikator *unread*) |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

- **Indeks Komposit**: `(consultation_id, created_at)` dan `(consultation_id, read_at)`.

#### 23. `expert_reviews`
| Kolom | Tipe & Atribut | Keterangan & Constraint |
| :--- | :--- | :--- |
| `id` | `bigint unsigned` PK | Primary key |
| `expert_profile_id` | `bigint unsigned` FK | `-> expert_profiles.id` (`cascadeOnDelete`) |
| `user_id` | `bigint unsigned` FK | `-> users.id` (`cascadeOnDelete`) |
| `consultation_id` | `bigint unsigned` FK NULL | `-> consultations.id` (`nullOnDelete`) |
| `pet_context` | `string(80)` NULL | Jenis hewan yang dikonsultasikan |
| `rating` | `tinyint unsigned` | Skala `1`–`5` |
| `comment` | `text` | Ulasan pengguna |
| `created_at`, `updated_at` | `timestamp` | Timestamps |

---

### 4.7. Domain Edukasi, Diskusi, Notifikasi & Moderasi Admin

#### 24. `education_articles` & `article_products` & `article_comments`
Mendukung fitur halaman `/edukasi` serta endpoint komentar yang telah dirintis di `CatalogController::storeArticleComment`.

- **`education_articles`**:
  - `id` (PK), `author_id` (FK `-> users.id`), `pet_type_id` (FK NULL `-> pet_types.id`), `title` (`string`), `slug` (UNIQUE), `category` (`Kesehatan`, `Nutrisi`, `Perawatan`), `excerpt` (`text`), `content` (`longText` / JSON paragraf), `visual_path` (`string` NULL), `is_featured` (`boolean`), `is_featured_side` (`boolean`), `is_discussion` (`boolean`, membedakan artikel resmi vs topik diskusi user), `published_at` (`timestamp` NULL), `timestamps`, `softDeletes`.
- **`article_products`** *(Pivot)*:
  - `id` (PK), `education_article_id` (FK `cascadeOnDelete`), `product_id` (FK `cascadeOnDelete`), Unique `(education_article_id, product_id)`.
- **`article_comments`**:
  - `id` (PK), `education_article_id` (FK `cascadeOnDelete`), `user_id` (FK `cascadeOnDelete`), `author_role_snapshot` (`string(40)`), `body` (`text`), `timestamps`, `softDeletes`.

#### 25. `notifications` *(Laravel Database Notifications)*
Tabel standar `php artisan notifications:table` (`id` UUID PK, `type`, `notifiable_type`, `notifiable_id`, `data` JSON, `read_at`, `created_at`, `updated_at`) untuk notifikasi status pesanan, pesan pakar baru, persetujuan dokumen, dan peringatan stok.

#### 26. `order_disputes` & `store_payouts` *(Moderasi & Pencairan Dana Admin)*
Sesuai peran **Admin** pada [sistem.md](file:///d:/my%20projek%20coding/animora/sistem.md) untuk mengelola komplain/*dispute* dan pencairan dana.

- **`order_disputes`**:
  - `id` (PK), `store_order_id` (FK `-> store_orders.id` `cascadeOnDelete`), `opened_by` (FK `-> users.id`), `reason` (`string(120)`), `description` (`text`), `evidence_path` (`string` NULL), `status` (`open`, `investigating`, `resolved_refund`, `resolved_release`, `closed`), `resolved_by` (FK NULL `-> users.id`), `resolution_notes` (`text` NULL), `resolved_at` (`timestamp` NULL), `timestamps`.
- **`store_payouts`**:
  - `id` (PK), `recipient_user_id` (FK `-> users.id`), `store_id` (FK NULL `-> stores.id`), `amount` (`bigint unsigned`), `bank_name` (`string(60)`), `account_number` (`string(60)`), `account_holder` (`string(120)`), `status` (`pending`, `processed`, `failed`), `processed_by` (FK NULL `-> users.id`), `processed_at` (`timestamp` NULL), `timestamps`.

---

## 5. Matriks Ringkasan Relasi Eloquent

Berikut ringkasan seluruh relasi antar model Eloquent agar terhindar dari N+1 query dan inkonsistensi *foreign key*:

| Model Asal | Metode Relasi | Jenis Relasi | Model Target | Kebijakan Hapus (`onDelete`) |
| :--- | :--- | :--- | :--- | :--- |
| `User` | `store()` | `HasOne` | `Store` | `cascade` |
| `User` | `expertProfile()` | `HasOne` | `ExpertProfile` | `cascade` |
| `User` | `addresses()` | `HasMany` | `UserAddress` | `cascade` |
| `User` | `cart()` | `HasOne` | `Cart` | `cascade` |
| `User` | `wishlists()` | `HasMany` | `Wishlist` | `cascade` |
| `User` | `orders()` | `HasMany` | `Order` | `restrict` |
| `User` | `aiDiagnoses()` | `HasMany` | `AiDiagnosis` | `nullOnDelete` |
| `User` | `consultations()` | `HasMany` | `Consultation` | `restrict` |
| `Store` | `products()` | `HasMany` | `Product` | `cascade` |
| `Store` | `storeOrders()` | `HasMany` | `StoreOrder` | `restrict` |
| `Product` | `store()` | `BelongsTo` | `Store` | — |
| `Product` | `category()` / `petType()` | `BelongsTo` | `Category` / `PetType` | `restrict` |
| `Product` | `medicineDetail()` | `HasOne` | `MedicineDetail` | `cascade` |
| `Product` | `reviews()` | `HasMany` | `ProductReview` | `cascade` |
| `ExpertProfile` | `petTypes()` | `BelongsToMany` | `PetType` (via `expert_pet_types`) | `cascade` |
| `ExpertProfile` | `consultations()` | `HasMany` | `Consultation` | `restrict` |
| `ExpertProfile` | `reviews()` | `HasMany` | `ExpertReview` | `cascade` |
| `Order` | `storeOrders()` | `HasMany` | `StoreOrder` | `cascade` |
| `Order` | `paymentTransactions()` | `MorphMany` | `PaymentTransaction` | `restrict` |
| `StoreOrder` | `items()` | `HasMany` | `OrderItem` | `cascade` |
| `StoreOrder` | `disputes()` | `HasMany` | `OrderDispute` | `cascade` |
| `AiDiagnosis` | `recommendedProducts()` | `BelongsToMany` | `Product` (via `ai_diagnosis_products`) | `cascade` |
| `Consultation` | `aiDiagnosis()` | `BelongsTo` | `AiDiagnosis` | `nullOnDelete` |
| `Consultation` | `messages()` | `HasMany` | `ConsultationMessage` | `cascade` |
| `Consultation` | `paymentTransactions()` | `MorphMany` | `PaymentTransaction` | `restrict` |
| `EducationArticle` | `comments()` | `HasMany` | `ArticleComment` | `cascade` |
| `EducationArticle` | `relatedProducts()` | `BelongsToMany` | `Product` (via `article_products`) | `cascade` |

---

## 6. Rancangan Endpoint REST API (`/api`)

Daftar endpoint berikut menyempurnakan stub awal di `backend/routes/api.php`:

### 6.1. Publik & Autentikasi
| Method | Endpoint | Middleware | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | — | Status kesehatan API (sudah ada) |
| `POST` | `/api/register` | `throttle:register` | Registrasi multi-tahap (`user`, `seller`, `medicine_seller`, `expert`) + unggah dokumen verifikasi |
| `POST` | `/api/login` | `throttle:login` | Login portal non-admin (`user`, `seller`, `medicine_seller`, `expert`) -> terbitkan token |
| `GET` | `/api/auth/google/redirect` | `throttle:login` | Membuat URL otorisasi **Google Cloud Console OAuth 2.0** dengan parameter `state` bertanda tangan (role tujuan & mode login/register; menolak `admin`) |
| `GET` | `/api/auth/google/callback` | `throttle:login` | Memvalidasi `state`, menukar `code` ke `oauth2.googleapis.com/token`, verifikasi profil Google (`email_verified=true`), tautkan/buat `users`, lalu redirect ke `FRONTEND_URL/login` membawa token/status |
| `POST` | `/api/auth/google/token` | `throttle:login` | Alternatif verifikasi langsung Google ID Token (`credential` GIS) dari React SPA -> terbitkan token API |
| `POST` | `/api/admin/login` | `throttle:login` | Login terpisah khusus `admin` + validasi PIN/2FA opsional (tidak menerima Google OAuth) |
| `POST` | `/api/logout` | `auth` | Mencabut token aktif |
| `GET` | `/api/me` | `auth` | Profil pengguna, status verifikasi toko/pakar, dan ringkasan notifikasi |

### 6.2. Katalog, Produk & Ulasan
| Method | Endpoint | Middleware | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/catalog/filters` | — | Master `categories`, `pet_types`, serta agregasi jumlah produk aktif |
| `GET` | `/api/products` | — | Daftar produk dengan filter `search`, `category`, `pet_type`, `seller_type`, `max_price`, `only_new` |
| `GET` | `/api/products/{slug}` | — | Detail produk + relasi `store` & `medicineDetail` (hanya jika lolos verifikasi Admin) |
| `POST` | `/api/products/{slug}/reviews` | `auth:sanctum` | Tambah ulasan produk dan hitung ulang `rating_avg` |

### 6.3. AI Agent Scan (`Mora AI`)
| Method | Endpoint | Middleware | Fungsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/ai-scan` | `throttle:ai-scan` | Unggah foto (`multipart/form-data`) + `pet_type` + `notes`, panggil `AiVisionService`, simpan ke `ai_diagnoses`, dan kembalikan indikasi, urgensi, solusi, serta produk katalog yang tersedia |
| `GET` | `/api/ai-diagnoses` | `auth:sanctum` | Riwayat hasil AI Scan milik user login |
| `GET` | `/api/ai-diagnoses/{aiDiagnosis}` | `auth:sanctum` | Detail hasil scan (dijaga `AiDiagnosisPolicy`) |
| `GET` | `/api/ai-diagnoses/{aiDiagnosis}/media` | `auth:sanctum` / `signed` | Mengirim gambar scan secara aman dari *private disk* |

### 6.4. Keranjang, Wishlist, Checkout & Pesanan Pembeli
| Method | Endpoint | Middleware | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/wishlists` | `auth:sanctum` | Daftar & toggle wishlist produk |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/cart/items` | `auth:sanctum` | Sinkronisasi keranjang belanja lintas toko |
| `POST` | `/api/promo-codes/validate` | `auth:sanctum` | Cek validitas kode promo dan estimasi potongan |
| `POST` | `/api/checkout` | `auth:sanctum` | Validasi alamat & stok (`lockForUpdate`), buat `Order` + `StoreOrder` per toko + transaksi gateway |
| `GET` | `/api/orders` & `/api/orders/{orderNumber}` | `auth:sanctum` | Riwayat & pelacakan resi pesanan per toko milik User |
| `POST` | `/api/store-orders/{storeOrder}/complete` | `auth:sanctum` | User mengonfirmasi pesanan diterima (`selesai`) |
| `POST` | `/api/store-orders/{storeOrder}/disputes` | `auth:sanctum` | Mengajukan komplain/*dispute* ke Admin |
| `POST` | `/api/payments/webhook/{gateway}` | Verifikasi Signature | Callback pembayaran dari Midtrans/Xendit untuk memperbarui `payment_status` & `status` |

### 6.5. Ahli Pakar, Konsultasi Chat & Hire
| Method | Endpoint | Middleware | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/experts` & `/api/experts/{expertProfile}` | — | Direktori & detail pakar berstatus `verified` |
| `POST` | `/api/experts/{expertProfile}/reviews` | `auth:sanctum` | Mengirim ulasan pakar |
| `GET` / `POST` | `/api/consultations` | `auth:sanctum` | Daftar inbox konsultasi milik User atau buat sesi `chat` / pengajuan `hire` (opsional melampirkan `ai_diagnosis_id`) |
| `GET` / `POST` | `/api/consultations/{consultation}/messages` | `auth:sanctum` | Membaca & mengirim pesan teks, foto, *share* AI Scan, atau kartu rekomendasi produk/obat |
| `POST` | `/api/consultations/{consultation}/pay` | `auth:sanctum` | Membayar biaya sesi chat / hire pakar |

### 6.6. Edukasi & Komunitas
| Method | Endpoint | Middleware | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/articles` | `auth:sanctum` (untuk `POST`) | Daftar artikel edukasi & membuat topik diskusi komunitas baru |
| `GET` | `/api/articles/{slug}` | — | Detail artikel, produk terkait, & komentar |
| `POST` | `/api/articles/{slug}/comments` | `auth:sanctum` | Menyimpan komentar diskusi ke tabel `article_comments` |

### 6.7. Panel Penjual & Penjual Obat (`/api/seller/*`)
Dilindungi oleh `auth:sanctum` + `role:seller,medicine_seller`:
- `GET /api/seller/dashboard` — Metrik KPI toko, grafik penjualan 7/30 hari, pesanan terbaru, dan status verifikasi toko.
- `GET` / `PUT /api/seller/store` — Pengaturan profil toko & unggah ulang dokumen jika status `rejected`.
- `GET` / `POST` / `PATCH` / `DELETE /api/seller/products` — CRUD produk toko. Endpoint pembuatan/pembaruan produk obat (`is_medicine = true`) dilindungi oleh `EnsureVerifiedMedicineSeller` dan `ProductPolicy`.
- `GET /api/seller/orders` & `POST /api/seller/orders/{storeOrder}/process` & `POST /api/seller/orders/{storeOrder}/ship` — Memproses pesanan toko dan menginput kurir + nomor resi.

### 6.8. Panel Ahli Pakar (`/api/expert/*`)
Dilindungi oleh `auth:sanctum` + `role:expert`:
- `GET /api/expert/dashboard` — Antrean konsultasi chat aktif dan pengajuan *hire*.
- `PUT /api/expert/profile` — Mengatur bio, jadwal tersedia, status `is_available`, serta tarif `chat_rate` dan `hire_rate`.
- `POST /api/expert/consultations/{consultation}/approve` & `/reject` & `/complete` — Menyetujui/menolak permintaan *hire* dan menandai sesi selesai.

### 6.9. Panel Admin (`/api/admin/*`)
Dilindungi oleh `auth:sanctum` + `role:admin`:
- `GET /api/admin/verifications` — Antrean verifikasi **Penjual Obat** (`stores`), **Produk Obat Label Dokter** (`medicine_details`), dan **Ahli Pakar** (`expert_profiles`).
- `POST /api/admin/verifications/stores/{store}` — *Approve* / *Reject* izin toko obat (mencatat `verification_logs`).
- `POST /api/admin/verifications/medicines/{medicineDetail}` — Validasi foto kemasan label dokter & nomor registrasi obat.
- `POST /api/admin/verifications/experts/{expertProfile}` — Validasi ijazah/STRV ahli pakar.
- `apiResource /api/admin/categories` & `/api/admin/pet-types` — Pengelolaan kategori dan jenis hewan.
- `GET /api/admin/transactions`, `POST /api/admin/disputes/{orderDispute}/resolve`, `POST /api/admin/payouts` — Monitoring transaksi, penyelesaian komplain, dan pencairan dana.

---

## 7. Aturan Bisnis Kritis & Alur Kerja Sistem

### 7.1. Pemisahan Ketat Penjual Umum vs Penjual Obat
1. **Validasi Role & Kategori**:
   - Pada `StoreProductRequest` dan `ProductPolicy::create()`: jika `user->role === 'seller'` (atau `store->type === 'general'`), permintaan yang mengirim `is_medicine = true` atau `category_id` dengan `categories.is_medicine_category = true` langsung ditolak (`403 Forbidden`).
2. **Validasi Status Verifikasi Toko Obat**:
   - Akun `medicine_seller` dengan `stores.verification_status !== 'verified'` tidak dapat mempublikasikan produk obat (`403 Forbidden`).
3. **Visibilitas Katalog Publik (`Local Scope`)**:
   - Model `Product` menggunakan *local scope* `publishedForCatalog()`:
     - `products.is_active = true`
     - `stores.is_active = true`
     - Jika `products.is_medicine = false`: langsung tampil.
     - Jika `products.is_medicine = true`: wajib `stores.type = 'medicine'`, `stores.verification_status = 'verified'`, dan relasi `medicineDetail.approval_status = 'approved'`.

### 7.2. Alur AI Agent Scan -> Rekomendasi Produk -> Konsultasi Pakar

```mermaid
sequenceDiagram
    actor U as User (Pemilik Hewan)
    participant FE as React SPA (Mora AI)
    participant API as Laravel API (/ai-scan)
    participant AI as AiVisionService (LLM)
    participant DB as Database & Private Disk

    U->>FE: Unggah foto hewan + jenis hewan + keluhan
    FE->>API: POST /api/ai-scan (multipart/form-data)
    API->>API: Validasi MIME, ukuran file (max 5MB), rate limit
    API->>DB: Simpan foto ke private storage
    API->>AI: Kirim gambar + system prompt terstruktur
    alt Vision API berhasil
        AI-->>API: JSON (indikasi, urgensi, solusi, kata kunci produk)
        API->>DB: Cocokkan ke tabel products (scope publishedForCatalog)
        API->>DB: Simpan ai_diagnoses + pivot ai_diagnosis_products
        API-->>FE: 200 OK (hasil + disclaimer + daftar produk + id)
    else Vision API timeout / gambar buram
        AI-->>API: Error / timeout
        API->>DB: Catat status failed
        API-->>FE: 503 / 422 (pesan foto ulang atau arahkan ke Ahli Pakar)
    end
    opt User klik Konsultasikan ke Ahli Pakar
        U->>FE: Pilih pakar & lampirkan hasil scan
        FE->>API: POST /api/consultations (ai_diagnosis_id)
        API->>DB: Buat consultations + message tipe ai_scan_share
        API-->>FE: Masuk ruang chat dengan ringkasan foto terlampir
    end
```

### 7.3. Konsistensi Stok saat Multi-Store Checkout
1. Seluruh proses `POST /api/checkout` dibungkus dalam `DB::transaction()`.
2. Baris produk pada `products` dikunci menggunakan `Product::whereIn('id', $productIds)->lockForUpdate()->get()` untuk mencegah *race condition* stok menjadi negatif.
3. Item dikelompokkan berdasarkan `store_id` -> dibuat 1 baris induk `orders` dan `N` baris `store_orders` beserta `order_items`.
4. Jika pembayaran bukan `cod`, status awal `store_orders` adalah `menunggu_pembayaran`; setelah *webhook* gateway tervalidasi sukses, status otomatis bertransisi ke `diproses` dan notifikasi dikirim ke penjual terkait.

### 7.4. Alur Login Google Cloud Console (OAuth 2.0) ke Database Supabase
1. **Konfigurasi Google Cloud Console (`APIs & Services > Credentials`)**:
   - Buat **OAuth 2.0 Client ID** bertipe *Web application*.
   - **Authorized JavaScript origins**: `http://localhost:5173` (dev SPA) dan domain produksi.
   - **Authorized redirect URIs**: `http://localhost:8000/api/auth/google/callback` (harus persis sama dengan `GOOGLE_REDIRECT_URI` di `backend/.env`).
2. **Alur OAuth di Backend Laravel**:
   - Frontend memanggil `GET /api/auth/google/redirect?role={role}` (hanya mengizinkan `user`, `seller`, `medicine_seller`, `expert`). Backend mengembalikan URL Google OAuth berisi `client_id`, `redirect_uri`, `scope=openid email profile`, dan `state` terenkripsi/bertanda tangan HMAC.
   - Pada `/api/auth/google/callback`, backend memverifikasi `state`, menukar `code` ke `https://oauth2.googleapis.com/token`, mengambil profil dari `https://openidconnect.googleapis.com/v1/userinfo`, lalu memastikan `email_verified === true`.
   - Jika akun dengan `google_id` atau `email` sudah ada di tabel `users` Supabase: perbarui `google_id` / `google_avatar_url`, cocokkan `role` (tolak jika akun adalah `admin`), lalu terbitkan token API dan redirect ke `${FRONTEND_URL}/login?google_token=...`.
   - Jika pengguna baru: buat baris `users` (`password = null`, `auth_provider = 'google'`, `email_verified_at = now()`). Bila role yang dipilih adalah `medicine_seller` atau `expert`, arahkan frontend melanjutkan pengisian kelengkapan izin apotek/STRV pada `/register`.

---

## 8. Roadmap Urutan Migrasi Supabase & Implementasi Laravel

Urutan file migrasi berikut menjamin tidak ada galat ketergantungan *foreign key* saat menjalankan `php artisan migrate` ke PostgreSQL Supabase (aktifkan ekstensi `pdo_pgsql` di PHP dan gunakan port `5432` Session Mode saat migrasi):

1. **Modifikasi `users` & tambah `user_addresses`**: menambah kolom `google_id`, `auth_provider`, `google_avatar_url`, `role`, `avatar_path`, `phone`, `city`, `pet_focus`, `is_active`, `deleted_at`, serta `password` dibuat `nullable`.
2. **`create_personal_access_tokens_table` / `create_api_tokens_table`**: tabel token autentikasi API.
3. **`create_categories_table`** dan **`create_pet_types_table`**.
4. **`create_stores_table`**.
5. **`create_expert_profiles_table`** dan **`create_expert_pet_types_table`**.
6. **`create_verification_logs_table`**.
7. **`create_products_table`** dan **`create_medicine_details_table`**.
8. **`create_wishlists_table`**, **`create_carts_table`**, dan **`create_cart_items_table`**.
9. **`create_promo_codes_table`**.
10. **`create_orders_table`**, **`create_store_orders_table`**, dan **`create_order_items_table`**.
11. **`create_product_reviews_table`**.
12. **`create_ai_diagnoses_table`** dan **`create_ai_diagnosis_products_table`**.
13. **`create_consultations_table`**, **`create_consultation_messages_table`**, dan **`create_expert_reviews_table`**.
14. **`create_payment_transactions_table`**.
15. **`create_education_articles_table`**, **`create_article_products_table`**, dan **`create_article_comments_table`**.
16. **`create_notifications_table`**, **`create_order_disputes_table`**, dan **`create_store_payouts_table`**.
17. **Migrasi Penutup Keamanan Supabase (RLS)**: jalankan `ALTER TABLE public.<nama_tabel> ENABLE ROW LEVEL SECURITY;` pada seluruh tabel agar Data API (`anon`/`publishable` key) tidak membuka akses langsung ke tabel tanpa kebijakan RLS.

> **Catatan Standar Pengembangan (`AGENTS.md`)**:
> - Gunakan generator Artisan (`php artisan make:model`, `make:migration`, `make:policy`, `make:request`, `make:test --phpunit`) dengan `--no-interaction`.
> - Setiap perubahan file PHP wajib diformat dengan `vendor/bin/pint --dirty --format agent` dan diverifikasi melalui *feature test* PHPUnit (terutama uji batas otorisasi `Seller` vs `MedicineSeller`, callback Google OAuth, alur verifikasi Admin, dan transaksi *multi-store checkout*).
