<?php

namespace App\Services;

use App\Enums\AiUrgencyLevel;
use App\Models\AiDiagnosis;
use App\Models\PetType;
use App\Models\Product;
use App\Models\User;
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
     * Analyze animal condition photo/notes, match published products, and store diagnosis history.
     */
    public function analyzeAndRecord(
        string $petTypeLabel,
        ?string $notes,
        ?string $presetKey,
        ?UploadedFile $image = null,
        ?User $user = null,
    ): AiDiagnosis {
        $startedAt = hrtime(true);
        $imagePath = $image?->store('ai-scans', 'local');

        $petType = PetType::query()
            ->whereRaw('LOWER(name) = ?', [mb_strtolower(trim($petTypeLabel))])
            ->first();

        $geminiResult = $this->analyzeWithGemini($petTypeLabel, $notes, $presetKey, $image);
        $analysis = $geminiResult ?? $this->buildClinicalScreening($petTypeLabel, $notes, $presetKey);
        $providerName = $geminiResult !== null
            ? 'gemini:'.$geminiResult['model']
            : 'animora-clinical-screening-v1';
        $products = $this->matchRecommendedProducts($petType?->id, $analysis['keywords']);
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
     * Call Google Gemini multimodal generateContent API when GEMINI_API_KEY is configured.
     *
     * @return array{
     *     title: string,
     *     urgency: AiUrgencyLevel,
     *     summary: string,
     *     solutions: list<string>,
     *     keywords: list<string>,
     *     model: string,
     * }|null
     */
    private function analyzeWithGemini(
        string $petTypeLabel,
        ?string $notes,
        ?string $presetKey,
        ?UploadedFile $image = null,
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

        $prompt = implode("\n", [
            'Kamu adalah Mora AI, asisten skrining awal kesehatan hewan peliharaan di platform Animora (Bahasa Indonesia).',
            'Tugasmu: analisis keluhan pemilik hewan (dan foto kondisi jika dilampirkan), beri edukasi awal yang aman, dan jangan pernah menyarankan obat bebas manusia.',
            "Jenis hewan: {$petTypeLabel}",
            'Preset kategori: '.($presetKey ?: 'umum'),
            'Keluhan pengguna: '.($notes ?: 'Mohon periksa foto kondisi hewan peliharaan ini.'),
            '',
            'Balas HANYA dalam JSON valid sesuai skema berikut:',
            '{',
            '  "title": "Judul singkat kondisi (maksimal 6 kata)",',
            '  "urgency": "self_care | monitor_and_consult | urgent_vet",',
            '  "summary": "Ringkasan skrining awal 2-3 kalimat dalam Bahasa Indonesia yang empatik & informatif.",',
            '  "solutions": ["Langkah penanganan awal 1", "Langkah 2", "Langkah 3"],',
            '  "keywords": ["kata_kunci_produk_1", "kata_kunci_2", "kata_kunci_3"]',
            '}',
        ]);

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
                ])->timeout(12)->post($endpoint, [
                    'contents' => [
                        ['parts' => $parts],
                    ],
                    'generationConfig' => [
                        'responseMimeType' => 'application/json',
                        'temperature' => 0.3,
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

                $urgency = AiUrgencyLevel::tryFrom((string) ($decoded['urgency'] ?? ''))
                    ?? AiUrgencyLevel::MonitorAndConsult;

                $solutions = collect($decoded['solutions'] ?? [])
                    ->filter(fn ($item) => is_string($item) && trim($item) !== '')
                    ->map(fn ($item) => trim($item))
                    ->take(4)
                    ->values()
                    ->all();

                if ($solutions === []) {
                    $solutions = ['Pantau kondisi hewan dan konsultasikan dengan Ahli Pakar Animora bila keluhan berlanjut.'];
                }

                $keywords = collect($decoded['keywords'] ?? [])
                    ->filter(fn ($item) => is_string($item) && trim($item) !== '')
                    ->map(fn ($item) => mb_strtolower(trim($item)))
                    ->take(5)
                    ->values()
                    ->all();

                return [
                    'title' => trim((string) $decoded['title']),
                    'urgency' => $urgency,
                    'summary' => trim((string) $decoded['summary']),
                    'solutions' => $solutions,
                    'keywords' => $keywords !== [] ? $keywords : ['dermcare', 'sisir', 'kasur'],
                    'model' => $model,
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
     * Build structured preliminary screening guidance from preset key or user symptom notes.
     *
     * @return array{
     *     title: string,
     *     urgency: AiUrgencyLevel,
     *     summary: string,
     *     solutions: list<string>,
     *     keywords: list<string>,
     * }
     */
    private function buildClinicalScreening(string $petTypeLabel, ?string $notes, ?string $presetKey): array
    {
        $combined = mb_strtolower(trim(($presetKey ?? '').' '.($notes ?? '')));

        if (str_contains($combined, 'mata') || str_contains($combined, 'eye') || str_contains($combined, 'berair')) {
            return [
                'title' => 'Mata Berair & Kemerahan',
                'urgency' => AiUrgencyLevel::SelfCare,
                'summary' => "Terlihat indikasi iritasi konjungtiva ringan pada {$petTypeLabel} yang umum dipicu debu atau bulu halus tanpa luka terbuka berat.",
                'solutions' => [
                    'Seka sudut mata secara lembut memakai kasa steril lembab dari arah dalam ke luar.',
                    'Gunakan tetes mata steril berlabel dokter hewan sesuai dosis aturan pakai.',
                    'Segera konsultasikan ke dokter hewan jika muncul nanah kuning atau hewan terus memejamkan mata.',
                ],
                'keywords' => ['optivet', 'mata', 'travel'],
            ];
        }

        if (str_contains($combined, 'telinga') || str_contains($combined, 'ear') || str_contains($combined, 'geleng')) {
            return [
                'title' => 'Telinga Kotor & Sering Menggeleng',
                'urgency' => AiUrgencyLevel::MonitorAndConsult,
                'summary' => "Indikasi awal mengarah pada penumpukan serumen atau otitis eksterna ringan pada {$petTypeLabel} yang perlu pembersihan antiseptik lembut.",
                'solutions' => [
                    'Jangan memasukkan cotton bud terlalu dalam ke saluran telinga hewan.',
                    'Bersihkan daun telinga dengan cairan pembersih antiseptik khusus hewan dan kapas bersih.',
                    'Jika hewan memiringkan kepala terus-menerus, segera konsultasi dengan Ahli Pakar Animora.',
                ],
                'keywords' => ['auriclean', 'telinga', 'prodigest'],
            ];
        }

        if (str_contains($combined, 'darah') || str_contains($combined, 'sesak') || str_contains($combined, 'kejang') || str_contains($combined, 'luka dalam')) {
            return [
                'title' => 'Gejala Memerlukan Evaluasi Cepat',
                'urgency' => AiUrgencyLevel::UrgentVet,
                'summary' => "Keluhan yang disampaikan pada {$petTypeLabel} memiliki tanda peringatan klinis yang sebaiknya segera ditangani langsung oleh dokter hewan.",
                'solutions' => [
                    'Jaga hewan tetap tenang di tempat aman yang hangat dan minim pergerakan berlebih.',
                    'Jangan berikan obat bebas manusia sebelum diperiksa dokter hewan.',
                    'Segera hubungi dokter hewan terdekat atau lampirkan hasil ini ke sesi konsultasi darurat.',
                ],
                'keywords' => ['tas travel', 'kasur', 'dermcare'],
            ];
        }

        return [
            'title' => 'Iritasi Kulit & Bulu Rontok',
            'urgency' => AiUrgencyLevel::MonitorAndConsult,
            'summary' => "Indikasi awal pada {$petTypeLabel} mengarah pada dermatitis ringan atau iritasi kulit lokal yang memerlukan kebersihan area kulit serta pemantauan 48 jam.",
            'solutions' => [
                'Jaga area kulit atau bulu hewan tetap bersih, kering, dan jauh dari alas tidur yang lembab.',
                'Gunakan perlengkapan perawatan atau obat salep berlabel dokter sesuai anjuran pakai.',
                'Lanjutkan konsultasi ke Ahli Pakar Animora dengan melampirkan hasil ini jika keluhan tidak membaik.',
            ],
            'keywords' => ['dermcare', 'sisir', 'kasur'],
        ];
    }

    /**
     * Find up to 3 published products prioritizing keyword and pet-type relevance.
     *
     * @param  list<string>  $keywords
     * @return list<Product>
     */
    private function matchRecommendedProducts(?int $petTypeId, array $keywords): array
    {
        $catalog = Product::query()
            ->publishedForCatalog()
            ->with(['category', 'petType', 'store'])
            ->get();

        if ($catalog->isEmpty()) {
            return [];
        }

        $scored = $catalog->sortByDesc(function (Product $product) use ($petTypeId, $keywords): int {
            $score = 0;
            $haystack = mb_strtolower($product->name.' '.$product->short_description);

            foreach ($keywords as $index => $keyword) {
                if (str_contains($haystack, $keyword)) {
                    $score += (30 - ($index * 5));
                }
            }

            if ($petTypeId !== null && $product->pet_type_id === $petTypeId) {
                $score += 10;
            }

            return $score;
        });

        return $scored->take(3)->values()->all();
    }
}
