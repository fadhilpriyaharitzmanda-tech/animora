<?php

namespace App\Http\Requests;

use App\Enums\ConsultationType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreConsultationRequest extends FormRequest
{
    /**
     * Determine whether the authenticated user can create a consultation or hire request.
     */
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'expert_profile_id' => ['required', 'integer', 'exists:expert_profiles,id'],
            'type' => ['required', 'string', Rule::enum(ConsultationType::class)],
            'ai_diagnosis_id' => ['nullable', 'integer', 'exists:ai_diagnoses,id'],
            'pet_name_type' => ['required', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'scheduled_at' => ['required_if:type,hire', 'nullable', 'date'],
            'initial_message' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
