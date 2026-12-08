import { AI_SCAN_PRESETS, EXPERTS, PRODUCTS } from '../data/animoraData';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

async function requestJson(path, options = {}) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...(options.headers || {}),
        },
        ...options,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const error = new Error(data?.message || `HTTP ${response.status}`);
        error.status = response.status;
        throw error;
    }

    return data;
}

export async function fetchProducts() {
    try {
        const payload = await requestJson('/products');
        if (Array.isArray(payload?.data) && payload.data.length > 0) {
            return { data: payload.data, source: 'api' };
        }
    } catch {
        // Fallback to local frontend preview dataset when backend server is offline
    }
    return { data: PRODUCTS, source: 'local' };
}

export async function fetchExperts() {
    try {
        const payload = await requestJson('/experts');
        if (Array.isArray(payload?.data) && payload.data.length > 0) {
            return { data: payload.data, source: 'api' };
        }
    } catch {
        // Fallback to local frontend preview dataset when backend server is offline
    }
    return { data: EXPERTS, source: 'local' };
}

export async function submitAiScan({ petType, notes, presetId }) {
    try {
        const payload = await requestJson('/ai-scan', {
            method: 'POST',
            body: JSON.stringify({
                pet_type: petType,
                notes,
                preset_id: presetId,
            }),
        });
        if (payload?.data) {
            return { data: payload.data, source: 'api' };
        }
    } catch {
        // Fallback to local preset analysis when backend server is offline
    }

    const fallback = AI_SCAN_PRESETS.find((p) => p.id === presetId) || AI_SCAN_PRESETS[0];
    return {
        data: {
            petType,
            urgency: fallback.urgency,
            summary: fallback.summary,
            solutions: fallback.solutions,
            recommendedProductIds: fallback.recommendedProductIds,
            disclaimer:
                'Hasil analisis AI bersifat skrining awal dan tidak menggantikan pemeriksaan fisik dokter hewan.',
        },
        source: 'local',
    };
}

export async function loginAccount({ role, email, password, isAdmin, adminPin, name, isRegister }) {
    const endpoint = isAdmin ? '/admin/login' : '/login';

    try {
        const payload = await requestJson(endpoint, {
            method: 'POST',
            body: JSON.stringify({
                role,
                email,
                password,
                admin_pin: adminPin || undefined,
                name: name || undefined,
                is_register: Boolean(isRegister),
            }),
        });

        if (payload?.data) {
            return { ok: true, data: payload.data, source: 'api' };
        }
    } catch (err) {
        if (err?.status && err.status >= 400 && err.status < 500) {
            return { ok: false, message: err.message };
        }
        // Fallback for standalone frontend preview when Laravel backend is offline
    }

    return {
        ok: true,
        data: {
            name: name || email.split('@')[0],
            email,
            role,
        },
        source: 'local',
    };
}

export async function registerAccount(payload) {
    try {
        const res = await requestJson('/register', {
            method: 'POST',
            body: JSON.stringify(payload),
        });

        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        if (err?.status && err.status >= 400 && err.status < 500) {
            return { ok: false, message: err.message };
        }
    }

    const needsVerification = payload.role === 'medicine_seller' || payload.role === 'expert';
    return {
        ok: true,
        data: {
            name: payload.name,
            email: payload.email,
            role: payload.role,
            verificationStatus: needsVerification ? 'pending' : 'active',
        },
        source: 'local',
    };
}

export async function submitArticleComment({ slug, author, role, text }) {
    try {
        const res = await requestJson(`/articles/${slug}/comments`, {
            method: 'POST',
            body: JSON.stringify({ author, role, text }),
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch {
        // Fallback to local state update when backend server is offline
    }
    return {
        ok: true,
        data: { author, role, text },
        source: 'local',
    };
}
