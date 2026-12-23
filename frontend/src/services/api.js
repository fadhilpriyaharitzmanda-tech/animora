import {
    AI_SCAN_PRESETS,
    EDUCATION_ARTICLES,
    EXPERTS,
    INITIAL_ADMIN_QUEUES,
    INITIAL_AI_HISTORY,
    INITIAL_USER_ORDERS,
    PRODUCTS,
} from '../data/animoraData';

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
        error.payload = data;
        throw error;
    }

    return data;
}

export async function fetchCatalogBootstrapApi() {
    try {
        const payload = await requestJson('/catalog/bootstrap');
        const data = payload?.data;
        if (data && Array.isArray(data.products)) {
            return {
                products: data.products.length > 0 ? data.products : PRODUCTS,
                experts: Array.isArray(data.experts) && data.experts.length > 0 ? data.experts : EXPERTS,
                articles: Array.isArray(data.articles) ? data.articles : EDUCATION_ARTICLES,
                filters: data.filters || null,
                source: data.products.length > 0 ? 'api' : 'local',
            };
        }
    } catch {
        // Fallback to local preview dataset when backend server is offline
    }
    return {
        products: PRODUCTS,
        experts: EXPERTS,
        articles: EDUCATION_ARTICLES,
        filters: null,
        source: 'local',
    };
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

export async function fetchAiQuotaApi() {
    if (!hasAuthToken()) {
        return { ok: false, data: null, source: 'local' };
    }
    try {
        const payload = await requestJson('/ai-quota');
        if (payload?.data) {
            return { ok: true, data: payload.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, status: err.status, message: err.message, source: 'api' };
    }
    return { ok: false, data: null, source: 'local' };
}

export async function submitAiScan({ petType, notes, presetId, imageFile = null, history = [] }) {
    try {
        const trimmedHistory = Array.isArray(history)
            ? history
                  .slice(-3)
                  .map((item) => ({
                      role: item.role || 'user',
                      text: String(item.text || '').slice(0, 220),
                  }))
                  .filter((item) => item.text.trim() !== '')
            : [];

        let body;
        if (imageFile instanceof File) {
            const formData = new FormData();
            formData.append('pet_type', petType);
            if (notes) formData.append('notes', notes);
            if (presetId) formData.append('preset_id', presetId);
            trimmedHistory.forEach((item, idx) => {
                formData.append(`history[${idx}][role]`, item.role);
                formData.append(`history[${idx}][text]`, item.text);
            });
            formData.append('image', imageFile);
            body = formData;
        } else {
            body = JSON.stringify({
                pet_type: petType,
                notes,
                preset_id: presetId,
                history: trimmedHistory,
            });
        }

        const payload = await requestJson('/ai-scan', {
            method: 'POST',
            body,
        });
        if (payload?.data) {
            return { data: payload.data, quota: payload.quota || null, source: 'api' };
        }
    } catch (err) {
        if (err?.status === 401 || err?.status === 429 || err?.status === 422) {
            return {
                data: null,
                quota: err?.payload?.quota || null,
                error: {
                    status: err.status,
                    message: err.message,
                },
                source: 'api',
            };
        }
        // Fallback to local preview analysis when backend server is truly offline
    }

    const cleanNotes = String(notes || '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
        .trim();
    const isSimpleGreeting =
        !(imageFile instanceof File) &&
        !presetId &&
        ['halo', 'hai', 'hi', 'hello', 'pagi', 'siang', 'sore', 'malam', 'halo mora', 'hai mora', 'tes', 'ok', 'oke', 'terima kasih', 'makasih'].includes(
            cleanNotes
        );

    if (isSimpleGreeting) {
        return {
            data: {
                title: 'Mora AI Siap Membantu',
                petType,
                urgency: 'Sapaan Singkat',
                isPetRelated: false,
                isGreeting: true,
                summary:
                    'Halo! Saya Mora AI. Silakan sampaikan keluhan atau unggah foto kondisi hewan peliharaan Anda agar saya bisa membantu skrining awal dan mencocokkan obat terverifikasi.',
                solutions: [],
                redFlags: [],
                recommendedProductIds: [],
                alternativeAdvice: null,
                disclaimer:
                    'Hasil analisis AI bersifat skrining awal dan tidak menggantikan pemeriksaan fisik dokter hewan.',
            },
            source: 'local',
        };
    }

    const combined = `${presetId || ''} ${notes || ''}`.toLowerCase();
    if (
        combined.includes('muntah') ||
        combined.includes('diare') ||
        combined.includes('mencret') ||
        combined.includes('nafsu makan') ||
        combined.includes('pencernaan') ||
        combined.includes('flu') ||
        combined.includes('batuk')
    ) {
        return {
            data: {
                title: 'Keluhan Pencernaan atau Pernapasan',
                petType,
                urgency: 'Pantau & Konsultasi',
                isPetRelated: true,
                summary: `Keluhan pada ${petType} memerlukan perhatian hidrasi cairan bersih serta evaluasi dosis medis dari dokter hewan.`,
                solutions: [
                    'Berikan air minum matang bersih sedikit demi sedikit secara berkala.',
                    'Istirahatkan hewan di tempat hangat dan pantau gejala selama 24 jam.',
                    'Segera hubungi Ahli Pakar Animora jika keluhan berlangsung lebih dari 24 jam.',
                ],
                redFlags: ['Muntah/diare berulang lebih dari 3 kali sehari atau disertai lemas berat.'],
                recommendedProductIds: [],
                alternativeAdvice: {
                    honestNote: `Saat ini katalog obat terverifikasi di Animora belum memiliki produk khusus untuk keluhan tersebut pada ${petType}.`,
                    whereToBuy: 'Klinik dokter hewan terdekat atau apotek veteriner berizin resmi.',
                    brandRecommendations: ['Oralit Hewan / Pedialyte Vet', 'Pro Plan Veterinary FortiFlora', 'Zoetis'],
                },
                expertSpecialtyHint: 'Nutrisi & Pencernaan',
                disclaimer:
                    'Hasil analisis AI bersifat skrining awal dan tidak menggantikan pemeriksaan fisik dokter hewan.',
            },
            source: 'local',
        };
    }

    const fallback = AI_SCAN_PRESETS.find((p) => p.id === presetId) || AI_SCAN_PRESETS[0];
    const verifiedMedicineIds = (fallback.recommendedProductIds || []).filter((id) =>
        PRODUCTS.some((prod) => String(prod.id) === String(id) && prod.isMedicine)
    );
    return {
        data: {
            title: fallback.label,
            petType,
            urgency: fallback.urgency,
            isPetRelated: true,
            summary: fallback.summary,
            solutions: fallback.solutions,
            redFlags: ['Segera periksa langsung bila kondisi tampak memburuk dalam 24 jam.'],
            recommendedProductIds: verifiedMedicineIds,
            alternativeAdvice:
                verifiedMedicineIds.length === 0
                    ? {
                          honestNote: `Saat ini belum ada obat terverifikasi Animora yang cocok untuk ${fallback.label}.`,
                          whereToBuy: 'Klinik dokter hewan atau apotek veteriner resmi.',
                          brandRecommendations: ['Zoetis', 'Virbac'],
                      }
                    : null,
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
            return {
                ok: true,
                data: user,
                token: payload.token || '',
                workspace: payload.workspace || null,
                source: 'api',
            };
        }
    } catch (err) {
        if (err?.status && err.status >= 400 && err.status < 500) {
            return { ok: false, message: err.message };
        }
        return {
            ok: false,
            message:
                'Server backend Laravel tidak terjangkau. Pastikan php artisan serve aktif sebelum login.',
        };
    }

    return {
        ok: false,
        message: 'Respons autentikasi dari server tidak valid.',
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
            if (res.token) {
                saveAuthSession(res.data, res.token);
            }
            return {
                ok: true,
                data: res.data,
                token: res.token || '',
                message: res.message || '',
                source: 'api',
            };
        }
    } catch (err) {
        if (err?.status && err.status >= 400 && err.status < 500) {
            return { ok: false, message: err.message };
        }
        return {
            ok: false,
            message:
                'Server backend Laravel tidak terjangkau. Pastikan php artisan serve aktif sebelum mendaftar.',
        };
    }

    return {
        ok: false,
        message: 'Respons pendaftaran dari server tidak valid.',
    };
}

export async function fetchMeApi() {
    if (!hasAuthToken()) {
        return { ok: false, status: 401, data: null };
    }
    try {
        const res = await requestJson('/me');
        if (res?.data) {
            saveAuthSession(res.data);
            return { ok: true, status: 200, data: res.data };
        }
    } catch (err) {
        return { ok: false, status: err?.status || 0, message: err?.message || '' };
    }
    return { ok: false, status: 0, data: null };
}

export async function updateProfileApi(payload) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local', message: 'Silakan login terlebih dahulu.' };
    }
    try {
        const res = await requestJson('/me', {
            method: 'PUT',
            body: JSON.stringify(payload),
        });
        if (res?.data) {
            saveAuthSession(res.data);
            return { ok: true, data: res.data, source: 'api', message: res.message };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function updatePasswordApi(payload) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local', message: 'Silakan login terlebih dahulu.' };
    }
    try {
        const res = await requestJson('/password', {
            method: 'PUT',
            body: JSON.stringify(payload),
        });
        return { ok: true, source: 'api', message: res?.message || 'Kata sandi diperbarui.' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function fetchWorkspaceApi({ includeAdmin = false } = {}) {
    if (!hasAuthToken()) {
        return { ok: false, status: 401, data: null };
    }
    try {
        const suffix = includeAdmin ? '?include_admin=1' : '';
        const res = await requestJson(`/workspace${suffix}`);
        if (res?.data?.user) {
            saveAuthSession(res.data.user);
            return {
                ok: true,
                status: 200,
                source: 'api',
                data: {
                    ...res.data,
                    cart: mapCartEntries(res.data.cart),
                    admin: res.data.admin ? normalizeAdminDashboardData(res.data.admin) : null,
                },
            };
        }
    } catch (err) {
        return { ok: false, status: err?.status || 0, message: err?.message || '', data: null };
    }
    return { ok: false, status: 0, data: null };
}

export function hasAuthToken() {
    return Boolean(getStoredAuthSession().token);
}

export async function fetchCatalogFilters() {
    try {
        const payload = await requestJson('/catalog/filters');
        if (payload?.data) {
            return { data: payload.data, source: 'api' };
        }
    } catch {
        // Offline fallback handled by caller
    }
    return { data: null, source: 'local' };
}

export async function fetchArticles() {
    try {
        const payload = await requestJson('/articles');
        if (Array.isArray(payload?.data)) {
            return { data: payload.data, source: 'api' };
        }
    } catch {
        // Fallback to local frontend preview articles when backend is offline
    }
    return { data: EDUCATION_ARTICLES, source: 'local' };
}

export async function createEducationArticleApi(payload) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local', message: 'Login diperlukan untuk mempublikasikan topik.' };
    }
    try {
        const res = await requestJson('/articles', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local', message: 'Gagal mempublikasikan topik.' };
}

export async function submitProductReviewApi(slug, { rating, comment, petContext }) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/products/${encodeURIComponent(slug)}/reviews`, {
            method: 'POST',
            body: JSON.stringify({
                rating,
                comment,
                pet_context: petContext,
            }),
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function submitExpertReviewApi(expertId, { rating, comment, petContext, consultationId = null }) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/experts/${expertId}/reviews`, {
            method: 'POST',
            body: JSON.stringify({
                rating,
                comment,
                pet_context: petContext,
                consultation_id: consultationId || undefined,
            }),
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function logoutAccountApi() {
    if (!hasAuthToken()) {
        clearAuthSession();
        return;
    }
    try {
        await requestJson('/logout', { method: 'POST' });
    } catch {
        // Clear local session regardless of server response
    }
    clearAuthSession();
}

export async function fetchMyWishlistsApi() {
    if (!hasAuthToken()) {
        return { data: null, source: 'local' };
    }
    try {
        const payload = await requestJson('/wishlists');
        if (Array.isArray(payload?.data)) {
            return { data: payload.data.map((p) => p.id), source: 'api' };
        }
    } catch {
        // Ignore offline fallback
    }
    return { data: null, source: 'local' };
}

export async function toggleWishlistApi(productId) {
    if (!hasAuthToken() || typeof productId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/wishlists/toggle', {
            method: 'POST',
            body: JSON.stringify({ product_id: productId }),
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch {
        return { ok: false, source: 'local' };
    }
}

function mapCartEntries(entries) {
    if (!Array.isArray(entries)) {
        return [];
    }
    return entries
        .filter((entry) => entry.product)
        .map((entry) => ({
            cartItemId: entry.id,
            product: entry.product,
            qty: entry.qty,
        }));
}

export async function fetchMyCartApi() {
    if (!hasAuthToken()) {
        return { data: null, source: 'local' };
    }
    try {
        const payload = await requestJson('/cart');
        if (Array.isArray(payload?.data)) {
            return {
                data: mapCartEntries(payload.data),
                source: 'api',
            };
        }
    } catch {
        // Fallback cleanly
    }
    return { data: null, source: 'local' };
}

export async function addToCartApi(productId, qty = 1) {
    if (!hasAuthToken() || typeof productId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/cart/items', {
            method: 'POST',
            body: JSON.stringify({ product_id: productId, qty }),
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function updateCartItemApi(cartItemId, qty) {
    if (!hasAuthToken() || !cartItemId) {
        return { ok: false, source: 'local' };
    }
    try {
        await requestJson(`/cart/items/${cartItemId}`, {
            method: 'PATCH',
            body: JSON.stringify({ qty }),
        });
        return { ok: true, source: 'api' };
    } catch {
        return { ok: false, source: 'local' };
    }
}

export async function removeCartItemApi(cartItemId) {
    if (!hasAuthToken() || !cartItemId) {
        return { ok: false, source: 'local' };
    }
    try {
        await requestJson(`/cart/items/${cartItemId}`, {
            method: 'DELETE',
        });
        return { ok: true, source: 'api' };
    } catch {
        return { ok: false, source: 'local' };
    }
}

export async function fetchMyOrdersApi() {
    if (!hasAuthToken()) {
        return { data: INITIAL_USER_ORDERS, source: 'local' };
    }
    try {
        const payload = await requestJson('/orders');
        if (Array.isArray(payload?.data)) {
            return { data: payload.data, source: 'api' };
        }
    } catch {
        // Fallback when offline
    }
    return { data: INITIAL_USER_ORDERS, source: 'local' };
}

export async function fetchMyAiHistoryApi() {
    if (!hasAuthToken()) {
        return { data: INITIAL_AI_HISTORY, source: 'local' };
    }
    try {
        const payload = await requestJson('/ai-diagnoses');
        if (Array.isArray(payload?.data)) {
            return { data: payload.data, source: 'api' };
        }
    } catch {
        // Fallback when offline
    }
    return { data: INITIAL_AI_HISTORY, source: 'local' };
}

export async function deleteAiDiagnosisApi(diagnosisId) {
    if (!hasAuthToken() || typeof diagnosisId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/ai-diagnoses/${diagnosisId}`, {
            method: 'DELETE',
        });
        return { ok: true, message: res?.message, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function clearAiDiagnosesApi() {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/ai-diagnoses', {
            method: 'DELETE',
        });
        return { ok: true, message: res?.message, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function validatePromoCodeApi(code, subtotal) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/promo-codes/validate', {
            method: 'POST',
            body: JSON.stringify({ code, subtotal }),
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

const ADDRESS_CACHE_KEY_PREFIX = 'animora_cached_addresses_';

export function getCachedAddresses(userId) {
    if (typeof window === 'undefined' || !userId) return [];
    try {
        const raw = window.localStorage.getItem(`${ADDRESS_CACHE_KEY_PREFIX}${userId}`);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function saveCachedAddresses(userId, addresses) {
    if (typeof window === 'undefined' || !userId) return;
    try {
        window.localStorage.setItem(
            `${ADDRESS_CACHE_KEY_PREFIX}${userId}`,
            JSON.stringify(Array.isArray(addresses) ? addresses : [])
        );
    } catch {
        // Ignore quota errors
    }
}

export async function fetchMyAddressesApi() {
    if (!hasAuthToken()) {
        return { ok: false, data: [], source: 'local' };
    }
    try {
        const res = await requestJson('/addresses');
        if (Array.isArray(res?.data)) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch {
        // Fallback when offline
    }
    return { ok: false, data: [], source: 'local' };
}

export async function createAddressApi(payload) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/addresses', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function updateAddressApi(addressId, payload) {
    if (!hasAuthToken() || typeof addressId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/addresses/${addressId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
        });
        if (res?.data) {
            return { ok: true, data: res.data, message: res.message, source: 'api' };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function deleteAddressApi(addressId) {
    if (!hasAuthToken() || typeof addressId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/addresses/${addressId}`, {
            method: 'DELETE',
        });
        return { ok: true, message: res?.message, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function fetchMidtransConfigApi() {
    try {
        const res = await requestJson('/payments/midtrans/config');
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch {
        // Fallback when offline
    }
    return { ok: false, data: { isConfigured: false, clientKey: '', snapJsUrl: 'https://app.sandbox.midtrans.com/snap/snap.js' }, source: 'local' };
}

export async function createMidtransTokenApi(orderNumber) {
    if (!hasAuthToken()) {
        return { ok: false, configured: false, source: 'local', message: 'Login diperlukan untuk pembayaran Midtrans.' };
    }
    try {
        const res = await requestJson(`/orders/${encodeURIComponent(orderNumber)}/midtrans-token`, {
            method: 'POST',
        });
        if (res?.data) {
            return {
                ok: Boolean(res.data.ok),
                configured: Boolean(res.data.configured),
                data: res.data,
                message: res.message || res.data.message || '',
                source: 'api',
            };
        }
    } catch (err) {
        return { ok: false, configured: true, source: 'api', message: err.message };
    }
    return { ok: false, configured: false, source: 'local' };
}

export async function checkMidtransStatusApi(orderNumber) {
    if (!hasAuthToken()) {
        return { ok: false, paid: false, source: 'local', message: 'Silakan login terlebih dahulu.' };
    }
    try {
        const res = await requestJson(`/orders/${encodeURIComponent(orderNumber)}/midtrans-status`, {
            method: 'POST',
        });
        if (res?.data) {
            return {
                ok: true,
                paid: Boolean(res.data.paid),
                transactionStatus: res.data.transactionStatus || 'pending',
                order: res.data.order || null,
                message: res.message || '',
                source: 'api',
            };
        }
    } catch (err) {
        return { ok: false, paid: false, source: 'api', message: err.message };
    }
    return { ok: false, paid: false, source: 'local', message: 'Gagal memeriksa status transaksi.' };
}

export function loadMidtransSnapScript(snapJsUrl, clientKey) {
    return new Promise((resolve, reject) => {
        if (typeof window === 'undefined') {
            reject(new Error('Browser window tidak tersedia.'));
            return;
        }
        if (window.snap && typeof window.snap.pay === 'function') {
            resolve(window.snap);
            return;
        }
        const existing = document.getElementById('midtrans-snap-script');
        if (existing) {
            existing.remove();
        }
        const script = document.createElement('script');
        script.id = 'midtrans-snap-script';
        script.src = snapJsUrl || 'https://app.sandbox.midtrans.com/snap/snap.js';
        if (clientKey) {
            script.setAttribute('data-client-key', clientKey);
        }
        script.async = true;
        const timerId = window.setTimeout(() => {
            reject(new Error('Waktu memuat jendela Midtrans Snap habis. Periksa koneksi internet Anda lalu coba cek/bayar ulang.'));
        }, 12000);
        script.onload = () => {
            window.clearTimeout(timerId);
            if (window.snap && typeof window.snap.pay === 'function') {
                resolve(window.snap);
            } else {
                reject(new Error('Midtrans Snap gagal diinisialisasi.'));
            }
        };
        script.onerror = () => {
            window.clearTimeout(timerId);
            reject(new Error('Gagal memuat skrip Midtrans Snap.js.'));
        };
        document.body.appendChild(script);
    });
}

export async function createCheckoutOrderApi(payload) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local', message: 'Anda sedang dalam mode pratinjau lokal.' };
    }
    try {
        const res = await requestJson('/checkout', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function payOrderApi(orderNumber, paymentMeta = null) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/orders/${encodeURIComponent(orderNumber)}/pay`, {
            method: 'POST',
            body: paymentMeta ? JSON.stringify(paymentMeta) : undefined,
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function completeStoreOrderApi(storeOrderId) {
    if (!hasAuthToken() || typeof storeOrderId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/store-orders/${storeOrderId}/complete`, {
            method: 'POST',
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function submitStoreDisputeApi(storeOrderId, { reason, description = '' }) {
    if (!hasAuthToken() || typeof storeOrderId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/store-orders/${storeOrderId}/disputes`, {
            method: 'POST',
            body: JSON.stringify({ reason, description }),
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function fetchConsultationsApi() {
    if (!hasAuthToken()) {
        return { ok: false, data: [], source: 'local' };
    }
    try {
        const res = await requestJson('/consultations');
        if (Array.isArray(res?.data)) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, status: err?.status || 0, data: [], source: 'api', message: err?.message || '' };
    }
    return { ok: false, data: [], source: 'local' };
}

export async function fetchConsultationMessagesApi(consultationId) {
    if (!hasAuthToken() || !consultationId) {
        return { ok: false, data: [], source: 'local' };
    }
    try {
        const res = await requestJson(`/consultations/${consultationId}/messages`);
        if (Array.isArray(res?.data)) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, status: err?.status || 0, data: [], source: 'api', message: err?.message || '' };
    }
    return { ok: false, data: [], source: 'local' };
}

export async function updateConsultationStateApi(consultationId, payload) {
    if (!hasAuthToken() || !consultationId) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/consultations/${consultationId}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, status: err?.status || 0, source: 'api', message: err?.message || '' };
    }
    return { ok: false, source: 'local' };
}

export async function payConsultationApi(consultationId, paymentMethod = 'qris') {
    if (!hasAuthToken() || !consultationId) {
        return { ok: false, source: 'local', message: 'Silakan login terlebih dahulu.' };
    }
    try {
        const res = await requestJson(`/consultations/${consultationId}/pay`, {
            method: 'POST',
            body: JSON.stringify({ payment_method: paymentMethod }),
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api', message: res.message };
        }
    } catch (err) {
        return { ok: false, status: err?.status || 0, source: 'api', message: err?.message || 'Pembayaran gagal.' };
    }
    return { ok: false, source: 'local', message: 'Pembayaran gagal diproses.' };
}

export async function createConsultationApi(payload) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local', message: 'Silakan login sebagai User untuk membuat sesi dengan pakar.' };
    }
    try {
        const res = await requestJson('/consultations', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api', message: res.message };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function sendConsultationMessageApi(consultationId, payload) {
    if (!hasAuthToken() || !consultationId) {
        return { ok: false, source: 'local' };
    }
    try {
        let body;
        if (payload?.attachment instanceof File) {
            const formData = new FormData();
            Object.entries(payload).forEach(([k, v]) => {
                if (v !== undefined && v !== null && v !== '') {
                    formData.append(k, v);
                }
            });
            body = formData;
        } else {
            body = JSON.stringify(payload);
        }

        const res = await requestJson(`/consultations/${consultationId}/messages`, {
            method: 'POST',
            body,
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function fetchSellerDashboardApi() {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/seller/dashboard');
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch {
        // Fallback
    }
    return { ok: false, source: 'local' };
}

export async function updateSellerStoreApi(payload) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/seller/store', {
            method: 'PUT',
            body: JSON.stringify(payload),
        });
        return { ok: true, data: res?.data, source: 'api', message: res?.message };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

function buildSellerProductBody(payload, extraFields = {}) {
    const hasFiles = payload?.image instanceof File || payload?.doctor_label_image instanceof File;
    if (!hasFiles) {
        return {
            method: null,
            body: JSON.stringify({ ...payload, ...extraFields }),
        };
    }

    const formData = new FormData();
    Object.entries({ ...payload, ...extraFields }).forEach(([key, val]) => {
        if (val === undefined || val === null || val === '') return;
        if (typeof val === 'boolean') {
            formData.append(key, val ? '1' : '0');
        } else if (typeof val === 'object' && !(val instanceof File)) {
            Object.entries(val).forEach(([subK, subV]) => {
                formData.append(`${key}[${subK}]`, String(subV));
            });
        } else {
            formData.append(key, val);
        }
    });
    return { method: 'POST', body: formData };
}

export async function createSellerProductApi(payload) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const { body } = buildSellerProductBody(payload);
        const res = await requestJson('/seller/products', {
            method: 'POST',
            body,
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api', message: res.message };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function updateSellerProductApi(productId, payload) {
    if (!hasAuthToken() || typeof productId !== 'number') {
        return { ok: false, source: 'local', message: 'Sesi login penjual diperlukan.' };
    }
    try {
        const hasImageFile = payload?.image instanceof File;
        const { body } = buildSellerProductBody(payload, hasImageFile ? { _method: 'PATCH' } : {});
        const res = await requestJson(`/seller/products/${productId}`, {
            method: hasImageFile ? 'POST' : 'PATCH',
            body,
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api', message: res.message };
        }
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
    return { ok: false, source: 'local' };
}

export async function deleteSellerProductApi(productId) {
    if (!hasAuthToken() || typeof productId !== 'number') {
        return { ok: false, source: 'local', message: 'Sesi login penjual diperlukan.' };
    }
    try {
        const res = await requestJson(`/seller/products/${productId}`, {
            method: 'DELETE',
        });
        return { ok: true, source: 'api', message: res?.message || 'Produk berhasil dihapus.' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function processSellerOrderApi(storeOrderId) {
    if (!hasAuthToken() || typeof storeOrderId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/seller/orders/${storeOrderId}/process`, {
            method: 'POST',
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function shipSellerOrderApi(storeOrderId, { courierName, trackingNumber }) {
    if (!hasAuthToken() || typeof storeOrderId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/seller/orders/${storeOrderId}/ship`, {
            method: 'POST',
            body: JSON.stringify({
                courier_name: courierName,
                tracking_number: trackingNumber,
            }),
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function fetchExpertDashboardApi() {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/expert/dashboard');
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch {
        // Fallback
    }
    return { ok: false, source: 'local' };
}

export async function updateExpertProfileApi(payload) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/expert/profile', {
            method: 'PUT',
            body: JSON.stringify(payload),
        });
        return { ok: true, data: res?.data, source: 'api', message: res?.message };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function decideExpertHireApi(consultationId, action, reason = '') {
    if (!hasAuthToken() || typeof consultationId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/expert/consultations/${consultationId}/${action}`, {
            method: 'POST',
            body: reason ? JSON.stringify({ reason }) : undefined,
        });
        return { ok: true, data: res?.data, source: 'api', message: res?.message };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

function normalizeAdminDashboardData(raw) {
    return {
        stores: raw?.stores || [],
        medicines: raw?.medicines || [],
        experts: raw?.experts || [],
        disputes: raw?.disputes || [],
        payouts: raw?.payouts || [],
        escrowOrders: raw?.escrowOrders || [],
        escrowSummary: raw?.escrowSummary || {
            paidHeldTotal: 0,
            paidHeldCount: 0,
            pendingPayoutTotal: 0,
            pendingPayoutCount: 0,
            processedPayoutTotal: 0,
        },
        products: raw?.products || null,
        categories: raw?.categories || [],
        petTypes: raw?.petTypes || [],
    };
}

export async function fetchAdminDashboardApi() {
    if (!hasAuthToken()) {
        return { ok: false, data: INITIAL_ADMIN_QUEUES, source: 'local' };
    }
    try {
        const res = await requestJson('/admin/dashboard');
        if (res?.data) {
            return {
                ok: true,
                source: 'api',
                data: normalizeAdminDashboardData(res.data),
            };
        }
    } catch {
        // Fallback to local snapshot below
    }
    return { ok: false, data: INITIAL_ADMIN_QUEUES, source: 'local' };
}

export async function decideAdminVerificationApi(type, id, status, note = '') {
    if (!hasAuthToken() || typeof id !== 'number') {
        return { ok: false, source: 'local' };
    }
    const segment = type === 'store' ? 'stores' : type === 'medicine' ? 'medicines' : 'experts';
    try {
        const res = await requestJson(`/admin/verifications/${segment}/${id}`, {
            method: 'POST',
            body: JSON.stringify({ status, note }),
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function toggleAdminProductActiveApi(productId) {
    if (!hasAuthToken() || typeof productId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/admin/products/${productId}/toggle-active`, {
            method: 'POST',
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function resolveAdminDisputeApi(disputeId, status, resolutionNotes = '') {
    if (!hasAuthToken() || typeof disputeId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/admin/disputes/${disputeId}/resolve`, {
            method: 'POST',
            body: JSON.stringify({ status, resolution_notes: resolutionNotes }),
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function processAdminPayoutApi(payoutId) {
    if (!hasAuthToken() || typeof payoutId !== 'number') {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson(`/admin/payouts/${payoutId}/process`, {
            method: 'POST',
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function createAdminCategoryApi(name, isMedicineCategory = false) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/admin/categories', {
            method: 'POST',
            body: JSON.stringify({ name, is_medicine_category: isMedicineCategory }),
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function createAdminPetTypeApi(name) {
    if (!hasAuthToken()) {
        return { ok: false, source: 'local' };
    }
    try {
        const res = await requestJson('/admin/pet-types', {
            method: 'POST',
            body: JSON.stringify({ name }),
        });
        return { ok: true, data: res?.data, source: 'api' };
    } catch (err) {
        return { ok: false, source: 'api', message: err.message };
    }
}

export async function fetchNotificationsApi() {
    if (!hasAuthToken()) {
        return { data: [], unreadCount: 0, source: 'local' };
    }
    try {
        const res = await requestJson('/notifications');
        return {
            data: Array.isArray(res?.data) ? res.data : [],
            unreadCount: res?.meta?.unreadCount ?? 0,
            source: 'api',
        };
    } catch {
        return { data: [], unreadCount: 0, source: 'local' };
    }
}

export async function markNotificationReadApi(id = 'all') {
    if (!hasAuthToken()) return;
    try {
        await requestJson(`/notifications/${id}/read`, { method: 'POST' });
    } catch {
        // Ignore offline errors
    }
}

export async function submitArticleComment({ slug, text }) {
    if (!hasAuthToken()) {
        return {
            ok: false,
            status: 401,
            message: 'Silakan masuk ke akun Animora terlebih dahulu untuk mengirim komentar.',
        };
    }
    try {
        const res = await requestJson(`/articles/${slug}/comments`, {
            method: 'POST',
            body: JSON.stringify({ text }),
        });
        if (res?.data) {
            return { ok: true, data: res.data, source: 'api' };
        }
    } catch (err) {
        return {
            ok: false,
            status: err?.status || 0,
            message: err?.message || 'Gagal mengirim komentar diskusi.',
        };
    }
    return {
        ok: false,
        status: 0,
        message: 'Server backend tidak mengembalikan data komentar.',
    };
}

const ROLE_LABELS = {
    user: 'User',
    seller: 'Penjual',
    medicine_seller: 'Penjual Obat',
    expert: 'Ahli Pakar',
    admin: 'Admin',
};

function getRoleLabel(role) {
    return ROLE_LABELS[role] || 'User';
}

export async function startGoogleOAuth({ role = 'user', mode = 'login' } = {}) {
    if (role === 'admin') {
        return {
            ok: false,
            message: 'Login Google dinonaktifkan untuk akun Admin demi keamanan akses internal.',
        };
    }

    const params = new URLSearchParams({
        role,
        mode,
    });

    try {
        const payload = await requestJson(`/auth/google/redirect?${params.toString()}`, {
            method: 'GET',
        });
        const redirectUrl = payload?.url || payload?.data?.url;

        if (redirectUrl && typeof window !== 'undefined') {
            window.location.assign(redirectUrl);
            return { ok: true, redirected: true, url: redirectUrl };
        }

        return {
            ok: false,
            message:
                payload?.message ||
                'Backend belum mengembalikan URL otorisasi Google Cloud Console.',
        };
    } catch (err) {
        if (!err?.status || err.status === 404) {
            return {
                ok: false,
                message:
                    'Endpoint /api/auth/google/redirect belum aktif di Laravel backend atau server API belum berjalan.',
            };
        }

        return {
            ok: false,
            message: err.message || 'Gagal memulai autentikasi Google.',
        };
    }
}

export async function loginWithGoogleToken({ role = 'user', credential } = {}) {
    if (role === 'admin') {
        return {
            ok: false,
            message: 'Login Google dinonaktifkan untuk akun Admin.',
        };
    }

    if (!credential) {
        return { ok: false, message: 'Credential ID Token Google tidak ditemukan.' };
    }

    try {
        const payload = await requestJson('/auth/google/token', {
            method: 'POST',
            body: JSON.stringify({ role, credential }),
        });

        if (payload?.data) {
            const resolvedRole = payload.data.role === 'admin' ? 'user' : payload.data.role || role;
            const user = {
                ...payload.data,
                role: resolvedRole,
                roleLabel: payload.data.roleLabel || getRoleLabel(resolvedRole),
                authProvider: payload.data.authProvider || 'google',
                verificationStatus:
                    payload.data.verificationStatus ||
                    (resolvedRole === 'medicine_seller' || resolvedRole === 'expert'
                        ? 'pending'
                        : 'active'),
            };
            saveAuthSession(user, payload.token || '');
            return {
                ok: true,
                data: user,
                token: payload.token || '',
                workspace: payload.workspace || null,
                source: 'api',
            };
        }
    } catch (err) {
        return {
            ok: false,
            message: err?.message || 'Verifikasi Google Sign-In gagal.',
        };
    }

    return { ok: false, message: 'Respons login Google dari server tidak valid.' };
}

const GOOGLE_QUERY_KEYS = [
    'google_token',
    'google_email',
    'google_name',
    'google_role',
    'google_verification_status',
    'google_onboarding',
    'google_proof',
    'oauth_error',
];

function stripGoogleQueryParams(params, keys = GOOGLE_QUERY_KEYS) {
    if (typeof window === 'undefined') return;
    keys.forEach((key) => params.delete(key));
    const remaining = params.toString();
    const nextUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);
}

export function consumeGoogleOAuthFromUrl({ keepOnboardingParams = false } = {}) {
    if (typeof window === 'undefined') {
        return { handled: false };
    }

    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('oauth_error');
    const googleToken = params.get('google_token');

    if (oauthError) {
        stripGoogleQueryParams(params);
        return { handled: true, ok: false, error: oauthError };
    }

    if (googleToken) {
        const rawRole = params.get('google_role') || 'user';
        const role = rawRole === 'admin' ? 'user' : rawRole;
        const email = params.get('google_email') || '';
        const name = params.get('google_name') || (email ? email.split('@')[0] : 'Pengguna Google');
        const verificationStatus =
            params.get('google_verification_status') ||
            (role === 'medicine_seller' || role === 'expert' ? 'pending' : 'active');
        const needsOnboarding = params.get('google_onboarding') === '1';

        const user = {
            name,
            email,
            role,
            roleLabel: getRoleLabel(role),
            authProvider: 'google',
            verificationStatus,
        };

        saveAuthSession(user, googleToken);
        stripGoogleQueryParams(
            params,
            keepOnboardingParams
                ? ['google_token', 'google_verification_status', 'oauth_error']
                : GOOGLE_QUERY_KEYS
        );

        return {
            handled: true,
            ok: true,
            user,
            token: googleToken,
            needsOnboarding,
            source: 'api',
        };
    }

    return { handled: false };
}

export function consumeGoogleRegisterPrefill() {
    if (typeof window === 'undefined') {
        return null;
    }

    const params = new URLSearchParams(window.location.search);
    const isOnboarding = params.get('google_onboarding') === '1';
    const email = params.get('google_email') || '';
    const name = params.get('google_name') || '';
    const role = params.get('google_role') || 'user';
    const googleProof = params.get('google_proof') || '';

    if (!isOnboarding && !email) {
        return null;
    }

    stripGoogleQueryParams(params, [
        'google_onboarding',
        'google_email',
        'google_name',
        'google_role',
        'google_proof',
    ]);
    return {
        email,
        name,
        role: role === 'admin' ? 'user' : role,
        googleProof,
    };
}
