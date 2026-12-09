import { AI_SCAN_PRESETS, EXPERTS, PRODUCTS } from '../data/animoraData';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const TOKEN_STORAGE_KEY = 'animora_auth_token';
const USER_STORAGE_KEY = 'animora_auth_user';

export function getStoredAuthSession() {
    if (typeof window === 'undefined') return { token: '', user: null };
    try {
        const token = window.localStorage.getItem(TOKEN_STORAGE_KEY) || '';
        const rawUser = window.localStorage.getItem(USER_STORAGE_KEY);
        return { token, user: rawUser ? JSON.parse(rawUser) : null };
    } catch {
        return { token: '', user: null };
    }
}

export function saveAuthSession(user, token = '') {
    if (typeof window === 'undefined') return;
    try {
        if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
        if (user) window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } catch {
        // Ignore storage errors in restricted environments
    }
}

export function clearAuthSession() {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
        // Ignore storage errors
    }
}

async function requestJson(path, options = {}) {
    const { token } = getStoredAuthSession();
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

    const headers = {
        Accept: 'application/json',
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
    };

    const response = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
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

export async function submitAiScan({ petType, notes, presetId, imageFile = null }) {
    try {
        let body;
        if (imageFile instanceof File) {
            const formData = new FormData();
            formData.append('pet_type', petType);
            if (notes) formData.append('notes', notes);
            if (presetId) formData.append('preset_id', presetId);
            formData.append('image', imageFile);
            body = formData;
        } else {
            body = JSON.stringify({
                pet_type: petType,
                notes,
                preset_id: presetId,
            });
        }

        const payload = await requestJson('/ai-scan', {
            method: 'POST',
            body,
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
            const user = {
                ...payload.data,
                verificationStatus:
                    payload.data.verificationStatus ||
                    (role === 'medicine_seller' || role === 'expert' ? 'verified' : 'active'),
            };
            saveAuthSession(user, payload.token || '');
            return { ok: true, data: user, token: payload.token || '', source: 'api' };
        }
    } catch (err) {
        if (err?.status && err.status >= 400 && err.status < 500) {
            return { ok: false, message: err.message };
        }
        // Fallback for standalone frontend preview when Laravel backend is offline
    }

    const fallbackUser = {
        name: name || email.split('@')[0],
        email,
        role,
        verificationStatus: role === 'medicine_seller' || role === 'expert' ? 'verified' : 'active',
    };
    saveAuthSession(fallbackUser, '');
    return {
        ok: true,
        data: fallbackUser,
        source: 'local',
    };
}

export async function registerAccount(payload) {
    try {
        const hasFile = payload?.documentFile instanceof File;
        let body;

        if (hasFile) {
            const formData = new FormData();
            Object.entries(payload).forEach(([key, value]) => {
                if (value === undefined || value === null || value === '') return;
                if (key === 'documentFile') {
                    formData.append('verification_document', value);
                } else {
                    formData.append(key, String(value));
                }
            });
            body = formData;
        } else {
            body = JSON.stringify(payload);
        }

        const res = await requestJson('/register', {
            method: 'POST',
            body,
        });

        if (res?.data) {
            saveAuthSession(res.data, res.token || '');
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        if (err?.status && err.status >= 400 && err.status < 500) {
            return { ok: false, message: err.message };
        }
    }

    const needsVerification = payload.role === 'medicine_seller' || payload.role === 'expert';
    const fallbackUser = {
        name: payload.name,
        email: payload.email,
        role: payload.role,
        storeName: payload.storeName || undefined,
        licenseNumber: payload.licenseNumber || undefined,
        vetSupervisor: payload.vetSupervisor || undefined,
        specialty: payload.specialty || undefined,
        verificationStatus: needsVerification ? 'pending' : 'active',
    };
    saveAuthSession(fallbackUser, '');
    return {
        ok: true,
        data: fallbackUser,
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
