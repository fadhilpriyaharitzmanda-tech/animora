<?php

namespace Database\Seeders;

use App\Enums\AiUrgencyLevel;
use App\Enums\ApprovalStatus;
use App\Enums\ConsultationStatus;
use App\Enums\ConsultationType;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\StoreType;
use App\Enums\UserRole;
use App\Enums\VerificationStatus;
use App\Models\AiDiagnosis;
use App\Models\ArticleComment;
use App\Models\Category;
use App\Models\Consultation;
use App\Models\EducationArticle;
use App\Models\ExpertProfile;
use App\Models\ExpertReview;
use App\Models\MedicineDetail;
use App\Models\Order;
use App\Models\OrderDispute;
use App\Models\OrderItem;
use App\Models\PetType;
use App\Models\Product;
use App\Models\Store;
use App\Models\StoreOrder;
use App\Models\StorePayout;
use App\Models\User;
use App\Models\UserAddress;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;

class AnimoraSeeder extends Seeder
{
    /**
     * Seed full Animora demo accounts, stores, products, experts, articles, orders, and queues.
     */
    public function run(): void
    {
        $categories = Category::query()->get()->keyBy('name');
        $petTypes = PetType::query()->get()->keyBy('name');

        // 1. Core role login accounts (password: "password" for all seeded accounts)
        // Admin: admin@animora.id | User: user@animora.id | Penjual: toko@animora.id / seller@animora.id
        // Penjual Obat: apotek@animora.id | Ahli Pakar: pakar@animora.id
        $admin = $this->seedUser('admin@animora.id', 'Admin Animora', UserRole::Admin, 'Jakarta');
        $rina = $this->seedUser('user@animora.id', 'Rina Kusuma', UserRole::User, 'Bandung', 'Kucing');
        $taufik = $this->seedUser('taufik@animora.id', 'Taufik Hidayat', UserRole::User, 'Jakarta', 'Anjing');

        UserAddress::query()->firstOrCreate(
            ['user_id' => $rina->id, 'address_line_1' => 'Jl. Diponegoro No. 48, Citarum'],
            [
                'recipient_name' => 'Rina Kusuma',
                'phone' => '081234567890',
                'city' => 'Bandung',
                'province' => 'Jawa Barat',
                'postal_code' => '40115',
                'is_default' => true,
            ],
        );

        // 2. General Sellers & Medicine Stores
        $stores = [
            'PawPantry Official' => $this->seedStore(
                email: 'seller@animora.id',
                ownerName: 'Budi Santoso',
                role: UserRole::Seller,
                storeName: 'PawPantry Official',
                slug: 'pawpantry-official',
                type: StoreType::General,
                city: 'Bandung',
                mainCategory: 'Makanan',
                status: VerificationStatus::Verified,
                adminId: $admin->id,
            ),
            'Animora Petshop' => $this->seedStore(
                email: 'toko@animora.id',
                ownerName: 'Pengelola Toko Animora',
                role: UserRole::Seller,
                storeName: 'Animora Petshop',
                slug: 'animora-petshop',
                type: StoreType::General,
                city: 'Bandung',
                mainCategory: 'Perlengkapan',
                status: VerificationStatus::Verified,
                adminId: $admin->id,
            ),
            'LoomPet Studio' => $this->seedStore(
                email: 'loompet@animora.id',
                ownerName: 'Dina Maharani',
                role: UserRole::Seller,
                storeName: 'LoomPet Studio',
                slug: 'loompet-studio',
                type: StoreType::General,
                city: 'Jakarta Selatan',
                mainCategory: 'Perlengkapan',
                status: VerificationStatus::Verified,
                adminId: $admin->id,
            ),
            'NordicPet Living' => $this->seedStore(
                email: 'nordicpet@animora.id',
                ownerName: 'Rizky Pratama',
                role: UserRole::Seller,
                storeName: 'NordicPet Living',
                slug: 'nordicpet-living',
                type: StoreType::General,
                city: 'Surabaya',
                mainCategory: 'Perlengkapan',
                status: VerificationStatus::Verified,
                adminId: $admin->id,
            ),
            'Kicau Alam Nusantara' => $this->seedStore(
                email: 'kicaualam@animora.id',
                ownerName: 'Hendra Wijaya',
                role: UserRole::Seller,
                storeName: 'Kicau Alam Nusantara',
                slug: 'kicau-alam-nusantara',
                type: StoreType::General,
                city: 'Yogyakarta',
                mainCategory: 'Makanan',
                status: VerificationStatus::Verified,
                adminId: $admin->id,
            ),
            'AquaNest Store' => $this->seedStore(
                email: 'aquanest@animora.id',
                ownerName: 'Fajar Setiawan',
                role: UserRole::Seller,
                storeName: 'AquaNest Store',
                slug: 'aquanest-store',
                type: StoreType::General,
                city: 'Semarang',
                mainCategory: 'Perlengkapan',
                status: VerificationStatus::Verified,
                adminId: $admin->id,
            ),
            'Apotek Satwa Sehat' => $this->seedStore(
                email: 'apotek@animora.id',
                ownerName: 'Hendra Wijaya',
                role: UserRole::MedicineSeller,
                storeName: 'Apotek Satwa Sehat',
                slug: 'apotek-satwa-sehat',
                type: StoreType::Medicine,
                city: 'Jakarta Selatan',
                mainCategory: 'Obat Dokter',
                status: VerificationStatus::Verified,
                adminId: $admin->id,
                license: 'SIPA-VET-3171-2025',
                vetSupervisor: 'drh. Nadia Larasati',
                docPath: 'verifications/sipa-satwa-sehat.pdf',
            ),
            'Klinik & Apotek VetCare' => $this->seedStore(
                email: 'vetcare@animora.id',
                ownerName: 'drh. Bagus Pradipta',
                role: UserRole::MedicineSeller,
                storeName: 'Klinik & Apotek VetCare',
                slug: 'klinik-apotek-vetcare',
                type: StoreType::Medicine,
                city: 'Bandung',
                mainCategory: 'Obat Dokter',
                status: VerificationStatus::Verified,
                adminId: $admin->id,
                license: 'SIPA-VET-3273-2025',
                vetSupervisor: 'drh. Bagus Pradipta',
                docPath: 'verifications/sipa-vetcare.pdf',
            ),
            // Pending medicine stores for Admin queue
            'Apotek Satwa Nusantara' => $this->seedStore(
                email: 'arif@apoteksatwa.id',
                ownerName: 'drh. Arif Budiman',
                role: UserRole::MedicineSeller,
                storeName: 'Apotek Satwa Nusantara',
                slug: 'apotek-satwa-nusantara',
                type: StoreType::Medicine,
                city: 'Surabaya',
                mainCategory: 'Obat Dokter',
                status: VerificationStatus::Pending,
                adminId: null,
                license: 'SIPA-VET-3578-2026',
                vetSupervisor: 'drh. Arif Budiman (STRV-3509)',
                docPath: 'verifications/izin-apotek-satwa-nusantara.pdf',
            ),
            'VetMed Care Bandung' => $this->seedStore(
                email: 'admin@vetmedbdg.id',
                ownerName: 'Siti Aminah',
                role: UserRole::MedicineSeller,
                storeName: 'VetMed Care Bandung',
                slug: 'vetmed-care-bandung',
                type: StoreType::Medicine,
                city: 'Bandung',
                mainCategory: 'Obat Dokter',
                status: VerificationStatus::Pending,
                adminId: null,
                license: 'SIPA-VET-3273-2026',
                vetSupervisor: 'drh. Nadia Larasati (STRV-3174)',
                docPath: 'verifications/surat-izin-klinik-vetmed.jpg',
            ),
        ];

        // 3. Verified & Pending Pet Experts
        $expertNadia = $this->seedExpert(
            email: 'pakar@animora.id',
            name: 'drh. Nadia Larasati',
            specialty: 'Dokter Hewan Umum & Penyakit Kulit',
            specialtyCategory: 'Kesehatan Umum & Kulit',
            petFocus: 'Kucing',
            petNames: ['Kucing', 'Anjing'],
            petTypes: $petTypes,
            license: 'STRV-3174-2022',
            experienceYears: 6,
            rating: 4.9,
            reviewCount: 24,
            bio: 'Menangani skrining penyakit kulit, jamur, mata berair pada kucing, serta evaluasi hasil foto Mora AI sebelum pemberian obat berlabel dokter.',
            certifications: ['STRV Dokter Hewan Aktif (PDHI Jawa Barat)', 'Pelatihan Dermatologi Klinis Hewan Kecil'],
            chatRate: 45000,
            hireRate: 185000,
            schedule: 'Senin - Sabtu, 09.00 - 20.00 WIB',
            available: true,
            visual: 'expert-nadia',
            status: VerificationStatus::Verified,
            adminId: $admin->id,
        );

        $this->seedExpert(
            email: 'bagus.vet@animora.id',
            name: 'drh. Bagus Pradipta',
            specialty: 'Nutrisi Klinis & Pencernaan Hewan',
            specialtyCategory: 'Nutrisi Klinis',
            petFocus: 'Kucing & Anjing',
            petNames: ['Kucing', 'Anjing', 'Hewan Kecil'],
            petTypes: $petTypes,
            license: 'STRV-3201-2021',
            experienceYears: 8,
            rating: 4.8,
            reviewCount: 19,
            bio: 'Membantu penyusunan pola pakan sensitif untuk anjing dan kucing, pemulihan pasca sakit, serta pemilihan suplemen yang tepat.',
            certifications: ['STRV Dokter Hewan Klinis Hewan Kesayangan', 'Sertifikasi Nutrisi & Diet Terapeutik Hewan'],
            chatRate: 50000,
            hireRate: 210000,
            schedule: 'Selasa - Minggu, 10.00 - 21.00 WIB',
            available: true,
            visual: 'expert-bagus',
            status: VerificationStatus::Verified,
            adminId: $admin->id,
        );

        $this->seedExpert(
            email: 'raka.behavior@animora.id',
            name: 'Raka Mahendra, S.Pt.',
            specialty: 'Konsultan Perilaku & Pelatihan Anjing',
            specialtyCategory: 'Perilaku & Pelatihan',
            petFocus: 'Anjing',
            petNames: ['Anjing'],
            petTypes: $petTypes,
            license: 'CERT-ANIM-2023',
            experienceYears: 5,
            rating: 4.9,
            reviewCount: 15,
            bio: 'Pendampingan adaptasi anjing baru di rumah, pelatihan kepatuhan dasar, penanganan kecemasan berpisah, dan manajemen perilaku harian.',
            certifications: ['Certified Companion Animal Behavior Consultant', 'Pelatihan Kepatuhan Positif Hewan Peliharaan'],
            chatRate: 35000,
            hireRate: 150000,
            schedule: 'Setiap hari, 13.00 - 21.00 WIB',
            available: false,
            visual: 'expert-raka',
            status: VerificationStatus::Verified,
            adminId: $admin->id,
        );

        $this->seedExpert(
            email: 'clara.vet@animora.id',
            name: 'drh. Clara Wijaya',
            specialty: 'Spesialis Kesehatan Kucing Senior & Perilaku',
            specialtyCategory: 'Perilaku & Pelatihan',
            petFocus: 'Kucing',
            petNames: ['Kucing'],
            petTypes: $petTypes,
            license: 'STRV-3318-2020',
            experienceYears: 7,
            rating: 4.9,
            reviewCount: 21,
            bio: 'Fokus mendampingi perawatan kucing usia senior, masalah stres litter box, kesehatan gigi kucing, serta adaptasi kucing baru.',
            certifications: ['STRV Dokter Hewan Aktif', 'Feline Friendly Practice Certificate'],
            chatRate: 48000,
            hireRate: 195000,
            schedule: 'Senin - Jumat, 10.00 - 19.00 WIB',
            available: true,
            visual: 'expert-clara',
            status: VerificationStatus::Verified,
            adminId: $admin->id,
        );

        $this->seedExpert(
            email: 'hendra.vet@animora.id',
            name: 'drh. Hendra Gunawan',
            specialty: 'Dokter Hewan Khusus Anjing & Perawatan Telinga',
            specialtyCategory: 'Kesehatan Umum & Kulit',
            petFocus: 'Anjing',
            petNames: ['Anjing'],
            petTypes: $petTypes,
            license: 'STRV-3109-2019',
            experienceYears: 9,
            rating: 4.8,
            reviewCount: 17,
            bio: 'Berpengalaman menangani infeksi telinga anjing bertelinga panjang, alergi kulit musiman, dan pendampingan pasca tindakan klinik.',
            certifications: ['STRV Dokter Hewan Aktif', 'Workshop Otologi & Dermatologi Anjing'],
            chatRate: 55000,
            hireRate: 220000,
            schedule: 'Senin - Sabtu, 08.00 - 17.00 WIB',
            available: false,
            visual: 'expert-hendra',
            status: VerificationStatus::Verified,
            adminId: $admin->id,
        );

        $this->seedExpert(
            email: 'mira.avian@animora.id',
            name: 'drh. Mira Kusumawardani',
            specialty: 'Dokter Burung Kicau & Hewan Kecil',
            specialtyCategory: 'Burung & Eksotik',
            petFocus: 'Burung & Hewan Kecil',
            petNames: ['Burung', 'Hewan Kecil'],
            petTypes: $petTypes,
            license: 'STRV-3422-2023',
            experienceYears: 4,
            rating: 4.7,
            reviewCount: 11,
            bio: 'Menangani kesehatan burung kicau, parkit, kelinci, dan hamster mulai dari pencernaan, kebersihan sangkar, hingga pakan seimbang.',
            certifications: ['STRV Dokter Hewan Aktif', 'Avian & Exotic Companion Care Training'],
            chatRate: 40000,
            hireRate: 165000,
            schedule: 'Rabu - Minggu, 11.00 - 20.00 WIB',
            available: true,
            visual: 'expert-mira',
            status: VerificationStatus::Verified,
            adminId: $admin->id,
        );

        // Pending experts for Admin verification queue
        $this->seedExpert(
            email: 'kevin.vet@animora.id',
            name: 'drh. Kevin Pratama',
            specialty: 'Bedah Minor & Perawatan Luka Hewan',
            specialtyCategory: 'Kesehatan Umum & Kulit',
            petFocus: 'Kucing & Anjing',
            petNames: ['Kucing', 'Anjing'],
            petTypes: $petTypes,
            license: 'STRV-3175-2025',
            experienceYears: 4,
            rating: 0,
            reviewCount: 0,
            bio: 'Penanganan luka ringan hingga menengah dan perawatan pasca operasi hewan kecil.',
            certifications: ['STRV Dokter Hewan Aktif'],
            chatRate: 50000,
            hireRate: 200000,
            schedule: 'Senin - Jumat, 09.00 - 17.00 WIB',
            available: true,
            visual: 'expert-nadia',
            status: VerificationStatus::Pending,
            adminId: null,
            docPath: 'verifications/strv-drh-kevin-2025.pdf',
        );

        $this->seedExpert(
            email: 'citra.reptil@animora.id',
            name: 'drh. Citra Lestari',
            specialty: 'Kesehatan Reptil & Hewan Eksotik',
            specialtyCategory: 'Burung & Eksotik',
            petFocus: 'Reptil & Hewan Kecil',
            petNames: ['Reptil', 'Hewan Kecil'],
            petTypes: $petTypes,
            license: 'STRV-3321-2024',
            experienceYears: 5,
            rating: 0,
            reviewCount: 0,
            bio: 'Konsultasi perawatan reptil, kura-kura, dan mamalia kecil.',
            certifications: ['Sertifikat Kedokteran Hewan Eksotik'],
            chatRate: 55000,
            hireRate: 225000,
            schedule: 'Selasa - Sabtu, 10.00 - 18.00 WIB',
            available: true,
            visual: 'expert-mira',
            status: VerificationStatus::Pending,
            adminId: null,
            docPath: 'verifications/sertifikat-eksotik-citra.pdf',
        );

        if (! $expertNadia->reviews()->exists()) {
            ExpertReview::query()->create([
                'expert_profile_id' => $expertNadia->id,
                'user_id' => $rina->id,
                'pet_context' => 'Kucing Persia',
                'rating' => 5,
                'comment' => 'Penjelasan soal jamur kulit kucing sangat jelas dan salep yang disarankan langsung cocok.',
            ]);
        }

        // 4. Starter 12 Published Products + 2 Pending Medicines
        $productSpecs = [
            ['slug' => 'nutri-indoor-kucing-2kg', 'name' => 'NutriCare Indoor Kucing 2kg', 'store' => 'PawPantry Official', 'cat' => 'Makanan', 'pet' => 'Kucing', 'price' => 245000, 'stock' => 24, 'visual' => 'food-cat', 'isNew' => true, 'desc' => 'Pakan kering tinggi serat untuk kucing rumahan, menjaga berat badan stabil dan mengurangi bola bulu.', 'specs' => ['berat' => '2 kg', 'usia' => 'Dewasa (1+ tahun)', 'komposisi' => 'Protein salmon 32%, serat alami, prebiotik FOS']],
            ['slug' => 'optivet-tetes-mata-hewan', 'name' => 'OptiVet Tetes Mata Steril 10ml', 'store' => 'Apotek Satwa Sehat', 'cat' => 'Obat Dokter', 'pet' => 'Kucing', 'price' => 118000, 'stock' => 15, 'visual' => 'medicine-dropper', 'isNew' => true, 'desc' => 'Obat tetes mata berlabel dokter hewan untuk membantu meredakan iritasi ringan dan mata berair.', 'medicine' => ['label' => 'VET-RX-2026-0418', 'vet' => 'drh. Nadia Larasati', 'ingredients' => 'Sterile isotonic saline, chamomile extract, benzalkonium chloride 0.01%', 'dosage' => 'Teteskan 1 hingga 2 tetes pada mata yang teriritasi, 2 kali sehari selama maksimal 5 hari.', 'warning' => 'Hentikan pemakaian dan konsultasikan ke dokter hewan jika keluar cairan kuning pekat atau hewan menutup mata terus-menerus.', 'status' => ApprovalStatus::Approved]],
            ['slug' => 'kasur-linen-bulat-minimalis', 'name' => 'Kasur Linen Bulat Minimalis', 'store' => 'LoomPet Studio', 'cat' => 'Perlengkapan', 'pet' => 'Anjing', 'price' => 399000, 'stock' => 9, 'visual' => 'bed-linen', 'isNew' => true, 'desc' => 'Bantal tidur berbahan katun linen lembut dengan pinggiran empuk untuk menopang leher anjing dan kucing.', 'specs' => ['dimensi' => 'Diameter 60 cm', 'material' => 'Katun linen & isian dakron silikon', 'perawatan' => 'Sarung luar dapat dilepas dan dicuci mesin']],
            ['slug' => 'dermcare-salep-kulit-jamur', 'name' => 'DermCare Salep Kulit & Jamur 15g', 'store' => 'Klinik & Apotek VetCare', 'cat' => 'Obat Dokter', 'pet' => 'Kucing', 'price' => 135000, 'stock' => 19, 'visual' => 'medicine-tube', 'isNew' => false, 'desc' => 'Salep oles berlabel dokter untuk mengatasi area kulit kemerahan, kerak kering, dan jamur ringan.', 'medicine' => ['label' => 'VET-RX-2026-0792', 'vet' => 'drh. Bagus Pradipta', 'ingredients' => 'Miconazole nitrate 2%, zinc oxide, aloe vera soothing base', 'dosage' => 'Oleskan tipis pada area kulit bersih sebanyak 2 kali sehari. Gunakan collar pelindung agar tidak terjilat.', 'warning' => 'Hanya untuk pemakaian luar. Jika luka terbuka lebar atau bernanah, segera jadwalkan konsultasi dokter.', 'status' => ApprovalStatus::Approved]],
            ['slug' => 'mangkuk-keramik-beechwood', 'name' => 'Mangkuk Keramik Dudukan Kayu', 'store' => 'NordicPet Living', 'cat' => 'Perlengkapan', 'pet' => 'Kucing', 'price' => 165000, 'stock' => 18, 'visual' => 'bowl-ceramic', 'isNew' => false, 'desc' => 'Mangkuk keramik food-grade dengan dudukan kayu beech ergonomis agar posisi makan tetap nyaman.', 'specs' => ['kapasitas' => '400 ml', 'material' => 'Keramik matte & kayu beech solid', 'fitur' => 'Anti-slip, mudah dilepas untuk dicuci']],
            ['slug' => 'auriclean-cairan-telinga-hewan', 'name' => 'AuriClean Pembersih Telinga 60ml', 'store' => 'Apotek Satwa Sehat', 'cat' => 'Obat Dokter', 'pet' => 'Anjing', 'price' => 145000, 'stock' => 12, 'visual' => 'medicine-ear', 'isNew' => true, 'desc' => 'Cairan antiseptik berlabel dokter untuk melunakkan kotoran telinga dan mengurangi bau tidak sedap.', 'medicine' => ['label' => 'VET-RX-2026-1034', 'vet' => 'drh. Nadia Larasati', 'ingredients' => 'Salicylic acid 0.2%, lactic acid, calendula extract', 'dosage' => 'Teteskan 3 hingga 5 tetes ke lubang telinga, pijat pangkal telinga 20 detik, lalu seka dengan kapas bersih.', 'warning' => 'Jangan digunakan jika gendang telinga dicurigai robek atau hewan memiringkan kepala berlebihan.', 'status' => ApprovalStatus::Approved]],
            ['slug' => 'kalung-nylon-anyam-sage', 'name' => 'Kalung Nylon Anyam Buckle Hitam', 'store' => 'LoomPet Studio', 'cat' => 'Aksesoris', 'pet' => 'Anjing', 'price' => 89000, 'stock' => 31, 'visual' => 'collar-sage', 'isNew' => false, 'desc' => 'Kalung harian ringan berbahan anyaman nylon lembut dengan pengunci logam matte dan tag nama kulit.', 'specs' => ['ukuran' => 'Adjustable 26 cm - 42 cm', 'material' => 'Nylon anyam halus & buckle alloy matte', 'bobot' => '48 gram']],
            ['slug' => 'tas-travel-hewan-breathable', 'name' => 'Tas Travel Hewan Jendela Mesh', 'store' => 'NordicPet Living', 'cat' => 'Perlengkapan', 'pet' => 'Kucing', 'price' => 420000, 'stock' => 7, 'visual' => 'carrier-travel', 'isNew' => true, 'desc' => 'Tas jinjing kokoh dengan sirkulasi udara tiga sisi untuk perjalanan aman ke klinik maupun luar kota.', 'specs' => ['kapasitas' => 'Maksimal beban 8 kg', 'dimensi' => '44 cm x 28 cm x 30 cm', 'fitur' => 'Alas lipat dapat dicuci & kait pengaman collar']],
            ['slug' => 'sisir-grooming-kayu-halus', 'name' => 'Sisir Grooming Kayu Bulu Halus', 'store' => 'PawPantry Official', 'cat' => 'Perlengkapan', 'pet' => 'Kucing', 'price' => 110000, 'stock' => 22, 'visual' => 'grooming-brush', 'isNew' => false, 'desc' => 'Sisir pin baja berujung bulat dengan gagang kayu ergonomis untuk mengangkat bulu rontok tanpa melukai kulit.', 'specs' => ['material' => 'Kayu beech & pin stainless berujung bulat', 'cocokUntuk' => 'Bulu pendek hingga panjang']],
            ['slug' => 'prodigest-pakan-anjing-sensitif', 'name' => 'ProDigest Pakan Anjing Sensitif 3kg', 'store' => 'PawPantry Official', 'cat' => 'Makanan', 'pet' => 'Anjing', 'price' => 315000, 'stock' => 14, 'visual' => 'food-dog', 'isNew' => false, 'desc' => 'Formula pakan rendah alergen dengan protein domba dan prebiotik untuk pencernaan anjing yang sensitif.', 'specs' => ['berat' => '3 kg', 'protein' => 'Domba & beras merah (single animal protein)', 'manfaat' => 'Membantu feses lebih padat dan mengurangi gatal kulit']],
            ['slug' => 'avi-seed-mix-burung-harian', 'name' => 'AviSeed Campuran Biji Burung 500g', 'store' => 'Kicau Alam Nusantara', 'cat' => 'Makanan', 'pet' => 'Burung', 'price' => 68000, 'stock' => 40, 'visual' => 'food-bird', 'isNew' => false, 'desc' => 'Campuran biji milet putih, kenari, dan flaxseed bersih tanpa debu untuk burung kicau dan parkit.', 'specs' => ['berat' => '500 g', 'komposisi' => 'Milet putih, biji kenari, niger, flaxseed']],
            ['slug' => 'aqua-filter-mineral-ikan', 'name' => 'AquaPure Penjernih Air Akuarium', 'store' => 'AquaNest Store', 'cat' => 'Perlengkapan', 'pet' => 'Ikan', 'price' => 75000, 'stock' => 28, 'visual' => 'care-aqua', 'isNew' => false, 'desc' => 'Kondisioner air netral untuk mengikat klorin dan menjaga kestabilan pH air tawar bagi ikan hias.', 'specs' => ['volume' => '250 ml', 'dosis' => '5 ml per 40 liter air saat pergantian air']],
            // Pending medicines for Admin curation queue
            ['slug' => 'fleashield-spot-on-kucing', 'name' => 'FleaShield Spot-On Kucing 0.5ml', 'store' => 'Apotek Satwa Sehat', 'cat' => 'Obat Dokter', 'pet' => 'Kucing', 'price' => 165000, 'stock' => 20, 'visual' => 'medicine-dropper', 'isNew' => true, 'desc' => 'Obat tetes tengkuk anti kutu dan tungau untuk kucing dengan label dokter hewan.', 'medicine' => ['label' => 'VET-RX-2026-1190', 'vet' => 'drh. Nadia Larasati', 'ingredients' => 'Fipronil 9.8%, (S)-methoprene 11.8%', 'dosage' => 'Teteskan 1 pipet penuh di kulit tengkuk belakang kepala setiap 30 hari sekali.', 'warning' => 'Jangan diaplikasikan pada anak kucing usia di bawah 8 minggu atau berat di bawah 1 kg.', 'status' => ApprovalStatus::Pending]],
            ['slug' => 'gastrocalm-suspensi-pencernaan', 'name' => 'GastroCalm Suspensi Pencernaan 30ml', 'store' => 'Klinik & Apotek VetCare', 'cat' => 'Obat Dokter', 'pet' => 'Anjing', 'price' => 142000, 'stock' => 14, 'visual' => 'medicine-ear', 'isNew' => true, 'desc' => 'Suspensi oral berlabel dokter hewan untuk meredakan diare ringan pada anjing.', 'medicine' => ['label' => 'VET-RX-2026-1204', 'vet' => 'drh. Bagus Pradipta', 'ingredients' => 'Kaolin 200mg/ml, Pectin 15mg/ml, Zinc gluconate', 'dosage' => 'Berikan 1 ml per 2 kg berat badan, 2 kali sehari setelah makan.', 'warning' => 'Jika diare disertai darah atau demam tinggi lebih dari 24 jam, segera bawa ke klinik.', 'status' => ApprovalStatus::Pending]],
        ];

        $seededProducts = [];
        foreach ($productSpecs as $spec) {
            $isMedicine = isset($spec['medicine']);
            $product = Product::query()->updateOrCreate(
                ['slug' => $spec['slug']],
                [
                    'store_id' => $stores[$spec['store']]->id,
                    'category_id' => $categories[$spec['cat']]->id,
                    'pet_type_id' => $petTypes[$spec['pet']]->id,
                    'name' => $spec['name'],
                    'short_description' => $spec['desc'],
                    'description' => $spec['desc'],
                    'specs' => $spec['specs'] ?? null,
                    'price' => $spec['price'],
                    'stock' => $spec['stock'],
                    'visual_key' => $spec['visual'],
                    'is_medicine' => $isMedicine,
                    'is_new' => $spec['isNew'],
                    'is_active' => true,
                ],
            );

            if ($isMedicine) {
                $med = $spec['medicine'];
                $isApproved = $med['status'] === ApprovalStatus::Approved;
                MedicineDetail::query()->updateOrCreate(
                    ['product_id' => $product->id],
                    [
                        'doctor_label_number' => $med['label'],
                        'doctor_label_image_path' => 'medicine-labels/'.$spec['slug'].'.jpg',
                        'verified_doctor_name' => $med['vet'],
                        'active_ingredients' => $med['ingredients'],
                        'dosage_instruction' => $med['dosage'],
                        'warnings' => $med['warning'],
                        'approval_status' => $med['status'],
                        'approved_by' => $isApproved ? $admin->id : null,
                        'approved_at' => $isApproved ? now() : null,
                    ],
                );
            }

            $seededProducts[$spec['slug']] = $product;
        }

        // 5. Education Articles & Initial Comments
        $articlesData = [
            ['slug' => 'mengenali-jamur-kulit-kucing-sejak-dini', 'title' => 'Mengenali Tanda Awal Jamur Kulit Kucing Sebelum Menyebar', 'cat' => 'Kesehatan', 'pet' => 'Kucing', 'visual' => 'edu-skin', 'readTime' => '4 menit baca', 'featured' => true, 'side' => false, 'excerpt' => 'Bercak melingkar, kerak tipis, dan kebiasaan menggaruk di area leher atau telinga sering menjadi sinyal awal infeksi jamur ringan.', 'content' => ['Infeksi jamur kulit seperti ringworm pada kucing kerap bermula dari area kepala, telinga, atau leher sebelum menyebar ke bagian tubuh lain.', 'Langkah awal yang aman adalah mengisolasi alas tidur yang lembab, menyisir bulu perlahan, serta memotret area kemerahan lewat Mora AI Scan.'], 'related' => ['dermcare-salep-kulit-jamur', 'sisir-grooming-kayu-halus']],
            ['slug' => 'memahami-label-dokter-pada-obat-hewan', 'title' => 'Cara Membaca Informasi Label Dokter pada Obat Hewan', 'cat' => 'Kesehatan', 'pet' => 'Kucing', 'visual' => 'edu-medicine', 'readTime' => '3 menit baca', 'featured' => false, 'side' => true, 'excerpt' => 'Kenali nomor registrasi label, kandungan aktif, batas dosis harian, dan tanda peringatan sebelum memberikan obat.', 'content' => ['Setiap obat hewan di Animora berasal dari penjual obat terverifikasi dan mencantumkan nomor label dokter, komposisi aktif, dosis, serta peringatan.'], 'related' => ['optivet-tetes-mata-hewan', 'auriclean-cairan-telinga-hewan']],
            ['slug' => 'nutrisi-harian-kucing-rumahan', 'title' => 'Menjaga Berat Badan Ideal Kucing Rumahan dengan Serat Seimbang', 'cat' => 'Nutrisi', 'pet' => 'Kucing', 'visual' => 'edu-nutrition', 'readTime' => '4 menit baca', 'featured' => false, 'side' => true, 'excerpt' => 'Kucing indoor membutuhkan kadar kalori terkontrol dan serat alami untuk mencegah bola bulu.', 'content' => ['Pilih pakan dengan protein hewani terukur, serat prebiotik, dan jadwalkan waktu bermain rutin setiap hari.'], 'related' => ['nutri-indoor-kucing-2kg', 'mangkuk-keramik-beechwood']],
            ['slug' => 'perawatan-telinga-anjing-rutin', 'title' => 'Panduan Aman Membersihkan Telinga Anjing Tanpa Melukai Saluran Dalam', 'cat' => 'Perawatan', 'pet' => 'Anjing', 'visual' => 'edu-ear', 'readTime' => '3 menit baca', 'featured' => false, 'side' => true, 'excerpt' => 'Pelajari teknik pembersihan ringan menggunakan cairan antiseptik khusus hewan.', 'content' => ['Gunakan cairan pembersih telinga hewan, pijat pangkal telinga perlahan 20 detik, lalu usap kapas bersih tanpa mendorong ke dalam.'], 'related' => ['auriclean-cairan-telinga-hewan']],
            ['slug' => 'mengatasi-mata-berair-ringan-pada-kucing', 'title' => 'Langkah Pertolongan Pertama Saat Mata Kucing Berair Ringan', 'cat' => 'Kesehatan', 'pet' => 'Kucing', 'visual' => 'edu-eye', 'readTime' => '3 menit baca', 'featured' => false, 'side' => false, 'excerpt' => 'Debu dan bulu rontok sering memicu iritasi mata ringan. Ketahui kapan harus ke dokter.', 'content' => ['Bersihkan sudut mata memakai kasa steril lembab dari arah dalam ke luar. Jika cairan kekuningan, segera konsultasi dokter.'], 'related' => ['optivet-tetes-mata-hewan']],
            ['slug' => 'memilih-pakan-anjing-pencernaan-sensitif', 'title' => 'Memilih Formula Pakan untuk Anjing dengan Pencernaan Sensitif', 'cat' => 'Nutrisi', 'pet' => 'Anjing', 'visual' => 'edu-dogfood', 'readTime' => '5 menit baca', 'featured' => false, 'side' => false, 'excerpt' => 'Protein tunggal dan prebiotik membantu meredakan feses lembek serta gatal kulit akibat sensitivitas makanan.', 'content' => ['Transisikan pakan baru secara bertahap selama 7 hari agar bakteri baik usus dapat beradaptasi dengan nyaman.'], 'related' => ['prodigest-pakan-anjing-sensitif']],
            ['slug' => 'grooming-mingguan-untuk-kurangi-bulu-rontok', 'title' => 'Rutinitas Menyisir Bulu untuk Mengurangi Kerontokan di Rumah', 'cat' => 'Perawatan', 'pet' => 'Kucing', 'visual' => 'edu-grooming', 'readTime' => '3 menit baca', 'featured' => false, 'side' => false, 'excerpt' => 'Menyisir bulu mati tiga kali seminggu membantu sirkulasi kulit sekaligus mencegah hairball.', 'content' => ['Gunakan sisir pin berujung bulat agar tidak menggores lapisan kulit sensitif hewan peliharaan.'], 'related' => ['sisir-grooming-kayu-halus']],
            ['slug' => 'persiapan-aman-membawa-hewan-ke-klinik', 'title' => 'Menyiapkan Tas Travel agar Hewan Tetap Tenang Saat Perjalanan', 'cat' => 'Perawatan', 'pet' => 'Kucing', 'visual' => 'edu-carrier', 'readTime' => '4 menit baca', 'featured' => false, 'side' => false, 'excerpt' => 'Biasakan hewan masuk ke tas travel di rumah sebelum jadwal pergi ke dokter agar stres tetap rendah.', 'content' => ['Pilih carrier dengan ventilasi tiga sisi dan alas yang mudah dicuci.'], 'related' => ['tas-travel-hewan-breathable']],
            ['slug' => 'kualitas-air-dan-pakan-burung-ikan-harian', 'title' => 'Menjaga Kualitas Air Akuarium & Biji Burung Bebas Debu', 'cat' => 'Nutrisi', 'pet' => 'Burung', 'visual' => 'edu-birdaqua', 'readTime' => '3 menit baca', 'featured' => false, 'side' => false, 'excerpt' => 'Kebersihan pakan biji burung dan kestabilan pH air tawar untuk ikan hias mencegah stres.', 'content' => ['Simpan pakan biji burung dalam wadah kedap udara dan gunakan kondisioner saat mengganti air akuarium.'], 'related' => ['avi-seed-mix-burung-harian', 'aqua-filter-mineral-ikan']],
        ];

        foreach ($articlesData as $art) {
            $article = EducationArticle::query()->updateOrCreate(
                ['slug' => $art['slug']],
                [
                    'author_id' => $expertNadia->user_id,
                    'pet_type_id' => $petTypes[$art['pet']]->id,
                    'title' => $art['title'],
                    'category' => $art['cat'],
                    'excerpt' => $art['excerpt'],
                    'content' => $art['content'],
                    'visual_key' => $art['visual'],
                    'read_time' => $art['readTime'],
                    'is_featured' => $art['featured'],
                    'is_featured_side' => $art['side'],
                    'is_discussion' => false,
                    'published_at' => now()->subDays(1),
                ],
            );

            $relIds = collect($art['related'])->map(fn (string $slug) => $seededProducts[$slug]->id)->all();
            $article->relatedProducts()->sync($relIds);

            if ($art['slug'] === 'mengenali-jamur-kulit-kucing-sejak-dini' && ! $article->comments()->exists()) {
                ArticleComment::query()->create([
                    'education_article_id' => $article->id,
                    'user_id' => $rina->id,
                    'author_name_snapshot' => 'Rina Kusuma',
                    'author_role_snapshot' => 'User',
                    'body' => 'Kucing saya kemarin sempat muncul kerak kecil di dekat kuping. Setelah cek lewat Mora AI lalu konsultasi ke drh. Nadia, ternyata jamur ringan dan cepat membaik.',
                ]);
            }
        }

        // 6. Sample AI Diagnosis & Consultation Sessions
        if (! AiDiagnosis::query()->where('user_id', $rina->id)->exists()) {
            $scan = AiDiagnosis::query()->create([
                'user_id' => $rina->id,
                'pet_type_id' => $petTypes['Kucing']->id,
                'pet_type_label' => 'Kucing',
                'title' => 'Iritasi Kulit & Bulu Rontok',
                'user_notes' => 'Ada bercak kemerahan melingkar di dekat leher dan kucing sering menggaruk sejak 3 hari lalu.',
                'preset_key' => 'skin',
                'ai_summary' => 'Berdasarkan pola kemerahan lokal dan kerontokan bulu di area leher, kondisi ini mengarah pada indikasi awal dermatitis kontak atau infeksi jamur kulit ringan.',
                'urgency_level' => AiUrgencyLevel::MonitorAndConsult,
                'recommended_solutions' => [
                    'Jaga area kulit tetap kering dan bersihkan perlengkapan tidur hewan dengan air hangat.',
                    'Hindari kucing menjilati area kemerahan sementara waktu.',
                    'Teruskan hasil foto ini ke Ahli Pakar Hewan jika bercak melebar dalam 48 jam.',
                ],
                'disclaimer' => 'Hasil analisis AI bersifat skrining awal dan tidak menggantikan pemeriksaan fisik dokter hewan.',
                'ai_provider' => 'animora-clinical-screening-v1',
                'status' => 'completed',
            ]);

            $scan->recommendedProducts()->attach([
                $seededProducts['dermcare-salep-kulit-jamur']->id => ['relevance_reason' => 'Perawatan jamur ringan', 'sort_order' => 0],
                $seededProducts['sisir-grooming-kayu-halus']->id => ['relevance_reason' => 'Kebersihan bulu area kulit', 'sort_order' => 1],
            ]);

            $consultation = Consultation::query()->firstOrCreate(
                ['consultation_code' => 'CNS-2026-0081'],
                [
                    'user_id' => $rina->id,
                    'expert_profile_id' => $expertNadia->id,
                    'type' => ConsultationType::Chat,
                    'ai_diagnosis_id' => $scan->id,
                    'pet_name_type' => 'Milo (Kucing Persia, 2 thn)',
                    'notes' => 'Evaluasi hasil scan jamur kulit leher kucing.',
                    'status' => ConsultationStatus::Active,
                    'fee' => 45000,
                    'payment_status' => PaymentStatus::Paid,
                    'started_at' => now()->subHour(),
                ],
            );

            if (! $consultation->messages()->exists()) {
                $consultation->messages()->create([
                    'sender_id' => $rina->id,
                    'sender_role' => 'user',
                    'message_type' => 'ai_scan_share',
                    'message' => 'Dok, saya melampirkan hasil Mora AI Scan kucing saya. Bercaknya di leher apakah aman pakai salep DermCare?',
                    'ai_diagnosis_id' => $scan->id,
                ]);
            }

            Consultation::query()->firstOrCreate(
                ['consultation_code' => 'HIRE-2026-081'],
                [
                    'user_id' => $rina->id,
                    'expert_profile_id' => $expertNadia->id,
                    'type' => ConsultationType::Hire,
                    'pet_name_type' => 'Milo (Kucing Persia)',
                    'notes' => 'Pendampingan perawatan jamur kulit 7 hari + evaluasi pola makan bulu rontok.',
                    'status' => ConsultationStatus::Requested,
                    'fee' => 185000,
                    'payment_status' => PaymentStatus::Unpaid,
                    'scheduled_at' => now()->addDays(2),
                ],
            );
        }

        // 7. Sample Multi-Store Orders, Dispute, & Payouts
        if (! Order::query()->where('order_number', 'ORD-ANM-10421')->exists()) {
            $order = Order::query()->create([
                'order_number' => 'ORD-ANM-10421',
                'user_id' => $rina->id,
                'subtotal' => 363000,
                'shipping_total' => 18000,
                'discount_total' => 0,
                'grand_total' => 381000,
                'payment_method' => PaymentMethod::VirtualAccount,
                'payment_status' => PaymentStatus::Paid,
                'payment_reference' => 'CONF-10421',
                'paid_at' => now()->subDay(),
                'shipping_recipient_name' => 'Rina Kusuma',
                'shipping_phone' => '081234567890',
                'shipping_address_line_1' => 'Jl. Diponegoro No. 48, Citarum',
                'shipping_city' => 'Bandung',
                'shipping_province' => 'Jawa Barat',
                'shipping_postal_code' => '40115',
            ]);

            $so1 = StoreOrder::query()->create([
                'order_id' => $order->id,
                'store_id' => $stores['PawPantry Official']->id,
                'invoice_code' => 'ORD-2408',
                'shipping_method' => 'reguler',
                'shipping_cost' => 0,
                'subtotal' => 245000,
                'status' => OrderStatus::Shipped,
                'courier_name' => 'JNE Reguler',
                'tracking_number' => 'JNE-99104281',
                'shipped_at' => now()->subHours(6),
            ]);
            OrderItem::query()->create([
                'store_order_id' => $so1->id,
                'product_id' => $seededProducts['nutri-indoor-kucing-2kg']->id,
                'product_name_snapshot' => 'NutriCare Indoor Kucing 2kg',
                'unit_price_snapshot' => 245000,
                'is_medicine_snapshot' => false,
                'qty' => 1,
                'line_total' => 245000,
            ]);

            $so2 = StoreOrder::query()->create([
                'order_id' => $order->id,
                'store_id' => $stores['Apotek Satwa Sehat']->id,
                'invoice_code' => 'ORD-2409',
                'shipping_method' => 'ekspres',
                'shipping_cost' => 18000,
                'subtotal' => 118000,
                'status' => OrderStatus::Processing,
                'courier_name' => 'SiCepat Best',
            ]);
            OrderItem::query()->create([
                'store_order_id' => $so2->id,
                'product_id' => $seededProducts['optivet-tetes-mata-hewan']->id,
                'product_name_snapshot' => 'OptiVet Tetes Mata Steril 10ml',
                'unit_price_snapshot' => 118000,
                'is_medicine_snapshot' => true,
                'qty' => 1,
                'line_total' => 118000,
            ]);

            $orderDisputed = Order::query()->create([
                'order_number' => 'ORD-ANM-10410',
                'user_id' => $taufik->id,
                'subtotal' => 399000,
                'shipping_total' => 0,
                'discount_total' => 0,
                'grand_total' => 399000,
                'payment_method' => PaymentMethod::Qris,
                'payment_status' => PaymentStatus::Paid,
                'payment_reference' => 'CONF-10410',
                'paid_at' => now()->subDays(2),
                'shipping_recipient_name' => 'Taufik Hidayat',
                'shipping_phone' => '081298765432',
                'shipping_address_line_1' => 'Jl. Sudirman No. 12',
                'shipping_city' => 'Jakarta',
                'shipping_province' => 'DKI Jakarta',
                'shipping_postal_code' => '10220',
            ]);
            $soDispute = StoreOrder::query()->create([
                'order_id' => $orderDisputed->id,
                'store_id' => $stores['LoomPet Studio']->id,
                'invoice_code' => 'ORD-2405',
                'shipping_method' => 'reguler',
                'shipping_cost' => 0,
                'subtotal' => 399000,
                'status' => OrderStatus::Shipped,
                'courier_name' => 'JNE Reguler',
                'tracking_number' => 'JNE-77218821',
            ]);
            OrderItem::query()->create([
                'store_order_id' => $soDispute->id,
                'product_id' => $seededProducts['kasur-linen-bulat-minimalis']->id,
                'product_name_snapshot' => 'Kasur Linen Bulat Minimalis',
                'unit_price_snapshot' => 399000,
                'is_medicine_snapshot' => false,
                'qty' => 1,
                'line_total' => 399000,
            ]);

            OrderDispute::query()->create([
                'store_order_id' => $soDispute->id,
                'opened_by' => $taufik->id,
                'reason' => 'Ukuran kasur tidak sesuai spesifikasi',
                'description' => 'Pelanggan meminta penukaran ukuran sesuai deskripsi katalog.',
                'status' => 'open',
            ]);
        }

        if (! StorePayout::query()->exists()) {
            StorePayout::query()->create([
                'recipient_user_id' => $stores['Apotek Satwa Sehat']->user_id,
                'store_id' => $stores['Apotek Satwa Sehat']->id,
                'recipient_name_snapshot' => 'Apotek Satwa Sehat',
                'role_label_snapshot' => 'Penjual Obat',
                'amount' => 1450000,
                'bank_name' => 'BCA',
                'account_number' => '8821',
                'account_holder' => 'Hendra Wijaya',
                'status' => 'pending',
            ]);

            StorePayout::query()->create([
                'recipient_user_id' => $expertNadia->user_id,
                'store_id' => null,
                'recipient_name_snapshot' => 'drh. Nadia Larasati',
                'role_label_snapshot' => 'Ahli Pakar',
                'amount' => 860000,
                'bank_name' => 'Mandiri',
                'account_number' => '4410',
                'account_holder' => 'drh. Nadia Larasati',
                'status' => 'pending',
            ]);
        }
    }

    /**
     * Create or update a user account idempotently.
     */
    private function seedUser(
        string $email,
        string $name,
        UserRole $role,
        string $city,
        ?string $petFocus = null,
    ): User {
        return User::query()->firstOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => 'password',
                'auth_provider' => 'email',
                'role' => $role,
                'city' => $city,
                'pet_focus' => $petFocus,
                'email_verified_at' => now(),
                'is_active' => true,
            ],
        );
    }

    /**
     * Create or update a merchant user and associated store idempotently.
     */
    private function seedStore(
        string $email,
        string $ownerName,
        UserRole $role,
        string $storeName,
        string $slug,
        StoreType $type,
        string $city,
        string $mainCategory,
        VerificationStatus $status,
        ?int $adminId,
        ?string $license = null,
        ?string $vetSupervisor = null,
        ?string $docPath = null,
    ): Store {
        $owner = $this->seedUser($email, $ownerName, $role, $city);

        return Store::query()->updateOrCreate(
            ['user_id' => $owner->id],
            [
                'name' => $storeName,
                'slug' => $slug,
                'type' => $type,
                'city' => $city,
                'main_category' => $mainCategory,
                'license_number' => $license,
                'vet_supervisor_name' => $vetSupervisor,
                'verification_document_path' => $docPath,
                'verification_status' => $status,
                'verified_by' => $status === VerificationStatus::Verified ? $adminId : null,
                'verified_at' => $status === VerificationStatus::Verified ? now() : null,
                'is_active' => true,
            ],
        );
    }

    /**
     * Create or update a pet expert account, profile, and pet type links idempotently.
     *
     * @param  list<string>  $petNames
     * @param  list<string>  $certifications
     * @param  Collection<string, PetType>  $petTypes
     */
    private function seedExpert(
        string $email,
        string $name,
        string $specialty,
        string $specialtyCategory,
        string $petFocus,
        array $petNames,
        $petTypes,
        string $license,
        int $experienceYears,
        float $rating,
        int $reviewCount,
        string $bio,
        array $certifications,
        int $chatRate,
        int $hireRate,
        string $schedule,
        bool $available,
        string $visual,
        VerificationStatus $status,
        ?int $adminId,
        ?string $docPath = null,
    ): ExpertProfile {
        $user = $this->seedUser($email, $name, UserRole::Expert, 'Jakarta');

        $profile = ExpertProfile::query()->updateOrCreate(
            ['user_id' => $user->id],
            [
                'specialty' => $specialty,
                'specialty_category' => $specialtyCategory,
                'pet_focus' => $petFocus,
                'bio' => $bio,
                'license_number' => $license,
                'certificate_path' => $docPath ?? "verifications/{$license}.pdf",
                'certifications' => $certifications,
                'experience_years' => $experienceYears,
                'schedule_summary' => $schedule,
                'chat_rate' => $chatRate,
                'hire_rate' => $hireRate,
                'is_available' => $available,
                'visual_key' => $visual,
                'verification_status' => $status,
                'verified_by' => $status === VerificationStatus::Verified ? $adminId : null,
                'verified_at' => $status === VerificationStatus::Verified ? now() : null,
                'rating_avg' => $rating,
                'review_count' => $reviewCount,
            ],
        );

        $ids = collect($petNames)
            ->map(fn (string $petName) => $petTypes->get($petName)?->id)
            ->filter()
            ->values()
            ->all();

        if ($ids !== []) {
            $profile->petTypes()->sync($ids);
        }

        return $profile;
    }
}
