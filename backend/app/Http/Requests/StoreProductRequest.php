<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreProductRequest extends FormRequest
{
    /**
     * Authorize via controller policy checks so role/medicine boundaries emit explicit 403 errors.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:160'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'pet_type_id' => ['required', 'integer', 'exists:pet_types,id'],
            'short_description' => ['nullable', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:5000'],
            'specs' => ['nullable', 'array'],
            'price' => ['required', 'integer', 'min:100'],
            'stock' => ['required', 'integer', 'min:0'],
            'visual_key' => ['nullable', 'string', 'max:60'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'is_medicine' => ['sometimes', 'boolean'],
            'is_new' => ['sometimes', 'boolean'],
            'doctor_label_number' => ['required_if:is_medicine,true', 'nullable', 'string', 'max:100'],
            'verified_doctor_name' => ['nullable', 'string', 'max:120'],
            'active_ingredients' => ['required_if:is_medicine,true', 'nullable', 'string', 'max:2000'],
            'dosage_instruction' => ['required_if:is_medicine,true', 'nullable', 'string', 'max:2000'],
            'warnings' => ['required_if:is_medicine,true', 'nullable', 'string', 'max:2000'],
            'doctor_label_image_path' => ['nullable', 'string', 'max:255'],
            'doctor_label_image' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ];
    }
}
