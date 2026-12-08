<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    /**
     * Return REST API health status for the React frontend.
     */
    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'Animora Backend REST API',
            'version' => '1.0.0',
        ]);
    }

    /**
     * Return products list with optional category, pet type, seller type, price, and search filters.
     */
    public function products(Request $request): JsonResponse
    {
        $items = $this->starterProducts();

        $search = strtolower(trim((string) $request->query('search', '')));
        $category = (string) $request->query('category', '');
        $petType = (string) $request->query('pet_type', '');
        $sellerType = (string) $request->query('seller_type', '');
        $maxPrice = $request->query('max_price');

        $filtered = array_values(array_filter($items, static function (array $product) use (
            $search,
            $category,
            $petType,
            $sellerType,
            $maxPrice
        ): bool {
            if ($search !== '') {
                $haystack = strtolower($product['name'].' '.$product['description'].' '.$product['category']);
                if (! str_contains($haystack, $search)) {
                    return false;
                }
            }

            if ($category !== '' && $product['category'] !== $category) {
                return false;
            }

            if ($petType !== '' && $product['petType'] !== $petType) {
                return false;
            }

            if ($sellerType !== '' && $product['sellerType'] !== $sellerType) {
                return false;
            }

            if ($maxPrice !== null && is_numeric($maxPrice) && $product['price'] > (int) $maxPrice) {
                return false;
            }

            return true;
        }));

        return response()->json([
            'data' => $filtered,
            'meta' => [
                'total' => count($filtered),
            ],
        ]);
    }

    /**
     * Return a single product detail by slug.
     */
    public function showProduct(string $slug): JsonResponse
    {
        foreach ($this->starterProducts() as $product) {
            if ($product['slug'] === $slug) {
                return response()->json(['data' => $product]);
            }
        }

        return response()->json([
            'message' => 'Produk tidak ditemukan.',
        ], 404);
    }

    /**
     * Return verified pet experts available for chat or hire.
     */
    public function experts(): JsonResponse
    {
        return response()->json([
            'data' => [
                [
                    'id' => 'exp-1',
                    'name' => 'drh. Nadia Larasati',
                    'specialty' => 'Dokter Hewan Umum & Penyakit Kulit',
                    'specialtyCategory' => 'Kesehatan Umum & Kulit',
                    'petFocus' => 'Kucing',
                    'petTypes' => ['Kucing', 'Anjing'],
                    'license' => 'STRV-3174-2022',
                    'experienceYears' => 6,
                    'rating' => 4.9,
                    'reviewCount' => 24,
                    'bio' => 'Menangani skrining penyakit kulit, jamur, mata berair pada kucing, serta evaluasi hasil foto Mora AI sebelum pemberian obat berlabel dokter.',
                    'certifications' => [
                        'STRV Dokter Hewan Aktif (PDHI Jawa Barat)',
                        'Pelatihan Dermatologi Klinis Hewan Kecil',
                    ],
                    'chatRate' => 45000,
                    'hireRate' => 185000,
                    'schedule' => 'Senin - Sabtu, 09.00 - 20.00 WIB',
                    'available' => true,
                    'statusLabel' => 'Tersedia',
                    'visual' => 'expert-nadia',
                    'reviews' => [
                        [
                            'id' => 'rev-1',
                            'author' => 'Rina Kusuma',
                            'pet' => 'Kucing Persia',
                            'rating' => 5,
                            'comment' => 'Penjelasan soal jamur kulit kucing sangat jelas dan salep yang disarankan langsung cocok.',
                        ],
                        [
                            'id' => 'rev-2',
                            'author' => 'Taufik Hidayat',
                            'pet' => 'Kucing Domestik',
                            'rating' => 5,
                            'comment' => 'Cepat membalas chat dan mengevaluasi foto mata kucing saya dengan teliti.',
                        ],
                    ],
                ],
                [
                    'id' => 'exp-2',
                    'name' => 'drh. Bagus Pradipta',
                    'specialty' => 'Nutrisi Klinis & Pencernaan Hewan',
                    'specialtyCategory' => 'Nutrisi Klinis',
                    'petFocus' => 'Kucing & Anjing',
                    'petTypes' => ['Kucing', 'Anjing', 'Hewan Kecil'],
                    'license' => 'STRV-3201-2021',
                    'experienceYears' => 8,
                    'rating' => 4.8,
                    'reviewCount' => 19,
                    'bio' => 'Membantu penyusunan pola pakan sensitif untuk anjing dan kucing, pemulihan pasca sakit, serta pemilihan suplemen yang tepat.',
                    'certifications' => [
                        'STRV Dokter Hewan Klinis Hewan Kesayangan',
                        'Sertifikasi Nutrisi & Diet Terapeutik Hewan',
                    ],
                    'chatRate' => 50000,
                    'hireRate' => 210000,
                    'schedule' => 'Selasa - Minggu, 10.00 - 21.00 WIB',
                    'available' => true,
                    'statusLabel' => 'Tersedia',
                    'visual' => 'expert-bagus',
                    'reviews' => [
                        [
                            'id' => 'rev-3',
                            'author' => 'Bima Saputra',
                            'pet' => 'Anjing Golden Retriever',
                            'rating' => 5,
                            'comment' => 'Sangat terbantu menyusun transisi pakan untuk pencernaan anjing saya yang sensitif.',
                        ],
                    ],
                ],
                [
                    'id' => 'exp-3',
                    'name' => 'Raka Mahendra, S.Pt.',
                    'specialty' => 'Konsultan Perilaku & Pelatihan Anjing',
                    'specialtyCategory' => 'Perilaku & Pelatihan',
                    'petFocus' => 'Anjing',
                    'petTypes' => ['Anjing'],
                    'license' => 'CERT-ANIM-2023',
                    'experienceYears' => 5,
                    'rating' => 4.9,
                    'reviewCount' => 15,
                    'bio' => 'Pendampingan adaptasi anjing baru di rumah, pelatihan kepatuhan dasar, penanganan kecemasan berpisah, dan manajemen perilaku harian.',
                    'certifications' => [
                        'Certified Companion Animal Behavior Consultant',
                        'Pelatihan Kepatuhan Positif Hewan Peliharaan',
                    ],
                    'chatRate' => 35000,
                    'hireRate' => 150000,
                    'schedule' => 'Setiap hari, 13.00 - 21.00 WIB',
                    'available' => false,
                    'statusLabel' => 'Sedang Sibuk',
                    'visual' => 'expert-raka',
                    'reviews' => [
                        [
                            'id' => 'rev-4',
                            'author' => 'Dimas Pratama',
                            'pet' => 'Anjing Corgi',
                            'rating' => 5,
                            'comment' => 'Metode pelatihannya ramah dan mudah dipraktikkan sendiri di rumah bersama keluarga.',
                        ],
                    ],
                ],
                [
                    'id' => 'exp-4',
                    'name' => 'drh. Clara Wijaya',
                    'specialty' => 'Spesialis Kesehatan Kucing Senior & Perilaku',
                    'specialtyCategory' => 'Perilaku & Pelatihan',
                    'petFocus' => 'Kucing',
                    'petTypes' => ['Kucing'],
                    'license' => 'STRV-3318-2020',
                    'experienceYears' => 7,
                    'rating' => 4.9,
                    'reviewCount' => 21,
                    'bio' => 'Fokus mendampingi perawatan kucing usia senior, masalah stres litter box, kesehatan gigi kucing, serta adaptasi kucing baru.',
                    'certifications' => [
                        'STRV Dokter Hewan Aktif',
                        'Feline Friendly Practice Certificate',
                    ],
                    'chatRate' => 48000,
                    'hireRate' => 195000,
                    'schedule' => 'Senin - Jumat, 10.00 - 19.00 WIB',
                    'available' => true,
                    'statusLabel' => 'Tersedia',
                    'visual' => 'expert-clara',
                    'reviews' => [
                        [
                            'id' => 'rev-5',
                            'author' => 'Salsa Wijaya',
                            'pet' => 'Kucing British Shorthair',
                            'rating' => 5,
                            'comment' => 'Sabar menjawab pertanyaan detail soal kucing senior dan pola minumnya.',
                        ],
                    ],
                ],
                [
                    'id' => 'exp-5',
                    'name' => 'drh. Hendra Gunawan',
                    'specialty' => 'Dokter Hewan Khusus Anjing & Perawatan Telinga',
                    'specialtyCategory' => 'Kesehatan Umum & Kulit',
                    'petFocus' => 'Anjing',
                    'petTypes' => ['Anjing'],
                    'license' => 'STRV-3109-2019',
                    'experienceYears' => 9,
                    'rating' => 4.8,
                    'reviewCount' => 17,
                    'bio' => 'Berpengalaman menangani infeksi telinga anjing bertelinga panjang, alergi kulit musiman, dan pendampingan pasca tindakan klinik.',
                    'certifications' => [
                        'STRV Dokter Hewan Aktif',
                        'Workshop Otologi & Dermatologi Anjing',
                    ],
                    'chatRate' => 55000,
                    'hireRate' => 220000,
                    'schedule' => 'Senin - Sabtu, 08.00 - 17.00 WIB',
                    'available' => false,
                    'statusLabel' => 'Sedang Sibuk',
                    'visual' => 'expert-hendra',
                    'reviews' => [
                        [
                            'id' => 'rev-6',
                            'author' => 'Andi Nugroho',
                            'pet' => 'Anjing Beagle',
                            'rating' => 5,
                            'comment' => 'Penjelasan pembersihan telinga sangat membantu mencegah infeksi berulang.',
                        ],
                    ],
                ],
                [
                    'id' => 'exp-6',
                    'name' => 'drh. Mira Kusumawardani',
                    'specialty' => 'Dokter Burung Kicau & Hewan Kecil',
                    'specialtyCategory' => 'Burung & Eksotik',
                    'petFocus' => 'Burung & Hewan Kecil',
                    'petTypes' => ['Burung', 'Hewan Kecil'],
                    'license' => 'STRV-3422-2023',
                    'experienceYears' => 4,
                    'rating' => 4.7,
                    'reviewCount' => 11,
                    'bio' => 'Menangani kesehatan burung kicau, parkit, kelinci, dan hamster mulai dari pencernaan, kebersihan sangkar, hingga pakan seimbang.',
                    'certifications' => [
                        'STRV Dokter Hewan Aktif',
                        'Avian & Exotic Companion Care Training',
                    ],
                    'chatRate' => 40000,
                    'hireRate' => 165000,
                    'schedule' => 'Rabu - Minggu, 11.00 - 20.00 WIB',
                    'available' => true,
                    'statusLabel' => 'Tersedia',
                    'visual' => 'expert-mira',
                    'reviews' => [
                        [
                            'id' => 'rev-7',
                            'author' => 'Fajar Setiawan',
                            'pet' => 'Burung Parkit',
                            'rating' => 5,
                            'comment' => 'Jarang ada pakar khusus burung yang mudah dihubungi via chat. Sangat membantu.',
                        ],
                    ],
                ],
            ],
        ]);
    }

    /**
     * Stub endpoint for AI Agent photo analysis (ready for Vision AI integration).
     */
    public function aiScan(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pet_type' => ['required', 'string', 'max:50'],
            'notes' => ['nullable', 'string', 'max:500'],
            'preset_id' => ['nullable', 'string', 'max:60'],
        ]);

        return response()->json([
            'data' => [
                'petType' => $validated['pet_type'],
                'urgency' => 'Pantau & Konsultasi',
                'summary' => 'Indikasi awal berdasarkan foto dan keluhan mengarah pada iritasi ringan yang memerlukan pembersihan area terkait dan pemantauan 48 jam.',
                'solutions' => [
                    'Jaga kebersihan area kulit atau mata hewan dengan perlengkapan steril.',
                    'Gunakan produk perawatan atau obat berlabel dokter sesuai aturan pakai.',
                    'Lanjutkan konsultasi ke Ahli Pakar Animora jika gejala tidak membaik.',
                ],
                'recommendedProductIds' => ['prod-4', 'prod-9', 'prod-3'],
                'disclaimer' => 'Hasil analisis AI bersifat skrining awal dan tidak menggantikan pemeriksaan fisik dokter hewan.',
            ],
        ]);
    }

    /**
     * Store a community discussion comment on an education article.
     */
    public function storeArticleComment(Request $request, string $slug): JsonResponse
    {
        $validated = $request->validate([
            'author' => ['required', 'string', 'max:100'],
            'role' => ['nullable', 'string', 'max:40'],
            'text' => ['required', 'string', 'max:1000'],
        ]);

        return response()->json([
            'data' => [
                'slug' => $slug,
                'author' => $validated['author'],
                'role' => ($validated['role'] ?? null) ?: 'User',
                'text' => $validated['text'],
            ],
        ], 201);
    }

    /**
     * Starter product dataset matching the frontend contract until DB migrations are built.
     *
     * @return array<int, array<string, mixed>>
     */
    private function starterProducts(): array
    {
        return [
            [
                'id' => 'prod-1',
                'slug' => 'nutri-indoor-kucing-2kg',
                'name' => 'NutriCare Indoor Kucing 2kg',
                'description' => 'Pakan kering tinggi serat untuk kucing rumahan, menjaga berat badan stabil dan mengurangi bola bulu.',
                'price' => 245000,
                'category' => 'Makanan',
                'petType' => 'Kucing',
                'sellerName' => 'PawPantry Official',
                'sellerType' => 'Penjual Perlengkapan',
                'visual' => 'food-cat',
                'isNew' => true,
                'isMedicine' => false,
                'stock' => 24,
                'specs' => [
                    'berat' => '2 kg',
                    'usia' => 'Dewasa (1+ tahun)',
                    'komposisi' => 'Protein salmon 32%, serat alami, prebiotik FOS',
                ],
            ],
            [
                'id' => 'prod-2',
                'slug' => 'optivet-tetes-mata-hewan',
                'name' => 'OptiVet Tetes Mata Steril 10ml',
                'description' => 'Obat tetes mata berlabel dokter hewan untuk membantu meredakan iritasi ringan dan mata berair.',
                'price' => 118000,
                'category' => 'Obat Dokter',
                'petType' => 'Kucing',
                'sellerName' => 'Apotek Satwa Sehat',
                'sellerType' => 'Penjual Obat Terverifikasi',
                'visual' => 'medicine-dropper',
                'isNew' => true,
                'isMedicine' => true,
                'stock' => 15,
                'doctorLabel' => [
                    'labelNumber' => 'VET-RX-2026-0418',
                    'verifiedBy' => 'drh. Nadia Larasati (Terverifikasi Admin)',
                    'activeIngredients' => 'Sterile isotonic saline, chamomile extract, benzalkonium chloride 0.01%',
                    'dosage' => 'Teteskan 1 hingga 2 tetes pada mata yang teriritasi, 2 kali sehari selama maksimal 5 hari.',
                    'warning' => 'Hentikan pemakaian dan konsultasikan ke dokter hewan jika keluar cairan kuning pekat atau hewan menutup mata terus-menerus.',
                ],
            ],
            [
                'id' => 'prod-3',
                'slug' => 'kasur-linen-bulat-minimalis',
                'name' => 'Kasur Linen Bulat Minimalis',
                'description' => 'Bantal tidur berbahan katun linen lembut dengan pinggiran empuk untuk menopang leher anjing dan kucing.',
                'price' => 399000,
                'category' => 'Perlengkapan',
                'petType' => 'Anjing',
                'sellerName' => 'LoomPet Studio',
                'sellerType' => 'Penjual Perlengkapan',
                'visual' => 'bed-linen',
                'isNew' => true,
                'isMedicine' => false,
                'stock' => 9,
                'specs' => [
                    'dimensi' => 'Diameter 60 cm',
                    'material' => 'Katun linen & isian dakron silikon',
                    'perawatan' => 'Sarung luar dapat dilepas dan dicuci mesin',
                ],
            ],
            [
                'id' => 'prod-4',
                'slug' => 'dermcare-salep-kulit-jamur',
                'name' => 'DermCare Salep Kulit & Jamur 15g',
                'description' => 'Salep oles berlabel dokter untuk mengatasi area kulit kemerahan, kerak kering, dan jamur ringan.',
                'price' => 135000,
                'category' => 'Obat Dokter',
                'petType' => 'Kucing',
                'sellerName' => 'Klinik & Apotek VetCare',
                'sellerType' => 'Penjual Obat Terverifikasi',
                'visual' => 'medicine-tube',
                'isNew' => false,
                'isMedicine' => true,
                'stock' => 19,
                'doctorLabel' => [
                    'labelNumber' => 'VET-RX-2026-0792',
                    'verifiedBy' => 'drh. Bagus Pradipta (Terverifikasi Admin)',
                    'activeIngredients' => 'Miconazole nitrate 2%, zinc oxide, aloe vera soothing base',
                    'dosage' => 'Oleskan tipis pada area kulit bersih sebanyak 2 kali sehari. Gunakan collar pelindung agar tidak terjilat.',
                    'warning' => 'Hanya untuk pemakaian luar. Jika luka terbuka lebar atau bernanah, segera jadwalkan konsultasi dokter.',
                ],
            ],
            [
                'id' => 'prod-5',
                'slug' => 'mangkuk-keramik-beechwood',
                'name' => 'Mangkuk Keramik Dudukan Kayu',
                'description' => 'Mangkuk keramik food-grade dengan dudukan kayu beech ergonomis agar posisi makan tetap nyaman.',
                'price' => 165000,
                'category' => 'Perlengkapan',
                'petType' => 'Kucing',
                'sellerName' => 'NordicPet Living',
                'sellerType' => 'Penjual Perlengkapan',
                'visual' => 'bowl-ceramic',
                'isNew' => false,
                'isMedicine' => false,
                'stock' => 18,
                'specs' => [
                    'kapasitas' => '400 ml',
                    'material' => 'Keramik matte & kayu beech solid',
                    'fitur' => 'Anti-slip, mudah dilepas untuk dicuci',
                ],
            ],
            [
                'id' => 'prod-6',
                'slug' => 'auriclean-cairan-telinga-hewan',
                'name' => 'AuriClean Pembersih Telinga 60ml',
                'description' => 'Cairan antiseptik berlabel dokter untuk melunakkan kotoran telinga dan mengurangi bau tidak sedap.',
                'price' => 145000,
                'category' => 'Obat Dokter',
                'petType' => 'Anjing',
                'sellerName' => 'Apotek Satwa Sehat',
                'sellerType' => 'Penjual Obat Terverifikasi',
                'visual' => 'medicine-ear',
                'isNew' => true,
                'isMedicine' => true,
                'stock' => 12,
                'doctorLabel' => [
                    'labelNumber' => 'VET-RX-2026-1034',
                    'verifiedBy' => 'drh. Nadia Larasati (Terverifikasi Admin)',
                    'activeIngredients' => 'Salicylic acid 0.2%, lactic acid, calendula extract',
                    'dosage' => 'Teteskan 3 hingga 5 tetes ke lubang telinga, pijat pangkal telinga 20 detik, lalu seka dengan kapas bersih.',
                    'warning' => 'Jangan digunakan jika gendang telinga dicurigai robek atau hewan memiringkan kepala berlebihan.',
                ],
            ],
            [
                'id' => 'prod-7',
                'slug' => 'kalung-nylon-anyam-sage',
                'name' => 'Kalung Nylon Anyam Buckle Hitam',
                'description' => 'Kalung harian ringan berbahan anyaman nylon lembut dengan pengunci logam matte dan tag nama kulit.',
                'price' => 89000,
                'category' => 'Aksesoris',
                'petType' => 'Anjing',
                'sellerName' => 'LoomPet Studio',
                'sellerType' => 'Penjual Perlengkapan',
                'visual' => 'collar-sage',
                'isNew' => false,
                'isMedicine' => false,
                'stock' => 31,
                'specs' => [
                    'ukuran' => 'Adjustable 26 cm - 42 cm',
                    'material' => 'Nylon anyam halus & buckle alloy matte',
                    'bobot' => '48 gram',
                ],
            ],
            [
                'id' => 'prod-8',
                'slug' => 'tas-travel-hewan-breathable',
                'name' => 'Tas Travel Hewan Jendela Mesh',
                'description' => 'Tas jinjing kokoh dengan sirkulasi udara tiga sisi untuk perjalanan aman ke klinik maupun luar kota.',
                'price' => 420000,
                'category' => 'Perlengkapan',
                'petType' => 'Kucing',
                'sellerName' => 'NordicPet Living',
                'sellerType' => 'Penjual Perlengkapan',
                'visual' => 'carrier-travel',
                'isNew' => true,
                'isMedicine' => false,
                'stock' => 7,
                'specs' => [
                    'kapasitas' => 'Maksimal beban 8 kg',
                    'dimensi' => '44 cm x 28 cm x 30 cm',
                    'fitur' => 'Alas lipat dapat dicuci & kait pengaman collar',
                ],
            ],
            [
                'id' => 'prod-9',
                'slug' => 'sisir-grooming-kayu-halus',
                'name' => 'Sisir Grooming Kayu Bulu Halus',
                'description' => 'Sisir pin baja berujung bulat dengan gagang kayu ergonomis untuk mengangkat bulu rontok tanpa melukai kulit.',
                'price' => 110000,
                'category' => 'Perlengkapan',
                'petType' => 'Kucing',
                'sellerName' => 'PawPantry Official',
                'sellerType' => 'Penjual Perlengkapan',
                'visual' => 'grooming-brush',
                'isNew' => false,
                'isMedicine' => false,
                'stock' => 22,
                'specs' => [
                    'material' => 'Kayu beech & pin stainless berujung bulat',
                    'cocokUntuk' => 'Bulu pendek hingga panjang',
                ],
            ],
            [
                'id' => 'prod-10',
                'slug' => 'prodigest-pakan-anjing-sensitif',
                'name' => 'ProDigest Pakan Anjing Sensitif 3kg',
                'description' => 'Formula pakan rendah alergen dengan protein domba dan prebiotik untuk pencernaan anjing yang sensitif.',
                'price' => 315000,
                'category' => 'Makanan',
                'petType' => 'Anjing',
                'sellerName' => 'PawPantry Official',
                'sellerType' => 'Penjual Perlengkapan',
                'visual' => 'food-dog',
                'isNew' => false,
                'isMedicine' => false,
                'stock' => 14,
                'specs' => [
                    'berat' => '3 kg',
                    'protein' => 'Domba & beras merah (single animal protein)',
                    'manfaat' => 'Membantu feses lebih padat dan mengurangi gatal kulit',
                ],
            ],
            [
                'id' => 'prod-11',
                'slug' => 'avi-seed-mix-burung-harian',
                'name' => 'AviSeed Campuran Biji Burung 500g',
                'description' => 'Campuran biji milet putih, kenari, dan flaxseed bersih tanpa debu untuk burung kicau dan parkit.',
                'price' => 68000,
                'category' => 'Makanan',
                'petType' => 'Burung',
                'sellerName' => 'Kicau Alam Nusantara',
                'sellerType' => 'Penjual Perlengkapan',
                'visual' => 'food-bird',
                'isNew' => false,
                'isMedicine' => false,
                'stock' => 40,
                'specs' => [
                    'berat' => '500 g',
                    'komposisi' => 'Milet putih, biji kenari, niger, flaxseed',
                ],
            ],
            [
                'id' => 'prod-12',
                'slug' => 'aqua-filter-mineral-ikan',
                'name' => 'AquaPure Penjernih Air Akuarium',
                'description' => 'Kondisioner air netral untuk mengikat klorin dan menjaga kestabilan pH air tawar bagi ikan hias.',
                'price' => 75000,
                'category' => 'Perlengkapan',
                'petType' => 'Ikan',
                'sellerName' => 'AquaNest Store',
                'sellerType' => 'Penjual Perlengkapan',
                'visual' => 'care-aqua',
                'isNew' => false,
                'isMedicine' => false,
                'stock' => 28,
                'specs' => [
                    'volume' => '250 ml',
                    'dosis' => '5 ml per 40 liter air saat pergantian air',
                ],
            ],
        ];
    }
}
