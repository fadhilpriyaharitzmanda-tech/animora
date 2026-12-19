<?php

namespace App\Services;

use App\Enums\AiUrgencyLevel;
use App\Models\AiDiagnosis;
use App\Models\PetType;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class AiVisionService
{
    /**
     * Standard clinical disclaimer appended to every Mora AI scan response.
     */
    private const DISCLAIMER = 'Hasil analisis AI bersifat skrining awal dan tidak menggantikan pemeriksaan fisik dokter hewan.';

    /**
     * Standard daily Mora AI consultation limit per user account.
     */
    public const DAILY_AI_SCAN_LIMIT = 25;

    /**
     * Compute the remaining daily consultation quota for an authenticated user.
     *
     * @return array{usedToday: int, dailyLimit: int, remainingToday: int}
     */
    public function getUserQuota(User $user): array
    {
        $usedToday = AiDiagnosis::query()
            ->where('user_id', $user->id)
            ->whereDate('created_at', today())
            ->where(function ($query): void {
                $query->whereNull('ai_provider')
                    ->orWhere('ai_provider', '!=', 'animora-greeting-v1');
            })
            ->count();

        return $this->formatQuota($usedToday);
    }

    /**
     * Compute daily quota summary from an already-loaded collection of user diagnoses.
     *
     * @param  EloquentCollection<int, AiDiagnosis>  $diagnoses
     * @return array{usedToday: int, dailyLimit: int, remainingToday: int}
     */
    public function computeQuotaFromDiagnoses(EloquentCollection $diagnoses): array
    {
        $todayDate = today()->toDateString();

        $usedToday = $diagnoses
            ->filter(function (AiDiagnosis $diagnosis) use ($todayDate): bool {
                $isToday = $diagnosis->created_at?->toDateString() === $todayDate;
                $isGreeting = $diagnosis->ai_provider === 'animora-greeting-v1';

                return $isToday && ! $isGreeting;
            })
            ->count();

        return $this->formatQuota($usedToday);
    }

    /**
     * @return array{usedToday: int, dailyLimit: int, remainingToday: int}
     */
    private function formatQuota(int $usedToday): array
    {
        return [
            'usedToday' => $usedToday,
            'dailyLimit' => self::DAILY_AI_SCAN_LIMIT,
            'remainingToday' => max(0, self::DAILY_AI_SCAN_LIMIT - $usedToday),
        ];
    }

    /**
     * Detect short greetings/chit-chat without symptoms or images to save LLM tokens.
     */
    public function isPureGreeting(?string $notes, ?string $presetKey, ?UploadedFile $image = null): bool
    {
        if ($image !== null || ($presetKey !== null && trim($presetKey) !== '')) {
            return false;
        }

        $clean = mb_strtolower(trim((string) $notes));
        $clean = preg_replace('/[^\p{L}\p{N}\s]+/u', ' ', $clean) ?? '';
        $clean = trim((string) preg_replace('/\s+/', ' ', $clean));

        if ($clean === '') {
            return true;
        }

        $exactGreetings = [
            'halo',
            'hai',
            'hi',
            'hello',
            'hey',
            'pagi',
            'selamat pagi',
            'siang',
            'selamat siang',
            'sore',
            'selamat sore',
            'malam',
            'selamat malam',
            'assalamualaikum',
            'assalamu alaikum',
            'p',
            'tes',
            'test',
            'halo mora',
            'hai mora',
            'halo mora ai',
            'hai mora ai',
            'hi mora',
            'apa kabar',
            'makasih',
            'terima kasih',
            'thanks',
            'thank you',
            'oke',
            'ok',
            'siap',
            'permisi',
            'bye',
        ];

        if (in_array($clean, $exactGreetings, true)) {
            return true;
        }

        $petOrSymptomKeywords = [
            'sakit', 'jamur', 'kulit', 'mata', 'telinga', 'muntah', 'diare', 'mencret',
            'luka', 'gatal', 'batuk', 'pilek', 'demam', 'lemas', 'nafsu', 'obat',
            'kucing', 'anjing', 'burung', 'ikan', 'kelinci', 'bulu', 'darah', 'sesak',
            'kaki', 'mulut', 'gigi', 'cacing', 'kutu', 'lesi', 'napas', 'pipis',
        ];

        foreach ($petOrSymptomKeywords as $keyword) {
            if (str_contains($clean, $keyword)) {
                return false;
            }
        }

        $tokens = explode(' ', $clean);
        $greetingWords = ['halo', 'hai', 'hi', 'hello', 'hey', 'pagi', 'siang', 'sore', 'malam', 'mora', 'ai', 'dok', 'selamat'];

        return count($tokens) <= 3 && collect($tokens)->every(fn (string $word): bool => in_array($word, $greetingWords, true));
    }

    /**
     * Analyze animal condition photo/notes, match verified medicines, and store diagnosis history.
     *
     * @param  array<int, array<string, mixed>>  $history
     */
    public function analyzeAndRecord(
        string $petTypeLabel,
        ?string $notes,
        ?string $presetKey,
        ?UploadedFile $image = null,
        ?User $user = null,
        array $history = [],
    ): AiDiagnosis {
        if ($this->isPureGreeting($notes, $presetKey, $image)) {
            $greeting = new AiDiagnosis([
                'user_id' => $user?->id,
                'pet_type_label' => $petTypeLabel,
                'title' => 'Mora AI Siap Membantu',
                'user_notes' => $notes,
                'ai_summary' => 'Halo! Saya Mora AI, asisten kesehatan hewan Animora. Ceritakan gejala yang dialami hewan peliharaan Anda atau unggah foto area keluhan agar saya bisa membantu skrining awal dan mencocokkan obat terverifikasi.',
                'urgency_level' => AiUrgencyLevel::SelfCare,
                'recommended_solutions' => [],
                'disclaimer' => self::DISCLAIMER,
                'ai_provider' => 'animora-greeting-v1',
                'raw_ai_response' => [
                    'is_pet_related' => false,
                    'is_greeting' => true,
                    'red_flags' => [],
                    'alternative_advice' => null,
                    'expert_specialty_hint' => null,
                    'keywords' => [],
                ],
                'latency_ms' => 1,
                'status' => 'completed',
            ]);
            $greeting->created_at = now();
            $greeting->setRelation('recommendedProducts', new EloquentCollection);

            return $greeting;
        }

        $startedAt = hrtime(true);
        $imagePath = $image?->store('ai-scans', 'local');

        $petType = PetType::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($petTypeLabel))])
            ->first();

        $verifiedMedicines = Product::query()
            ->publishedForCatalog()
            ->where('is_medicine', true)
            ->with(['category', 'petType', 'store', 'medicineDetail'])
            ->get();

        $geminiResult = $this->analyzeWithGemini($petTypeLabel, $notes, $presetKey, $verifiedMedicines, $image, $history);
        $analysis = $geminiResult ?? $this->buildClinicalScreening($petTypeLabel, $notes, $presetKey, $image !== null);
        $providerName = $geminiResult !== null
            ? 'gemini:'.$geminiResult['model']
            : 'animora-clinical-screening-v1';

        $isPetRelated = (bool) ($analysis['is_pet_related'] ?? true);

        if (! $isPetRelated) {
            $products = [];
        } elseif ($geminiResult !== null && ($geminiResult['has_explicit_product_ids'] ?? false)) {
            $products = $this->pickVerifiedMedicinesByIds(
                $verifiedMedicines,
                $analysis['recommended_product_ids'] ?? [],
            );
        } else {
            $products = $this->matchRecommendedProducts(
                $verifiedMedicines,
                $petType?->id,
                $analysis['recommended_product_ids'] ?? [],
                $analysis['keywords'],
            );
        }

        $alternativeAdvice = null;
        if ($isPetRelated && $products === []) {
            $alternativeAdvice = $analysis['alternative_advice']
                ?? $this->buildDefaultAlternativeAdvice($petTypeLabel, $notes, $analysis['keywords'] ?? []);
        }

        $rawPayload = array_merge($geminiResult['raw'] ?? [], [
            'is_pet_related' => $isPetRelated,
            'is_greeting' => false,
            'red_flags' => $isPetRelated ? ($analysis['red_flags'] ?? []) : [],
            'alternative_advice' => $alternativeAdvice,
            'expert_specialty_hint' => $isPetRelated ? ($analysis['expert_specialty_hint'] ?? null) : null,
            'keywords' => $analysis['keywords'] ?? [],
        ]);

        $latencyMs = (int) ((hrtime(true) - $startedAt) / 1_000_000);

        return DB::transaction(function () use (
            $user,
            $petType,
            $petTypeLabel,
            $imagePath,
            $notes,
            $presetKey,
            $analysis,
            $providerName,
            $rawPayload,
            $products,
            $latencyMs,
        ): AiDiagnosis {
            $diagnosis = AiDiagnosis::query()->create([
                'user_id' => $user?->id,
                'pet_type_id' => $petType?->id,
                'pet_type_label' => $petTypeLabel,
                'title' => $analysis['title'],
                'image_path' => $imagePath,
                'user_notes' => $notes,
                'preset_key' => $presetKey,
                'ai_summary' => $analysis['summary'],
                'urgency_level' => $analysis['urgency'],
                'recommended_solutions' => $analysis['solutions'],
                'disclaimer' => self::DISCLAIMER,
                'ai_provider' => $providerName,
                'raw_ai_response' => $rawPayload,
                'latency_ms' => max(1, $latencyMs),
                'status' => 'completed',
            ]);

            foreach ($products as $index => $product) {
                $diagnosis->recommendedProducts()->attach($product->id, [
                    'relevance_reason' => $analysis['title'],
                    'sort_order' => $index,
                ]);
            }

            return $diagnosis->load('recommendedProducts');
        });
    }

    /**
     * Call Google Gemini multimodal generateContent API with verified-medicine catalog & token controls.
     *
     * @param  EloquentCollection<int, Product>  $verifiedMedicines
     * @param  array<int, array<string, mixed>>  $history
     * @return array{
     *     title: string,
     *     urgency: AiUrgencyLevel,
     *     is_pet_related: bool,
     *     summary: string,
     *     solutions: list<string>,
     *     red_flags: list<string>,
     *     recommended_product_ids: list<int>,
     *     has_explicit_product_ids: bool,
     *     alternative_advice: array<string, mixed>|null,
     *     expert_specialty_hint: string|null,
     *     keywords: list<string>,
     *     model: string,
     *     raw: array<string, mixed>,
     * }|null
     */
    private function analyzeWithGemini(
        string $petTypeLabel,
        ?string $notes,
        ?string $presetKey,
        EloquentCollection $verifiedMedicines,
        ?UploadedFile $image = null,
        array $history = [],
    ): ?array {
        $apiKey = trim((string) config('services.gemini.api_key', ''));
        if ($apiKey === '') {
            return null;
        }

        $configuredModel = trim((string) config('services.gemini.model', 'gemini-3.5-flash-lite')) ?: 'gemini-3.5-flash-lite';
        $candidateModels = array_values(array_unique(array_filter([
            $configuredModel,
            'gemini-3.5-flash-lite',
            'gemini-3.1-flash-lite',
        ])));

        $prompt = $this->buildTrainedGeminiPrompt($petTypeLabel, $notes, $presetKey, $verifiedMedicines, $image !== null, $history);
        $parts = [['text' => $prompt]];

        if ($image !== null && $image->isValid()) {
            $rawBytes = @file_get_contents($image->getRealPath());
            if ($rawBytes !== false && $rawBytes !== '') {
                $parts[] = [
                    'inlineData' => [
                        'mimeType' => $image->getMimeType() ?: 'image/jpeg',
                        'data' => base64_encode($rawBytes),
                    ],
                ];
            }
        }

        foreach ($candidateModels as $model) {
            $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";

            try {
                $response = Http::withHeaders([
                    'x-goog-api-key' => $apiKey,
                    'Content-Type' => 'application/json',
                ])
                    ->connectTimeout(5)
                    ->timeout(20)
                    ->post($endpoint, [
                        'contents' => [
                            ['parts' => $parts],
                        ],
                        'generationConfig' => [
                            'responseMimeType' => 'application/json',
                            'temperature' => 0.2,
                            'maxOutputTokens' => 650,
                        ],
                    ]);

                if (! $response->successful()) {
                    Log::warning('Gemini API returned non-success status', [
                        'model' => $model,
                        'status' => $response->status(),
                    ]);

                    if (in_array($response->status(), [404, 429, 503], true)) {
                        continue;
                    }

                    return null;
                }

                $rawText = (string) ($response->json('candidates.0.content.parts.0.text') ?? '');
                $cleanJson = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim($rawText)) ?? '';
                $decoded = json_decode($cleanJson, true);

                if (! is_array($decoded) || empty($decoded['title']) || empty($decoded['summary'])) {
                    return null;
                }

                $isPetRelated = array_key_exists('is_pet_related', $decoded)
                    ? (bool) $decoded['is_pet_related']
                    : true;

                $urgency = AiUrgencyLevel::tryFrom((string) ($decoded['urgency'] ?? ''))
                    ?? AiUrgencyLevel::MonitorAndConsult;

                $solutions = $isPetRelated
                    ? collect($decoded['solutions'] ?? [])
                        ->filter(fn ($item): bool => is_string($item) && trim($item) !== '')
                        ->map(fn (string $item): string => trim($item))
                        ->take(4)
                        ->values()
                        ->all()
                    : [];

                if ($isPetRelated && $solutions === []) {
                    $solutions = ['Pantau kondisi hewan dan konsultasikan dengan Ahli Pakar Animora bila keluhan berlanjut.'];
                }

                $redFlags = $isPetRelated
                    ? collect($decoded['red_flags'] ?? [])
                        ->filter(fn ($item): bool => is_string($item) && trim($item) !== '')
                        ->map(fn (string $item): string => trim($item))
                        ->take(2)
                        ->values()
                        ->all()
                    : [];

                $hasExplicitProductIds = array_key_exists('recommended_product_ids', $decoded) && is_array($decoded['recommended_product_ids']);
                $recommendedProductIds = $isPetRelated
                    ? collect($decoded['recommended_product_ids'] ?? [])
                        ->filter(fn ($id): bool => is_int($id) || (is_string($id) && ctype_digit(trim($id))))
                        ->map(fn ($id): int => (int) $id)
                        ->unique()
                        ->take(10)
                        ->values()
                        ->all()
                    : [];

                $alternativeAdvice = null;
                if ($isPetRelated && is_array($decoded['alternative_advice'] ?? null)) {
                    $rawAlt = $decoded['alternative_advice'];
                    $brands = collect($rawAlt['brand_recommendations'] ?? [])
                        ->filter(fn ($item): bool => is_string($item) && trim($item) !== '')
                        ->map(fn (string $item): string => trim($item))
                        ->take(4)
                        ->values()
                        ->all();

                    if (! empty($rawAlt['honest_note']) || ! empty($rawAlt['where_to_buy']) || $brands !== []) {
                        $alternativeAdvice = [
                            'honestNote' => trim((string) ($rawAlt['honest_note'] ?? 'Saat ini belum ada obat terverifikasi di katalog Animora yang spesifik untuk kondisi ini.')),
                            'whereToBuy' => trim((string) ($rawAlt['where_to_buy'] ?? 'Klinik dokter hewan terdekat atau apotek veteriner berizin resmi.')),
                            'brandRecommendations' => $brands,
                        ];
                    }
                }

                $expertSpecialtyHint = $isPetRelated && ! empty($decoded['expert_specialty_hint'])
                    ? trim((string) $decoded['expert_specialty_hint'])
                    : null;

                $keywords = collect($decoded['keywords'] ?? [])
                    ->filter(fn ($item): bool => is_string($item) && trim($item) !== '')
                    ->map(fn (string $item): string => mb_strtolower(trim($item)))
                    ->take(5)
                    ->values()
                    ->all();

                return [
                    'title' => trim((string) $decoded['title']),
                    'urgency' => $urgency,
                    'is_pet_related' => $isPetRelated,
                    'summary' => trim((string) $decoded['summary']),
                    'solutions' => $solutions,
                    'red_flags' => $redFlags,
                    'recommended_product_ids' => $recommendedProductIds,
                    'has_explicit_product_ids' => $hasExplicitProductIds,
                    'alternative_advice' => $alternativeAdvice,
                    'expert_specialty_hint' => $expertSpecialtyHint,
                    'keywords' => $keywords !== [] ? $keywords : ['kesehatan hewan'],
                    'model' => $model,
                    'raw' => $decoded,
                ];
            } catch (Throwable $e) {
                Log::warning('Gemini API request failed, falling back if possible', [
                    'model' => $model,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return null;
    }

    /**
     * Build a structured, token-efficient Indonesian prompt restricted to verified medicines.
     *
     * @param  EloquentCollection<int, Product>  $verifiedMedicines
     * @param  array<int, array<string, mixed>>  $history
     */
    private function buildTrainedGeminiPrompt(
        string $petTypeLabel,
        ?string $notes,
        ?string $presetKey,
        EloquentCollection $verifiedMedicines,
        bool $hasImage,
        array $history = [],
    ): string {
        $catalogLines = $verifiedMedicines->map(function (Product $product): string {
            $pet = $product->petType?->name ?? 'Semua Hewan';
            $desc = mb_substr(trim((string) $product->short_description), 0, 100);
            $usage = mb_substr(trim((string) ($product->medicineDetail?->dosage_instruction ?? '')), 0, 90);

            return "- ID={$product->id} | {$product->name} | Obat Terverifikasi | Hewan: {$pet} | {$desc}".($usage !== '' ? " | Aturan: {$usage}" : '');
        })->implode("\n");

        if ($catalogLines === '') {
            $catalogLines = '- (Saat ini belum ada produk obat terverifikasi di katalog Animora)';
        }

        $historyLines = collect($history)
            ->take(-3)
            ->map(function ($item): ?string {
                if (! is_array($item)) {
                    return null;
                }
                $role = ($item['role'] ?? 'user') === 'assistant' ? 'Mora' : 'User';
                $text = mb_substr(trim((string) ($item['text'] ?? '')), 0, 120);

                return $text !== '' ? "{$role}: {$text}" : null;
            })
            ->filter()
            ->implode("\n");

        $presetHint = $presetKey ? "Preset opsional: {$presetKey} (abaikan jika teks/foto membahas hal lain)." : 'Preset opsional: tidak dipilih.';

        return implode("\n", array_filter([
            'Kamu adalah Mora AI, asisten triase awal kesehatan hewan Animora (Bahasa Indonesia). Hemat token & langsung ke inti.',
            '',
            'ATURAN UTAMA:',
            '1. SAPAAN / NON-HEWAN: Jika input hanya sapaan atau TIDAK terkait hewan peliharaan (tanpa foto hewan), set is_pet_related=false, summary maksimal 2 kalimat singkat sopan yang mengarahkan kembali ke konsultasi hewan, solutions=[], recommended_product_ids=[], red_flags=[], alternative_advice=null.',
            '2. KONSULTASI HEWAN: Set is_pet_related=true. Jika ada foto, amati gejala visualnya (jika foto jelas bukan hewan, nyatakan di summary).',
            '3. OBAT TERVERIFIKASI SAJA: DILARANG keras merekomendasikan alat/perlengkapan/mainan/makanan biasa (kasur, sisir, mangkuk, tas travel, pakan harian). Pilih HANYA ID obat dari KATALOG OBAT TERVERIFIKASI ANIMORA di bawah yang benar-benar cocok dengan keluhan.',
            '4. JUMLAH AKURAT & KEJUJURAN: Jika hanya 1 atau 2 obat yang cocok, isi recommended_product_ids hanya 1 atau 2 ID tersebut (jangan dipaksakan 3). Jika TIDAK ADA obat terverifikasi di daftar yang sesuai penyakit tersebut (mis. flu/batuk, cacingan, diare berat, demam), isi recommended_product_ids=[] lalu WAJIB isi alternative_advice dengan jujur beserta tempat beli aman dan contoh merek veteriner umum yang relevan (plus catatan konsultasi dosis dokter).',
            '5. NILAI TAMBAH KLINIS: Isi red_flags dengan 1-2 tanda bahaya darurat ke klinik (<24 jam), dan expert_specialty_hint untuk mengarahkan ke pakar yang tepat (contoh: Kulit & Jamur, Mata & Telinga, Nutrisi & Pencernaan, Anjing, Kucing, Eksotik).',
            '',
            'KATALOG OBAT TERVERIFIKASI ANIMORA (HANYA OBAT):',
            $catalogLines,
            '',
            $historyLines !== '' ? "RINGKASAN KONTEKS SEBELUMNYA:\n{$historyLines}\n" : null,
            'INPUT SAAT INI:',
            "Jenis hewan: {$petTypeLabel}",
            'Foto terlampir: '.($hasImage ? 'Ya' : 'Tidak'),
            $presetHint,
            'Keluhan: '.($notes ?: 'Mohon cek kondisi hewan peliharaan ini.'),
            '',
            'Balas HANYA JSON valid:',
            '{',
            '  "is_pet_related": true,',
            '  "title": "Judul singkat 3-6 kata",',
            '  "urgency": "self_care | monitor_and_consult | urgent_vet",',
            '  "summary": "2 kalimat analisis & solusi inti (atau 1-2 kalimat singkat jika non-hewan)",',
            '  "solutions": ["Langkah 1", "Langkah 2", "Langkah 3"],',
            '  "red_flags": ["Tanda bahaya 1"],',
            '  "recommended_product_ids": [],',
            '  "alternative_advice": {"honest_note": "Keterangan jujur jika produk tidak tersedia", "where_to_buy": "Apotek veteriner resmi atau klinik dokter hewan", "brand_recommendations": ["Merek A", "Merek B"]},',
            '  "expert_specialty_hint": "Kulit & Jamur",',
            '  "keywords": ["kata_kunci_1", "kata_kunci_2"]',
            '}',
        ]));
    }

    /**
     * Build structured preliminary screening guidance when Gemini is unavailable.
     *
     * @return array{
     *     title: string,
     *     urgency: AiUrgencyLevel,
     *     is_pet_related: bool,
     *     summary: string,
     *     solutions: list<string>,
     *     red_flags: list<string>,
     *     recommended_product_ids: list<int>,
     *     alternative_advice: array<string, mixed>|null,
     *     expert_specialty_hint: string|null,
     *     keywords: list<string>,
     * }
     */
    private function buildClinicalScreening(string $petTypeLabel, ?string $notes, ?string $presetKey, bool $hasImage = false): array
    {
        $combined = mb_strtolower(trim(($presetKey ?? '').' '.($notes ?? '')));

        if (! $hasImage && ($presetKey === null || trim($presetKey) === '') && $this->isClearlyOffTopic($combined)) {
            return [
                'title' => 'Topik Di Luar Kesehatan Hewan',
                'urgency' => AiUrgencyLevel::SelfCare,
                'is_pet_related' => false,
                'summary' => 'Pertanyaan tersebut berada di luar layanan kesehatan hewan Animora. Silakan sampaikan keluhan atau unggah foto kondisi hewan peliharaan Anda agar Mora AI dapat membantu.',
                'solutions' => [],
                'red_flags' => [],
                'recommended_product_ids' => [],
                'alternative_advice' => null,
                'expert_specialty_hint' => null,
                'keywords' => [],
            ];
        }

        if (str_contains($combined, 'darah') || str_contains($combined, 'sesak') || str_contains($combined, 'kejang') || str_contains($combined, 'luka dalam')) {
            return [
                'title' => 'Gejala Memerlukan Evaluasi Cepat',
                'urgency' => AiUrgencyLevel::UrgentVet,
                'is_pet_related' => true,
                'summary' => "Keluhan yang disampaikan pada {$petTypeLabel} memiliki tanda peringatan klinis yang sebaiknya segera dievaluasi langsung oleh dokter hewan. Stabilkan posisi hewan tetap tenang sebelum dibawa ke klinik.",
                'solutions' => [
                    'Jaga hewan tetap tenang di tempat aman dan minim pergerakan berlebih.',
                    'Jangan berikan obat bebas manusia sebelum diperiksa dokter hewan.',
                    'Segera bawa ke klinik dokter hewan terdekat atau lampirkan hasil ini ke sesi konsultasi darurat.',
                ],
                'red_flags' => [
                    'Napas terengah dengan mulut terbuka, gusi pucat, atau perdarahan aktif.',
                    'Hewan tidak merespons panggilan atau lemas ekstrem.',
                ],
                'recommended_product_ids' => [],
                'alternative_advice' => null,
                'expert_specialty_hint' => 'Darurat & Klinis',
                'keywords' => ['darurat', 'klinik'],
            ];
        }

        if (str_contains($combined, 'mata') || str_contains($combined, 'eye') || str_contains($combined, 'berair')) {
            return [
                'title' => 'Mata Berair & Kemerahan',
                'urgency' => AiUrgencyLevel::SelfCare,
                'is_pet_related' => true,
                'summary' => "Terlihat indikasi iritasi konjungtiva ringan pada {$petTypeLabel} yang umum dipicu debu atau bulu halus. Bersihkan sudut mata secara lembut dan pantau perkembangannya dalam 24 jam.",
                'solutions' => [
                    'Seka sudut mata secara lembut memakai kasa steril lembab dari arah dalam ke luar.',
                    'Gunakan tetes mata steril berlabel dokter hewan sesuai aturan pakai.',
                    'Hentikan pemakaian dan temui dokter hewan jika keluar cairan kuning pekat.',
                ],
                'red_flags' => [
                    'Kornea terlihat keruh, bengkak berat, atau hewan terus memejamkan mata.',
                ],
                'recommended_product_ids' => [],
                'alternative_advice' => null,
                'expert_specialty_hint' => 'Mata & Perawatan Klinis',
                'keywords' => ['optivet', 'mata', 'iritasi'],
            ];
        }

        if (str_contains($combined, 'telinga') || str_contains($combined, 'ear') || str_contains($combined, 'geleng')) {
            return [
                'title' => 'Telinga Kotor & Sering Menggeleng',
                'urgency' => AiUrgencyLevel::MonitorAndConsult,
                'is_pet_related' => true,
                'summary' => "Indikasi awal mengarah pada penumpukan kotoran atau otitis eksterna ringan pada {$petTypeLabel}. Bersihkan daun telinga memakai pembersih antiseptik khusus hewan dan pantau selama 48 jam.",
                'solutions' => [
                    'Jangan memasukkan cotton bud terlalu dalam ke liang telinga hewan.',
                    'Bersihkan daun telinga memakai cairan antiseptik khusus telinga hewan dan kapas lembut.',
                    'Konsultasikan ke Ahli Pakar Animora bila hewan terus memiringkan kepala.',
                ],
                'red_flags' => [
                    'Keluar cairan berbau menyengat, nanah, atau telinga tampak bengkak kemerahan.',
                ],
                'recommended_product_ids' => [],
                'alternative_advice' => null,
                'expert_specialty_hint' => 'Telinga & Anjing',
                'keywords' => ['auriclean', 'telinga', 'otitis'],
            ];
        }

        if (str_contains($combined, 'muntah') || str_contains($combined, 'diare') || str_contains($combined, 'mencret') || str_contains($combined, 'makan') || str_contains($combined, 'nafsu') || str_contains($combined, 'pencernaan') || str_contains($combined, 'cacing') || str_contains($combined, 'flu') || str_contains($combined, 'batuk')) {
            return [
                'title' => 'Keluhan Pencernaan atau Pernapasan',
                'urgency' => AiUrgencyLevel::MonitorAndConsult,
                'is_pet_related' => true,
                'summary' => "Gejala pada {$petTypeLabel} mengindikasikan gangguan sistemik pencernaan atau pernapasan ringan yang memerlukan evaluasi dosis obat khusus dari dokter hewan.",
                'solutions' => [
                    'Pastikan akses air minum bersih tetap tersedia untuk mencegah dehidrasi.',
                    'Istirahatkan hewan di ruangan hangat serta pantau frekuensi gejala selama 24 jam.',
                    'Segera konsultasi ke Ahli Pakar Animora jika hewan menolak makan total atau terlihat lemas.',
                ],
                'red_flags' => [
                    'Muntah atau diare lebih dari 3 kali sehari, disertai darah, atau demam tinggi.',
                ],
                'recommended_product_ids' => [],
                'alternative_advice' => null,
                'expert_specialty_hint' => 'Nutrisi & Pencernaan',
                'keywords' => ['pencernaan', 'muntah', 'diare'],
            ];
        }

        return [
            'title' => 'Iritasi Kulit & Kemerahan',
            'urgency' => AiUrgencyLevel::MonitorAndConsult,
            'is_pet_related' => true,
            'summary' => "Indikasi awal pada {$petTypeLabel} mengarah pada dermatitis ringan atau iritasi kulit lokal. Jaga area tetap bersih, kering, dan cegah hewan menjilat atau menggaruk area luka.",
            'solutions' => [
                'Jaga area kulit tetap bersih, kering, dan jauh dari alas tidur yang lembab.',
                'Oleskan salep kulit antijamur berlabel dokter hewan secara tipis bila sesuai aturan pakai.',
                'Konsultasikan ke Ahli Pakar Animora jika bercak melebar dalam 48 jam.',
            ],
            'red_flags' => [
                'Luka bernanah, menyebar cepat ke wajah/mata, atau disertai demam.',
            ],
            'recommended_product_ids' => [],
            'alternative_advice' => null,
            'expert_specialty_hint' => 'Kulit & Jamur',
            'keywords' => ['dermcare', 'kulit', 'jamur', 'salep'],
        ];
    }

    /**
     * Check whether text input is clearly non-pet chit-chat or off-topic.
     */
    private function isClearlyOffTopic(string $text): bool
    {
        if ($text === '') {
            return false;
        }

        $petSignals = [
            'kucing', 'anjing', 'burung', 'ikan', 'kelinci', 'hamster', 'hewan',
            'kulit', 'jamur', 'mata', 'telinga', 'muntah', 'diare', 'mencret',
            'batuk', 'pilek', 'luka', 'gatal', 'bulu', 'nafsu', 'lemas', 'obat',
            'cacing', 'kutu', 'lesi', 'berair', 'garuk', 'scan',
        ];

        foreach ($petSignals as $signal) {
            if (str_contains($text, $signal)) {
                return false;
            }
        }

        $offTopicSignals = [
            'cuaca', 'hujan', 'presiden', 'politik', 'saham', 'kripto', 'crypto',
            'laravel', 'javascript', 'coding', 'python', 'matematika', 'skripsi',
            'sepak bola', 'resep masakan', 'lirik lagu', 'film', 'game', 'tugas kuliah',
        ];

        foreach ($offTopicSignals as $signal) {
            if (str_contains($text, $signal)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Pick strictly verified medicine products matching AI-chosen IDs without padding unrelated items.
     *
     * @param  EloquentCollection<int, Product>  $verifiedMedicines
     * @param  list<int>  $preferredProductIds
     * @return list<Product>
     */
    private function pickVerifiedMedicinesByIds(EloquentCollection $verifiedMedicines, array $preferredProductIds): array
    {
        if ($verifiedMedicines->isEmpty() || $preferredProductIds === []) {
            return [];
        }

        $selected = [];
        $selectedIds = [];
        $byId = $verifiedMedicines->keyBy('id');

        foreach ($preferredProductIds as $id) {
            $product = $byId->get($id);
            if ($product instanceof Product && ! in_array($product->id, $selectedIds, true)) {
                $selected[] = $product;
                $selectedIds[] = $product->id;
            }
            if (count($selected) >= 3) {
                break;
            }
        }

        return $selected;
    }

    /**
     * Find matching verified medicines strictly by clinical symptom keyword relevance (no non-medicine fallback padding).
     *
     * @param  EloquentCollection<int, Product>  $verifiedMedicines
     * @param  list<int>  $preferredProductIds
     * @param  list<string>  $keywords
     * @return list<Product>
     */
    private function matchRecommendedProducts(
        EloquentCollection $verifiedMedicines,
        ?int $petTypeId,
        array $preferredProductIds,
        array $keywords,
    ): array {
        if ($verifiedMedicines->isEmpty()) {
            return [];
        }

        $selected = $this->pickVerifiedMedicinesByIds($verifiedMedicines, $preferredProductIds);
        if (count($selected) >= 3) {
            return $selected;
        }

        $selectedIds = array_map(fn (Product $product): int => $product->id, $selected);

        $scored = $verifiedMedicines
            ->reject(fn (Product $product): bool => in_array($product->id, $selectedIds, true))
            ->map(function (Product $product) use ($petTypeId, $keywords): array {
                $score = 0;
                $haystack = mb_strtolower(
                    $product->name.' '.$product->short_description.' '.($product->medicineDetail?->active_ingredients ?? '')
                );

                foreach ($keywords as $index => $keyword) {
                    if ($keyword !== '' && str_contains($haystack, $keyword)) {
                        $score += (30 - ($index * 5));
                    }
                }

                if ($score > 0 && $petTypeId !== null && $product->pet_type_id === $petTypeId) {
                    $score += 10;
                }

                return ['product' => $product, 'score' => $score];
            })
            ->filter(fn (array $entry): bool => $entry['score'] >= 25)
            ->sortByDesc('score')
            ->values();

        foreach ($scored as $entry) {
            if (count($selected) >= 3) {
                break;
            }
            $selected[] = $entry['product'];
        }

        return $selected;
    }

    /**
     * Provide honest off-platform purchase & veterinary brand guidance when no verified medicine fits.
     *
     * @param  list<string>  $keywords
     * @return array{honestNote: string, whereToBuy: string, brandRecommendations: list<string>}
     */
    private function buildDefaultAlternativeAdvice(string $petTypeLabel, ?string $notes, array $keywords): array
    {
        $context = mb_strtolower(($notes ?? '').' '.implode(' ', $keywords));

        $brands = ['Zoetis', 'Virbac'];
        if (str_contains($context, 'cacing') || str_contains($context, 'kutu') || str_contains($context, 'parasit')) {
            $brands = ['Drontal', 'Revolution / Stronghold', 'Frontline Plus', 'NexGard'];
        } elseif (str_contains($context, 'muntah') || str_contains($context, 'diare') || str_contains($context, 'pencernaan')) {
            $brands = ['Oralit Hewan / Pedialyte Vet', 'Pro Plan Veterinary FortiFlora', 'Royal Canin Gastrointestinal'];
        } elseif (str_contains($context, 'flu') || str_contains($context, 'batuk') || str_contains($context, 'pilek')) {
            $brands = ['Lysine Khusus Hewan (Viralys / Nutri-Plus)', 'Resep Terapi Dokter Hewan Resmi'];
        }

        return [
            'honestNote' => "Saat ini katalog obat terverifikasi di Animora belum memiliki produk yang secara khusus menargetkan keluhan tersebut pada {$petTypeLabel}.",
            'whereToBuy' => 'Klinik dokter hewan terdekat, apotek veteriner berizin resmi, atau apotek mitra dokter hewan agar dosis sesuai berat badan.',
            'brandRecommendations' => $brands,
        ];
    }
}
