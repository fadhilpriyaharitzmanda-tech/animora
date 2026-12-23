import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
    EDUCATION_ARTICLES,
    EXPERTS,
    INITIAL_ADMIN_QUEUES,
    INITIAL_AI_HISTORY,
    INITIAL_USER_ORDERS,
    PRODUCTS,
    ROLES_SPEC,
} from './data/animoraData';
import {
    addToCartApi,
    clearAuthSession,
    clearAiDiagnosesApi,
    completeStoreOrderApi,
    consumeGoogleOAuthFromUrl,
    createAddressApi,
    createAdminCategoryApi,
    createAdminPetTypeApi,
    createEducationArticleApi,
    decideAdminVerificationApi,
    deleteAddressApi,
    deleteAiDiagnosisApi,
    fetchAdminDashboardApi,
    fetchCatalogBootstrapApi,
    fetchExperts,
    fetchMyAddressesApi,
    fetchMyOrdersApi,
    fetchNotificationsApi,
    fetchProducts,
    fetchWorkspaceApi,
    getCachedAddresses,
    getStoredAuthSession,
    hasAuthToken,
    logoutAccountApi,
    markNotificationReadApi,
    payOrderApi,
    processAdminPayoutApi,
    removeCartItemApi,
    resolveAdminDisputeApi,
    saveCachedAddresses,
    submitExpertReviewApi,
    submitProductReviewApi,
    submitStoreDisputeApi,
    toggleAdminProductActiveApi,
    toggleWishlistApi,
    updateCartItemApi,
} from './services/api';
import Header from './components/Header';
import MobileBottomNav from './components/MobileBottomNav';
import HomePage from './components/HomePage';
const CatalogPage = lazy(() => import('./components/CatalogPage'));
const ProductDetailPage = lazy(() => import('./components/ProductDetailPage'));
const CheckoutPage = lazy(() => import('./components/CheckoutPage'));
const EducationPage = lazy(() => import('./components/EducationPage'));
const ArticleDetailPage = lazy(() => import('./components/ArticleDetailPage'));
const ExpertsPage = lazy(() => import('./components/ExpertsPage'));
const ExpertDetailPage = lazy(() => import('./components/ExpertDetailPage'));
const ExpertChatPage = lazy(() => import('./components/ExpertChatPage'));
const LoginPage = lazy(() => import('./components/LoginPage'));
const RegisterPage = lazy(() => import('./components/RegisterPage'));
const MoraAiPage = lazy(() => import('./components/MoraAiPage'));
const SellerDashboardPage = lazy(() => import('./components/SellerDashboardPage'));
const UserOrdersPage = lazy(() => import('./components/UserOrdersPage'));
const ExpertDashboardPage = lazy(() => import('./components/ExpertDashboardPage'));
const AdminDashboardPage = lazy(() => import('./components/AdminDashboardPage'));
import { CameraIcon, ChatIcon, CheckIcon, CloseIcon, UserIcon } from './components/Icons';
import { ProductVisual } from './components/ProductVisuals';
import {
    CartDrawer,
    ExpertDialog,
    NavDrawer,
    NotificationsDialog,
    ProductDetailDialog,
    RolesDialog,
} from './components/ModalsAndDrawers';

function resolvePageFromPath(pathname) {
    const clean = (pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
    if (clean === '/admin/login') return 'admin-login';
    if (clean === '/admin' || clean === '/admin/verifications') return 'admin-dashboard';
    if (clean === '/login') return 'login';
    if (clean === '/register') return 'register';
    if (clean === '/katalog') return 'catalog';
    if (clean === '/orders') return 'orders';
    if (clean === '/profile') return 'profile';
    if (clean === '/checkout') return 'checkout';
    if (clean.startsWith('/produk/')) return 'product-detail';
    if (clean.startsWith('/edukasi/')) return 'article-detail';
    if (clean === '/edukasi') return 'education';
    if (clean === '/pakar/chat') return 'expert-chat';
    if (clean.startsWith('/pakar/')) return 'expert-detail';
    if (clean === '/pakar') return 'experts';
    if (clean === '/ai-scan') return 'ai-scan';
    if (clean === '/seller/dashboard') return 'seller-dashboard';
    if (clean === '/expert/dashboard') return 'expert-dashboard';
    return 'home';
}

function resolveProductSlugFromPath(pathname) {
    const clean = (pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
    if (clean.startsWith('/produk/')) {
        return decodeURIComponent(clean.replace(/^\/produk\//, ''));
    }
    return '';
}

function resolveExpertIdFromPath(pathname) {
    const clean = (pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
    if (clean.startsWith('/pakar/') && clean !== '/pakar/chat') {
        return decodeURIComponent(clean.replace(/^\/pakar\//, ''));
    }
    return '';
}

function resolveArticleSlugFromPath(pathname) {
    const clean = (pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
    if (clean.startsWith('/edukasi/')) {
        return decodeURIComponent(clean.replace(/^\/edukasi\//, ''));
    }
    return '';
}

function resolveChatLaunchFromLocation(rawPath = null) {
    if (typeof window === 'undefined' && !rawPath) {
        return { expertId: null, consultationId: null, attachedScanLabel: '' };
    }
    const queryString = rawPath
        ? rawPath.includes('?')
            ? rawPath.slice(rawPath.indexOf('?'))
            : ''
        : window.location.search || '';
    const params = new URLSearchParams(queryString);
    const expertParam = params.get('expert');
    const consultationParam = params.get('consultation');
    const scanParam = params.get('scan') || '';
    return {
        expertId: expertParam && /^\d+$/.test(expertParam) ? Number(expertParam) : expertParam || null,
        consultationId:
            consultationParam && /^\d+$/.test(consultationParam) ? Number(consultationParam) : null,
        attachedScanLabel: scanParam,
    };
}

export default function App() {
    const [activePage, setActivePage] = useState(() =>
        typeof window !== 'undefined' ? resolvePageFromPath(window.location.pathname) : 'home'
    );
    const [selectedProductSlug, setSelectedProductSlug] = useState(() =>
        typeof window !== 'undefined' ? resolveProductSlugFromPath(window.location.pathname) : ''
    );
    const [selectedArticleSlug, setSelectedArticleSlug] = useState(() =>
        typeof window !== 'undefined' ? resolveArticleSlugFromPath(window.location.pathname) : ''
    );
    const [selectedExpertId, setSelectedExpertId] = useState(() =>
        typeof window !== 'undefined' ? resolveExpertIdFromPath(window.location.pathname) : ''
    );
    const [extraReviewsByExpert, setExtraReviewsByExpert] = useState({});
    const [extraReviewsByProduct, setExtraReviewsByProduct] = useState({});
    const [directCheckoutProduct, setDirectCheckoutProduct] = useState(null);
    const [checkoutBackPath, setCheckoutBackPath] = useState('/katalog');
    const [flyEffect, setFlyEffect] = useState(null);
    const [cartToast, setCartToast] = useState(null);
    const [authToast, setAuthToast] = useState(null);
    const [cartBump, setCartBump] = useState(false);
    const toastTimerRef = useRef(null);
    const authToastTimerRef = useRef(null);
    const [currentUser, setCurrentUser] = useState(() => getStoredAuthSession().user);
    const [authGuardNotice, setAuthGuardNotice] = useState('');
    const [products, setProducts] = useState(PRODUCTS);
    const [experts, setExperts] = useState(EXPERTS);
    const [articles, setArticles] = useState(EDUCATION_ARTICLES);
    const [userOrders, setUserOrders] = useState(INITIAL_USER_ORDERS);
    const [userAddresses, setUserAddresses] = useState(() => {
        const storedUser = getStoredAuthSession().user;
        return getCachedAddresses(storedUser?.id);
    });
    const [preferredShipping, setPreferredShipping] = useState(() => {
        if (typeof window === 'undefined') return 'reguler';
        return window.localStorage.getItem('animora_preferred_shipping') || 'reguler';
    });
    const [aiHistory, setAiHistory] = useState(INITIAL_AI_HISTORY);
    const [aiQuota, setAiQuota] = useState(null);
    const [postLoginPath, setPostLoginPath] = useState('');
    const [adminQueues, setAdminQueues] = useState(INITIAL_ADMIN_QUEUES);
    const [sellerDashboardData, setSellerDashboardData] = useState(null);
    const [expertDashboardData, setExpertDashboardData] = useState(null);
    const [catalogFilters, setCatalogFilters] = useState({ categories: [], petTypes: [], sellerTypes: [] });
    const [adminMasters, setAdminMasters] = useState({ categories: [], petTypes: [] });
    const [notifications, setNotifications] = useState([]);
    const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
    const [apiSource, setApiSource] = useState('local');

    // Measure fixed header height so main content never sits behind the fixed navbar
    const headerRef = useRef(null);
    const [headerHeight, setHeaderHeight] = useState(65);

    // Catalog filter states
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [selectedPets, setSelectedPets] = useState([]);
    const [selectedSellerTypes, setSelectedSellerTypes] = useState([]);
    const [onlyNewFilter, setOnlyNewFilter] = useState(false);
    const [quickPetFilter, setQuickPetFilter] = useState('');
    const [maxPrice, setMaxPrice] = useState(null);
    const [isCatalogLoading, setIsCatalogLoading] = useState(false);

    // Interactive user states
    const [wishlistIds, setWishlistIds] = useState([]);
    const [cartItems, setCartItems] = useState([]);

    // Modal & Drawer states
    const [menuOpen, setMenuOpen] = useState(false);
    const [accountSheetOpen, setAccountSheetOpen] = useState(false);
    const [cartOpen, setCartOpen] = useState(false);
    const [rolesOpen, setRolesOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [activeProduct, setActiveProduct] = useState(null);
    const [aiInitialPreset, setAiInitialPreset] = useState(null);
    const [chatLaunch, setChatLaunch] = useState(() => resolveChatLaunchFromLocation());
    const [expertState, setExpertState] = useState({
        open: false,
        expert: null,
        mode: 'chat',
        attachedScanLabel: '',
    });

    const navigateToPath = (path) => {
        if (typeof window !== 'undefined') {
            const currentFull = `${window.location.pathname}${window.location.search || ''}`;
            if (currentFull !== path) {
                window.history.pushState({}, '', path);
            }
        }
        const nextPage = resolvePageFromPath(path);
        setActivePage(nextPage);
        setSelectedProductSlug(resolveProductSlugFromPath(path));
        setSelectedArticleSlug(resolveArticleSlugFromPath(path));
        setSelectedExpertId(resolveExpertIdFromPath(path));
        if (nextPage === 'expert-chat') {
            setChatLaunch(resolveChatLaunchFromLocation(path));
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const navigateToPage = (page) => {
        if (page === 'catalog') navigateToPath('/katalog');
        else if (page === 'orders') navigateToPath('/orders');
        else if (page === 'profile') navigateToPath('/profile');
        else if (page === 'education') navigateToPath('/edukasi');
        else if (page === 'experts') navigateToPath('/pakar');
        else if (page === 'expert-chat') navigateToPath('/pakar/chat');
        else if (page === 'expert-dashboard') navigateToPath('/expert/dashboard');
        else if (page === 'admin-dashboard') navigateToPath('/admin');
        else if (page === 'ai-scan') navigateToPath('/ai-scan');
        else if (page === 'seller-dashboard') navigateToPath('/seller/dashboard');
        else if (page === 'checkout') navigateToPath('/checkout');
        else if (page === 'login') navigateToPath('/login');
        else if (page === 'register') navigateToPath('/register');
        else if (page === 'admin-login') navigateToPath('/admin/login');
        else navigateToPath('/');
    };

    const openMoraAiPage = (preset = null) => {
        setAiInitialPreset(preset);
        if (!currentUser || !hasAuthToken()) {
            setPostLoginPath('/ai-scan');
            setAuthGuardNotice('');
            navigateToPath('/login');
            return;
        }
        navigateToPath('/ai-scan');
    };

    const openExpertDetailPage = (expert) => {
        if (!expert) return;
        setSelectedExpertId(expert.id);
        navigateToPath(`/pakar/${expert.id}`);
    };

    const openArticleDetailPage = (article) => {
        if (!article) return;
        const slug = article.slug || article.id;
        setSelectedArticleSlug(slug);
        navigateToPath(`/edukasi/${slug}`);
    };

    const handleAddExpertReview = async (expertId, entry) => {
        setExtraReviewsByExpert((prev) => ({
            ...prev,
            [expertId]: [entry, ...(prev[expertId] || [])],
        }));

        if (hasAuthToken()) {
            const res = await submitExpertReviewApi(expertId, {
                rating: Number(entry?.rating) || 5,
                comment: entry?.comment || entry?.text || '',
                petContext: entry?.pet || entry?.petContext || entry?.petType || '',
            });
            if (res.ok) {
                fetchExperts().then((expRes) => setExperts(expRes.data));
            }
        }
    };

    const openExpertChatPage = (expert = null, attachedScanLabel = '', consultationId = null) => {
        const params = new URLSearchParams();
        if (expert?.id) {
            params.set('expert', String(expert.id));
        }
        if (consultationId) {
            params.set('consultation', String(consultationId));
        }
        if (attachedScanLabel) {
            params.set('scan', attachedScanLabel);
        }
        const targetPath = params.toString() ? `/pakar/chat?${params.toString()}` : '/pakar/chat';

        setChatLaunch({
            expertId: expert?.id || null,
            consultationId: consultationId || null,
            attachedScanLabel: attachedScanLabel || '',
        });

        if (!currentUser || !hasAuthToken()) {
            setPostLoginPath(targetPath);
            setAuthGuardNotice(
                'Silakan masuk terlebih dahulu untuk memulai sesi chat konsultasi dengan Ahli Pakar.'
            );
            navigateToPath('/login');
            return;
        }

        navigateToPath(targetPath);
    };

    const openProductDetailPage = (prod) => {
        if (!prod) return;
        setActiveProduct(null);
        const slug = prod.slug || prod.id;
        setSelectedProductSlug(slug);
        navigateToPath(`/produk/${slug}`);
    };

    const handleAddProductReview = async (productId, entry) => {
        setExtraReviewsByProduct((prev) => ({
            ...prev,
            [productId]: [entry, ...(prev[productId] || [])],
        }));

        if (hasAuthToken()) {
            const targetProd = products.find((p) => String(p.id) === String(productId));
            const res = await submitProductReviewApi(targetProd?.slug || productId, {
                rating: Number(entry?.rating) || 5,
                comment: entry?.comment || entry?.text || '',
                petContext: entry?.pet || entry?.petContext || entry?.petType || '',
            });
            if (res.ok) {
                fetchProducts().then((prodRes) => setProducts(prodRes.data));
            }
        }
    };

    const handleBuyNow = (prod) => {
        if (!prod) return;
        const slug = prod.slug || prod.id;
        setDirectCheckoutProduct({ product: prod, qty: 1 });
        setCheckoutBackPath(`/produk/${slug}`);
        if (!currentUser || !hasAuthToken()) {
            setPostLoginPath('/checkout');
            setAuthGuardNotice(
                'Silakan login terlebih dahulu untuk membeli produk dan melanjutkan checkout.'
            );
            navigateToPath('/login');
            return;
        }
        navigateToPath('/checkout');
    };

    const handleCartCheckout = () => {
        setCartOpen(false);
        setDirectCheckoutProduct(null);
        setCheckoutBackPath('/katalog');
        if (!currentUser || !hasAuthToken()) {
            setPostLoginPath('/checkout');
            setAuthGuardNotice(
                'Silakan login terlebih dahulu untuk melanjutkan ke halaman checkout.'
            );
            navigateToPath('/login');
            return;
        }
        navigateToPath('/checkout');
    };

    const handleExpertAction = (expert, mode = 'chat', attachedScanLabel = '') => {
        if (mode === 'chat') {
            openExpertChatPage(expert, attachedScanLabel);
            return;
        }
        if (!currentUser || !hasAuthToken()) {
            const returnPath =
                typeof window !== 'undefined'
                    ? `${window.location.pathname}${window.location.search || ''}`
                    : '/pakar';
            setPostLoginPath(returnPath);
            setAuthGuardNotice('Silakan masuk terlebih dahulu untuk mengajukan layanan Hire Ahli Pakar.');
            navigateToPath('/login');
            return;
        }
        setExpertState({ open: true, expert, mode: 'hire', attachedScanLabel });
    };

    useEffect(() => {
        const handlePopState = () => {
            const nextPage = resolvePageFromPath(window.location.pathname);
            setActivePage(nextPage);
            setSelectedProductSlug(resolveProductSlugFromPath(window.location.pathname));
            setSelectedArticleSlug(resolveArticleSlugFromPath(window.location.pathname));
            setSelectedExpertId(resolveExpertIdFromPath(window.location.pathname));
            if (nextPage === 'expert-chat') {
                setChatLaunch(resolveChatLaunchFromLocation());
            }
        };
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    useEffect(() => {
        const el = headerRef.current;
        if (!el) return;

        const updateHeight = () => {
            setHeaderHeight(Math.ceil(el.getBoundingClientRect().height));
        };
        updateHeight();

        if (typeof ResizeObserver !== 'undefined') {
            const observer = new ResizeObserver(updateHeight);
            observer.observe(el);
            return () => observer.disconnect();
        }
    }, [activePage]);

    const applyAdminDashboardData = (adminData) => {
        if (!adminData) return;
        setAdminQueues({
            stores: adminData.stores,
            medicines: adminData.medicines,
            experts: adminData.experts,
            disputes: adminData.disputes,
            payouts: adminData.payouts,
            escrowOrders: adminData.escrowOrders || [],
            escrowSummary: adminData.escrowSummary || null,
        });
        setAdminMasters({
            categories: adminData.categories || [],
            petTypes: adminData.petTypes || [],
        });
        if (Array.isArray(adminData.products) && adminData.products.length > 0) {
            setProducts(adminData.products);
        }
    };

    const applyWorkspaceData = async (workspace, fallbackRole = '') => {
        if (!workspace) return;
        if (Array.isArray(workspace.orders)) setUserOrders(workspace.orders);
        if (Array.isArray(workspace.addresses)) {
            setUserAddresses(workspace.addresses);
            if (workspace.user?.id) saveCachedAddresses(workspace.user.id, workspace.addresses);
        }
        if (Array.isArray(workspace.aiHistory)) setAiHistory(workspace.aiHistory);
        if (workspace.aiQuota) setAiQuota(workspace.aiQuota);
        if (Array.isArray(workspace.wishlistIds)) setWishlistIds(workspace.wishlistIds);
        if (Array.isArray(workspace.cart)) setCartItems(workspace.cart);
        if (Array.isArray(workspace.notifications)) {
            setNotifications(workspace.notifications);
            setUnreadNotificationsCount(workspace.unreadNotificationsCount || 0);
        }

        const effectiveRole = workspace.user?.role || fallbackRole;
        if (workspace.seller) {
            setSellerDashboardData(workspace.seller);
        }
        if (workspace.expert) {
            setExpertDashboardData(workspace.expert);
        }
        if (workspace.admin) {
            applyAdminDashboardData(workspace.admin);
        } else if (effectiveRole === 'admin') {
            const adminRes = await fetchAdminDashboardApi();
            if (adminRes.ok && adminRes.data) {
                applyAdminDashboardData(adminRes.data);
            }
        }
    };

    const hydrateUserWorkspace = async (user) => {
        if (!user || !hasAuthToken()) return null;

        const wsRes = await fetchWorkspaceApi({ includeAdmin: user.role === 'admin' });
        if (!wsRes.ok || !wsRes.data) {
            return wsRes;
        }
        if (wsRes.data.user) {
            setCurrentUser(wsRes.data.user);
        }
        await applyWorkspaceData(wsRes.data, user.role);
        return wsRes;
    };

    useEffect(() => {
        let active = true;
        fetchCatalogBootstrapApi().then((bootRes) => {
            if (!active) return;
            setProducts(bootRes.products);
            setExperts(bootRes.experts);
            setArticles(bootRes.articles);
            if (bootRes.filters) {
                setCatalogFilters(bootRes.filters);
            }
            setApiSource(bootRes.source);
        });

        const stored = getStoredAuthSession();
        if (stored.user && stored.token) {
            fetchWorkspaceApi({ includeAdmin: stored.user.role === 'admin' }).then((wsRes) => {
                if (!active) return;
                if (!wsRes.ok && wsRes.status === 401) {
                    clearAuthSession();
                    setCurrentUser(null);
                    setNotifications([]);
                    setUnreadNotificationsCount(0);
                    return;
                }
                if (wsRes.ok && wsRes.data) {
                    setCurrentUser(wsRes.data.user);
                    applyWorkspaceData(wsRes.data, stored.user.role);
                }
            });
        }

        return () => {
            active = false;
        };
    }, []);

    const triggerCatalogRefresh = (fn) => {
        setIsCatalogLoading(true);
        fn();
        window.setTimeout(() => setIsCatalogLoading(false), 180);
    };

    const toggleListItem = (list, value) =>
        list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

    const publicProducts = useMemo(() => products.filter((p) => !p.isSuspended), [products]);

    const sliderMaxPrice = useMemo(() => {
        const highest = publicProducts.reduce((max, p) => Math.max(max, Number(p.price) || 0), 0);
        return Math.max(500000, Math.ceil(highest / 50000) * 50000);
    }, [publicProducts]);

    const effectiveMaxPrice = maxPrice ?? sliderMaxPrice;

    const filteredProducts = useMemo(() => {
        return publicProducts.filter((product) => {
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchText =
                    product.name.toLowerCase().includes(q) ||
                    product.description.toLowerCase().includes(q) ||
                    product.category.toLowerCase().includes(q) ||
                    product.petType.toLowerCase().includes(q);
                if (!matchText) return false;
            }

            if (selectedCategories.length > 0 && !selectedCategories.includes(product.category)) {
                return false;
            }

            if (selectedPets.length > 0 && !selectedPets.includes(product.petType)) {
                return false;
            }

            if (quickPetFilter) {
                if (quickPetFilter === 'Lainnya') {
                    if (['Kucing', 'Anjing', 'Burung'].includes(product.petType)) return false;
                } else if (product.petType !== quickPetFilter) {
                    return false;
                }
            }

            if (selectedSellerTypes.length > 0 && !selectedSellerTypes.includes(product.sellerType)) {
                return false;
            }

            if (onlyNewFilter && !product.isNew) return false;
            if (product.price > effectiveMaxPrice) return false;

            return true;
        });
    }, [
        publicProducts,
        searchQuery,
        selectedCategories,
        selectedPets,
        quickPetFilter,
        selectedSellerTypes,
        onlyNewFilter,
        effectiveMaxPrice,
    ]);

    const handleResetAllFilters = () => {
        triggerCatalogRefresh(() => {
            setSearchQuery('');
            setSelectedCategories([]);
            setSelectedPets([]);
            setSelectedSellerTypes([]);
            setOnlyNewFilter(false);
            setQuickPetFilter('');
            setMaxPrice(null);
        });
    };

    const handleToggleWishlist = (productId) => {
        setWishlistIds((prev) => toggleListItem(prev, productId));
        if (hasAuthToken() && typeof productId === 'number') {
            toggleWishlistApi(productId);
        }
    };

    const handleAddToCart = (product, event) => {
        if (!currentUser || !hasAuthToken()) {
            const currentPath =
                typeof window !== 'undefined' ? window.location.pathname || '/katalog' : '/katalog';
            setPostLoginPath(currentPath === '/login' || currentPath === '/register' ? '/katalog' : currentPath);
            setAuthGuardNotice(
                'Silakan login terlebih dahulu untuk memasukkan produk ke keranjang belanja.'
            );
            navigateToPath('/login');
            return;
        }

        setCartItems((prev) => {
            const existing = prev.find((item) => item.product.id === product.id);
            if (existing) {
                return prev.map((item) =>
                    item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item
                );
            }
            return [...prev, { product, qty: 1 }];
        });

        if (hasAuthToken() && typeof product?.id === 'number') {
            addToCartApi(product.id, 1).then((res) => {
                if (res.ok && res.data?.id) {
                    setCartItems((prev) =>
                        prev.map((item) =>
                            item.product.id === product.id
                                ? { ...item, cartItemId: res.data.id }
                                : item
                        )
                    );
                }
            });
        }

        // Show notification banner
        if (authToastTimerRef.current) window.clearTimeout(authToastTimerRef.current);
        setAuthToast(null);
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        setCartToast({ id: Date.now(), product });
        toastTimerRef.current = window.setTimeout(() => {
            setCartToast(null);
        }, 3200);

        // Trigger fly-to-cart visual animation when motion is allowed and cart icon exists
        const reduceMotion =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const cartBtn = typeof document !== 'undefined' ? document.getElementById('animora-header-cart-btn') : null;

        if (!reduceMotion && cartBtn && typeof window !== 'undefined') {
            const triggerEl = event?.currentTarget;
            const visualBox = triggerEl?.closest?.('article, section')?.querySelector?.('.aspect-square');
            const srcRect = (visualBox || triggerEl)?.getBoundingClientRect?.() || {
                left: window.innerWidth / 2 - 40,
                top: window.innerHeight / 2 - 40,
                width: 80,
                height: 80,
            };
            const targetRect = cartBtn.getBoundingClientRect();

            const startSize = Math.min(Math.max(srcRect.width * 0.65, 56), 92);
            const startX = srcRect.left + srcRect.width / 2 - startSize / 2;
            const startY = srcRect.top + srcRect.height / 2 - startSize / 2;
            const endX = targetRect.left + targetRect.width / 2 - startSize / 2;
            const endY = targetRect.top + targetRect.height / 2 - startSize / 2;

            const animId = Date.now();
            setFlyEffect({
                id: animId,
                visual: product.visual,
                size: startSize,
                startX,
                startY,
                deltaX: endX - startX,
                deltaY: endY - startY,
                launched: false,
            });

            window.requestAnimationFrame(() => {
                window.requestAnimationFrame(() => {
                    setFlyEffect((curr) => (curr && curr.id === animId ? { ...curr, launched: true } : curr));
                });
            });

            window.setTimeout(() => {
                setFlyEffect((curr) => (curr && curr.id === animId ? null : curr));
                setCartBump(true);
                window.setTimeout(() => setCartBump(false), 260);
            }, 520);
        } else {
            setCartBump(true);
            window.setTimeout(() => setCartBump(false), 260);
        }
    };

    const handleUpdateCartQty = (productId, nextQty) => {
        const targetItem = cartItems.find((item) => item.product.id === productId);
        if (nextQty <= 0) {
            setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
            if (hasAuthToken() && targetItem?.cartItemId) {
                removeCartItemApi(targetItem.cartItemId);
            }
            return;
        }
        setCartItems((prev) =>
            prev.map((item) => (item.product.id === productId ? { ...item, qty: nextQty } : item))
        );
        if (hasAuthToken() && targetItem?.cartItemId) {
            updateCartItemApi(targetItem.cartItemId, nextQty);
        }
    };

    const handleRemoveCartItem = (productId) => {
        const targetItem = cartItems.find((item) => item.product.id === productId);
        setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
        if (hasAuthToken() && targetItem?.cartItemId) {
            removeCartItemApi(targetItem.cartItemId);
        }
    };

    const handleClearCart = () => {
        const current = [...cartItems];
        setCartItems([]);
        if (hasAuthToken()) {
            current.forEach((item) => {
                if (item.cartItemId) removeCartItemApi(item.cartItemId);
            });
        }
    };

    const handleSelectCategoryAndGo = (category) => {
        setSelectedCategories([category]);
        navigateToPath('/katalog');
    };

    const redirectByRole = (role) => {
        if (role === 'seller' || role === 'medicine_seller') {
            navigateToPath('/seller/dashboard');
            return;
        }
        if (role === 'expert') {
            navigateToPath('/expert/dashboard');
            return;
        }
        if (role === 'admin') {
            navigateToPath('/admin');
            return;
        }
        navigateToPath('/');
    };

    const showAuthToast = ({ title, subtitle, actionLabel = '', actionPath = '', icon = 'user' }) => {
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        setCartToast(null);
        if (authToastTimerRef.current) window.clearTimeout(authToastTimerRef.current);
        setAuthToast({ id: Date.now(), title, subtitle, actionLabel, actionPath, icon });
        authToastTimerRef.current = window.setTimeout(() => {
            setAuthToast(null);
        }, 3600);
    };

    const refreshNotifications = async () => {
        if (!hasAuthToken()) return;
        const notifRes = await fetchNotificationsApi();
        if (notifRes.source === 'api') {
            setNotifications(notifRes.data);
            setUnreadNotificationsCount(notifRes.unreadCount || 0);
        }
    };

    const finishAuthRedirect = (role) => {
        const currentPathname = typeof window !== 'undefined' ? window.location.pathname : '/';
        if (postLoginPath && postLoginPath.startsWith('/')) {
            const targetPath = postLoginPath;
            setPostLoginPath('');
            navigateToPath(targetPath);
            return;
        }
        if (currentPathname === '/ai-scan' || currentPathname === '/checkout' || currentPathname === '/pakar/chat') {
            const search = typeof window !== 'undefined' ? window.location.search || '' : '';
            navigateToPath(`${currentPathname}${search}`);
            return;
        }
        redirectByRole(role);
    };

    const handleLoginSuccess = (user, workspaceData = null) => {
        setAuthGuardNotice('');
        setCurrentUser(user);
        showAuthToast({
            title: `Berhasil masuk sebagai ${user.roleLabel}`,
            subtitle: user.email,
        });
        if (workspaceData) {
            if (workspaceData.user) {
                setCurrentUser(workspaceData.user);
            }
            applyWorkspaceData(workspaceData, user.role);
            finishAuthRedirect(workspaceData.user?.role || user.role);
            return;
        }
        if (!user.id && hasAuthToken()) {
            hydrateUserWorkspace(user).then((wsRes) => {
                const liveUser = wsRes?.ok && wsRes.data?.user ? wsRes.data.user : user;
                finishAuthRedirect(liveUser.role);
            });
            return;
        }
        hydrateUserWorkspace(user);
        finishAuthRedirect(user.role);
    };

    const handleRegisterSuccess = (user) => {
        if (user.verificationStatus === 'pending' || !user.hasToken) {
            clearAuthSession();
            setCurrentUser(null);
            const pendingMsg =
                user.registrationMessage ||
                `Pendaftaran ${user.roleLabel} (${user.email}) berhasil dikirim dan berstatus Menunggu Verifikasi Admin. Anda baru dapat masuk setelah disetujui Admin.`;
            setAuthGuardNotice(pendingMsg);
            showAuthToast({
                title: 'Pendaftaran menunggu verifikasi',
                subtitle: `${user.roleLabel} (${user.email})`,
            });
            navigateToPath('/login');
            return;
        }

        setAuthGuardNotice('');
        setCurrentUser(user);
        showAuthToast({
            title: `Pendaftaran ${user.roleLabel} berhasil`,
            subtitle: user.email,
        });

        if (hasAuthToken()) {
            hydrateUserWorkspace(user);
        }

        finishAuthRedirect(user.role);
    };

    const handleLogout = async () => {
        const prevEmail = currentUser?.email || '';
        await logoutAccountApi();
        setCurrentUser(null);
        setAiQuota(null);
        setPostLoginPath('');
        setNotifications([]);
        setUnreadNotificationsCount(0);
        setUserOrders([]);
        setUserAddresses([]);
        setAiHistory([]);
        setWishlistIds([]);
        setCartItems([]);
        setSellerDashboardData(null);
        setExpertDashboardData(null);
        setDirectCheckoutProduct(null);
        if (
            [
                'orders',
                'profile',
                'checkout',
                'ai-scan',
                'expert-chat',
                'seller-dashboard',
                'expert-dashboard',
                'admin-dashboard',
            ].includes(activePage)
        ) {
            navigateToPath('/');
        }
        showAuthToast({
            title: 'Berhasil keluar dari akun',
            subtitle: prevEmail ? `${prevEmail} telah logout.` : 'Sesi akun Anda telah ditutup.',
        });
    };

    useEffect(() => {
        const oauthResult = consumeGoogleOAuthFromUrl({ keepOnboardingParams: true });
        if (!oauthResult.handled) return;

        if (oauthResult.ok && oauthResult.user) {
            setCurrentUser(oauthResult.user);
            showAuthToast({
                title: `Berhasil masuk sebagai ${oauthResult.user.roleLabel}`,
                subtitle: `${oauthResult.user.email} (Google)`,
            });
            hydrateUserWorkspace(oauthResult.user).then((wsRes) => {
                const liveUser = wsRes?.ok && wsRes.data?.user ? wsRes.data.user : oauthResult.user;
                if (!oauthResult.needsOnboarding) {
                    redirectByRole(liveUser.role);
                }
            });
            return;
        }

        if (oauthResult.error) {
            setAuthGuardNotice(oauthResult.error);
            showAuthToast({
                title: 'Login Google gagal',
                subtitle: oauthResult.error,
            });
        }
    }, []);

    const handleAddSellerProduct = (newProduct) => {
        setProducts((prev) => [newProduct, ...prev]);
    };

    const handleSubmitMedicineForReview = (medEntry) => {
        setAdminQueues((prev) => ({
            ...prev,
            medicines: [medEntry, ...prev.medicines],
        }));
    };

    const handleDecideStore = async (storeId, status, note) => {
        if (hasAuthToken() && typeof storeId === 'number') {
            await decideAdminVerificationApi('store', storeId, status, note);
        }
        setAdminQueues((prev) => {
            const target = prev.stores.find((s) => s.id === storeId);
            if (target && currentUser && currentUser.email === target.email) {
                setCurrentUser((u) => (u ? { ...u, verificationStatus: status } : u));
            }
            return {
                ...prev,
                stores: prev.stores.map((s) => (s.id === storeId ? { ...s, status, note } : s)),
            };
        });
    };

    const handleDecideMedicine = async (medId, status, note) => {
        if (hasAuthToken() && typeof medId === 'number') {
            const res = await decideAdminVerificationApi('medicine', medId, status, note);
            if (res.ok) {
                setAdminQueues((prev) => ({
                    ...prev,
                    medicines: prev.medicines.map((m) => (m.id === medId ? { ...m, status, note } : m)),
                }));
                if (status === 'approved') {
                    const [prodRes, adminRes] = await Promise.all([
                        fetchProducts(),
                        fetchAdminDashboardApi(),
                    ]);
                    setProducts(adminRes.data?.products || prodRes.data);
                }
                return;
            }
        }

        setAdminQueues((prev) => {
            const target = prev.medicines.find((m) => m.id === medId);
            if (target && status === 'approved') {
                const publishedProduct = {
                    id: `prod-med-${Date.now()}`,
                    slug: `obat-${target.productName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
                    name: target.productName,
                    description:
                        target.description ||
                        `Obat berlabel dokter hewan (${target.doctorLabelNumber}) dari ${target.storeName}.`,
                    price: target.price,
                    category: 'Obat Dokter',
                    petType: target.petType,
                    sellerName: target.storeName,
                    sellerType: 'Penjual Obat Terverifikasi',
                    visual: 'medicine-dropper',
                    isNew: true,
                    isMedicine: true,
                    stock: target.stock || 15,
                    doctorLabel: {
                        labelNumber: target.doctorLabelNumber,
                        verifiedBy: `${target.verifiedDoctorName} (Terverifikasi Admin)`,
                        activeIngredients: target.activeIngredients,
                        dosage: target.dosage,
                        warning: target.warning,
                    },
                };
                setProducts((curr) => [publishedProduct, ...curr]);
            }
            return {
                ...prev,
                medicines: prev.medicines.map((m) => (m.id === medId ? { ...m, status, note } : m)),
            };
        });
    };

    const handleDecideExpert = async (expId, status, note) => {
        if (hasAuthToken() && typeof expId === 'number') {
            const res = await decideAdminVerificationApi('expert', expId, status, note);
            if (res.ok) {
                setAdminQueues((prev) => ({
                    ...prev,
                    experts: prev.experts.map((e) => (e.id === expId ? { ...e, status, note } : e)),
                }));
                if (status === 'verified') {
                    fetchExperts().then((expRes) => setExperts(expRes.data));
                }
                return;
            }
        }

        setAdminQueues((prev) => {
            const target = prev.experts.find((e) => e.id === expId);
            if (target && status === 'verified') {
                setExperts((curr) => {
                    if (curr.some((x) => x.name === target.name)) return curr;
                    return [
                        {
                            id: `exp-${Date.now()}`,
                            name: target.name,
                            specialty: target.specialty,
                            specialtyCategory: target.specialtyCategory || 'Kesehatan Umum & Kulit',
                            petFocus: target.petFocus || 'Kucing & Anjing',
                            petTypes: ['Kucing', 'Anjing'],
                            license: target.licenseNumber,
                            experienceYears: 3,
                            rating: 5.0,
                            reviewCount: 0,
                            bio: `${target.specialty} yang telah diverifikasi Admin Animora.`,
                            certifications: [`STRV Terverifikasi (${target.licenseNumber})`],
                            chatRate: target.chatRate || 45000,
                            hireRate: target.hireRate || 180000,
                            schedule: 'Senin - Sabtu, 09.00 - 18.00 WIB',
                            available: true,
                            statusLabel: 'Tersedia',
                            visual: 'expert-nadia',
                            reviews: [],
                        },
                        ...curr,
                    ];
                });
                if (currentUser && currentUser.email === target.email) {
                    setCurrentUser((u) => (u ? { ...u, verificationStatus: 'verified' } : u));
                }
            }
            return {
                ...prev,
                experts: prev.experts.map((e) => (e.id === expId ? { ...e, status, note } : e)),
            };
        });
    };

    const handleToggleProductActive = async (productId) => {
        if (hasAuthToken() && typeof productId === 'number') {
            const res = await toggleAdminProductActiveApi(productId);
            if (res.ok && res.data) {
                setProducts((prev) =>
                    prev.map((p) =>
                        p.id === productId ? { ...p, isSuspended: Boolean(res.data.isSuspended) } : p
                    )
                );
                return;
            }
        }
        setProducts((prev) =>
            prev.map((p) => (p.id === productId ? { ...p, isSuspended: !p.isSuspended } : p))
        );
    };

    const handleResolveDispute = async (disputeId, nextStatus) => {
        if (hasAuthToken() && typeof disputeId === 'number') {
            await resolveAdminDisputeApi(disputeId, nextStatus);
            const adminRes = await fetchAdminDashboardApi();
            if (adminRes.ok && adminRes.data) {
                setAdminQueues((prev) => ({
                    ...prev,
                    disputes: adminRes.data.disputes,
                    payouts: adminRes.data.payouts,
                    escrowOrders: adminRes.data.escrowOrders || [],
                    escrowSummary: adminRes.data.escrowSummary || null,
                }));
                refreshNotifications();
                return;
            }
        }
        setAdminQueues((prev) => ({
            ...prev,
            disputes: prev.disputes.map((d) => (d.id === disputeId ? { ...d, status: nextStatus } : d)),
        }));
    };

    const handleProcessPayout = async (payoutId) => {
        if (hasAuthToken() && typeof payoutId === 'number') {
            const res = await processAdminPayoutApi(payoutId);
            if (res.ok) {
                const adminRes = await fetchAdminDashboardApi();
                if (adminRes.ok && adminRes.data) {
                    setAdminQueues((prev) => ({
                        ...prev,
                        payouts: adminRes.data.payouts,
                        escrowOrders: adminRes.data.escrowOrders || [],
                        escrowSummary: adminRes.data.escrowSummary || null,
                    }));
                    refreshNotifications();
                    return;
                }
            }
        }
        setAdminQueues((prev) => ({
            ...prev,
            payouts: prev.payouts.map((p) => (p.id === payoutId ? { ...p, status: 'processed' } : p)),
        }));
    };

    const handleCreateCategory = async (name, isMedicineCategory = false) => {
        if (hasAuthToken()) {
            const res = await createAdminCategoryApi(name, isMedicineCategory);
            if (res.ok && res.data) {
                setAdminMasters((prev) => ({
                    ...prev,
                    categories: [...prev.categories, res.data],
                }));
                setCatalogFilters((prev) => ({
                    ...prev,
                    categories: [...(prev.categories || []), res.data],
                }));
                return res;
            }
            return res;
        }
        return { ok: true, source: 'local' };
    };

    const handleCreatePetType = async (name) => {
        if (hasAuthToken()) {
            const res = await createAdminPetTypeApi(name);
            if (res.ok && res.data) {
                setAdminMasters((prev) => ({
                    ...prev,
                    petTypes: [...prev.petTypes, res.data],
                }));
                setCatalogFilters((prev) => ({
                    ...prev,
                    petTypes: [...(prev.petTypes || []), res.data],
                }));
                return res;
            }
            return res;
        }
        return { ok: true, source: 'local' };
    };

    const handleChangePreferredShipping = (methodId) => {
        setPreferredShipping(methodId);
        if (typeof window !== 'undefined') {
            window.localStorage.setItem('animora_preferred_shipping', methodId);
        }
    };

    const handleSaveAddress = async (addressId, payload) => {
        if (hasAuthToken()) {
            const res = addressId
                ? await updateAddressApi(addressId, payload)
                : await createAddressApi(payload);
            if (res.ok && res.data) {
                const listRes = await fetchMyAddressesApi();
                if (listRes.ok) {
                    setUserAddresses(listRes.data);
                    if (currentUser?.id) saveCachedAddresses(currentUser.id, listRes.data);
                } else {
                    setUserAddresses((prev) => {
                        const next = addressId
                            ? prev.map((a) => (a.id === addressId ? res.data : a))
                            : [res.data, ...prev];
                        if (currentUser?.id) saveCachedAddresses(currentUser.id, next);
                        return next;
                    });
                }
                return { ok: true, data: res.data };
            }
            return res;
        }

        const localEntry = {
            ...payload,
            id: addressId || Date.now(),
        };
        setUserAddresses((prev) => {
            const cleared = payload.is_default ? prev.map((a) => ({ ...a, is_default: false })) : prev;
            if (addressId) {
                return cleared.map((a) => (a.id === addressId ? localEntry : a));
            }
            return [localEntry, ...cleared];
        });
        return { ok: true, data: localEntry };
    };

    const handleSetDefaultAddress = async (addr) => {
        if (!addr) return;
        await handleSaveAddress(addr.id, { ...addr, is_default: true });
    };

    const handleDeleteAddress = async (addressId) => {
        if (hasAuthToken() && typeof addressId === 'number') {
            const res = await deleteAddressApi(addressId);
            if (res.ok) {
                const listRes = await fetchMyAddressesApi();
                if (listRes.ok) {
                    setUserAddresses(listRes.data);
                    if (currentUser?.id) saveCachedAddresses(currentUser.id, listRes.data);
                    return;
                }
            }
        }
        setUserAddresses((prev) => prev.filter((a) => a.id !== addressId));
    };

    const handlePayOrder = async (orderNumber) => {
        if (hasAuthToken()) {
            const res = await payOrderApi(orderNumber);
            if (res.ok && res.data) {
                setUserOrders((prev) =>
                    prev.map((ord) => (ord.orderNumber === orderNumber ? res.data : ord))
                );
                fetchNotificationsApi().then((notifRes) => {
                    if (notifRes.source === 'api') {
                        setNotifications(notifRes.data);
                        setUnreadNotificationsCount(notifRes.unreadCount || 0);
                    }
                });
                return res;
            }
        }
        setUserOrders((prev) =>
            prev.map((ord) =>
                ord.orderNumber === orderNumber
                    ? {
                        ...ord,
                        paymentStatus: 'paid',
                        storeOrders: ord.storeOrders.map((so) =>
                            so.status === 'menunggu_pembayaran' ? { ...so, status: 'diproses' } : so
                        ),
                    }
                    : ord
            )
        );
        return { ok: true, source: 'local' };
    };

    const handleCompleteStoreOrder = async (orderNumber, storeOrderId) => {
        if (hasAuthToken() && typeof storeOrderId === 'number') {
            const res = await completeStoreOrderApi(storeOrderId);
            if (res.ok) {
                const ordRes = await fetchMyOrdersApi();
                if (ordRes.source === 'api') setUserOrders(ordRes.data);
                refreshNotifications();
                return res;
            }
        }
        setUserOrders((prev) =>
            prev.map((ord) =>
                ord.orderNumber === orderNumber
                    ? {
                        ...ord,
                        storeOrders: ord.storeOrders.map((so) =>
                            so.id === storeOrderId ? { ...so, status: 'selesai' } : so
                        ),
                    }
                    : ord
            )
        );
        return { ok: true, source: 'local' };
    };

    const handleSubmitDispute = async (disputeData) => {
        if (hasAuthToken() && typeof disputeData.storeOrderId === 'number') {
            const res = await submitStoreDisputeApi(disputeData.storeOrderId, {
                reason: disputeData.reason,
                description: disputeData.description || disputeData.reason,
            });
            if (res.ok) {
                const ordRes = await fetchMyOrdersApi();
                if (ordRes.source === 'api') setUserOrders(ordRes.data);
            }
            return res;
        }
        setAdminQueues((prev) => ({
            ...prev,
            disputes: [
                {
                    id: `disp-${Date.now()}`,
                    orderNumber: disputeData.orderNumber,
                    invoiceCode: disputeData.invoiceCode,
                    buyerName: currentUser?.name || 'Pemilik Hewan',
                    storeName: disputeData.storeName,
                    reason: disputeData.reason,
                    amount: disputeData.amount,
                    status: 'open',
                    submittedAt: 'Baru saja',
                },
                ...prev.disputes,
            ],
        }));
        return { ok: true, source: 'local' };
    };

    const handleAddArticle = async (newArticle) => {
        if (hasAuthToken()) {
            const res = await createEducationArticleApi(newArticle);
            if (res.ok && res.data) {
                setArticles((prev) => [res.data, ...prev]);
                return { ok: true, data: res.data, source: 'api' };
            }
            if (res.source === 'api') {
                return res;
            }
        }
        setArticles((prev) => [newArticle, ...prev]);
        return { ok: true, data: newArticle, source: 'local' };
    };

    const handleMarkNotificationsRead = async (notificationId = 'all') => {
        await markNotificationReadApi(notificationId);
        if (notificationId === 'all') {
            setNotifications((prev) =>
                prev.map((n) => ({ ...n, isRead: true, readAt: n.readAt || new Date().toISOString() }))
            );
            setUnreadNotificationsCount(0);
        } else {
            setNotifications((prev) => {
                const updated = prev.map((n) =>
                    String(n.id) === String(notificationId)
                        ? { ...n, isRead: true, readAt: n.readAt || new Date().toISOString() }
                        : n
                );
                setUnreadNotificationsCount(updated.filter((n) => !n.isRead && !n.readAt).length);
                return updated;
            });
        }
    };

    const handleAddComment = (articleId, comment) => {
        setArticles((prev) =>
            prev.map((art) =>
                art.id === articleId ? { ...art, comments: [...art.comments, comment] } : art
            )
        );
    };

    const handleDeleteAiHistory = async (diagnosisId) => {
        setAiHistory((prev) => prev.filter((item) => String(item.id) !== String(diagnosisId)));
        if (hasAuthToken() && typeof diagnosisId === 'number') {
            await deleteAiDiagnosisApi(diagnosisId);
        }
    };

    const handleClearAiHistory = async () => {
        setAiHistory([]);
        if (hasAuthToken()) {
            await clearAiDiagnosesApi();
        }
    };

    const cartCount = cartItems.reduce((sum, item) => sum + item.qty, 0);
    const cartIds = cartItems.map((item) => item.product.id);

    const hasValidToken = hasAuthToken();
    const canAccessSellerDashboard = Boolean(
        hasValidToken &&
        currentUser &&
        (currentUser.role === 'seller' ||
            (currentUser.role === 'medicine_seller' &&
                currentUser.verificationStatus === 'verified'))
    );
    const canAccessExpertDashboard = Boolean(
        hasValidToken &&
        currentUser &&
        currentUser.role === 'expert' &&
        currentUser.verificationStatus === 'verified'
    );
    const canAccessAdminDashboard = Boolean(
        hasValidToken && currentUser && currentUser.role === 'admin'
    );

    const renderAccessDenied = (requiredLabel) => (
        <main className="flex min-h-[100dvh] w-full items-center justify-center bg-[#FAFAFA] px-4 py-10">
            <div className="w-full max-w-md rounded-[24px] border border-[#E5E5E5] bg-white p-7 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#737373]">
                    Akses Dibatasi (403)
                </p>
                <h1 className="mt-2 text-[20px] font-bold text-[#111111]">
                    Portal Khusus {requiredLabel}
                </h1>
                <p className="mt-2 text-[13px] leading-relaxed text-[#595959]">
                    Anda saat ini masuk sebagai {currentUser?.roleLabel || 'Tamu'}. Halaman ini hanya
                    dapat dibuka oleh akun {requiredLabel} yang telah terverifikasi.
                </p>
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                    <button
                        type="button"
                        onClick={() => navigateToPath('/')}
                        className="min-h-[42px] rounded-full border border-[#E5E5E5] px-5 text-[13px] font-medium text-[#111111] hover:border-[#111111]"
                    >
                        Kembali ke Beranda
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            handleLogout();
                            navigateToPath(requiredLabel === 'Administrator' ? '/admin/login' : '/login');
                        }}
                        className="min-h-[42px] rounded-full bg-[#111111] px-5 text-[13px] font-semibold text-white hover:bg-[#2B2B2B]"
                    >
                        Ganti Akun
                    </button>
                </div>
            </div>
        </main>
    );

    const isStandalonePage =
        activePage === 'ai-scan' ||
        activePage === 'expert-chat' ||
        activePage === 'checkout' ||
        activePage === 'login' ||
        activePage === 'admin-login' ||
        activePage === 'register' ||
        activePage === 'seller-dashboard' ||
        activePage === 'expert-dashboard' ||
        activePage === 'admin-dashboard';

    return (
        <div className="flex min-h-[100dvh] flex-col bg-white text-[#111111]">
            {!isStandalonePage && (
                <Header
                    headerRef={headerRef}
                    activePage={activePage}
                    currentUser={currentUser}
                    onNavigate={navigateToPage}
                    onOpenMenu={() => setMenuOpen(true)}
                    onOpenAiScan={() => openMoraAiPage(null)}
                    onOpenCart={() => setCartOpen(true)}
                    onOpenLogin={() => navigateToPath('/login')}
                    onLogout={handleLogout}
                    onOpenNotifications={() => {
                        setNotificationsOpen(true);
                        refreshNotifications();
                    }}
                    unreadNotificationsCount={unreadNotificationsCount}
                    cartCount={cartCount}
                    cartBump={cartBump}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                />
            )}

            <Suspense
                fallback={
                    <div className="flex min-h-[60dvh] w-full items-center justify-center bg-white px-4 text-[13px] font-medium text-[#595959]">
                        Memuat halaman Animora...
                    </div>
                }
            >
                {activePage === 'seller-dashboard' ? (
                canAccessSellerDashboard ? (
                    <SellerDashboardPage
                        allProducts={products}
                        pendingMedicines={adminQueues.medicines}
                        catalogFilters={catalogFilters}
                        notifications={notifications}
                        initialDashboard={sellerDashboardData}
                        currentUser={currentUser}
                        onAddSellerProduct={handleAddSellerProduct}
                        onSubmitMedicineForReview={handleSubmitMedicineForReview}
                        onRefreshCatalog={() => fetchProducts().then((r) => setProducts(r.data))}
                        onNavigatePath={navigateToPath}
                        onLogout={handleLogout}
                    />
                ) : currentUser && hasValidToken ? (
                    renderAccessDenied('Penjual / Penjual Obat Terverifikasi')
                ) : (
                    <LoginPage
                        isAdminRoute={false}
                        routeNotice={
                            authGuardNotice ||
                            'Silakan masuk sebagai Penjual atau Penjual Obat Terverifikasi untuk membuka dashboard.'
                        }
                        onNavigatePath={navigateToPath}
                        onLoginSuccess={handleLoginSuccess}
                    />
                )
            ) : activePage === 'expert-dashboard' ? (
                canAccessExpertDashboard ? (
                    <ExpertDashboardPage
                        currentUser={currentUser}
                        allProducts={publicProducts}
                        initialDashboard={expertDashboardData}
                        onUserUpdated={(updatedUser) => setCurrentUser(updatedUser)}
                        onDashboardLoaded={setExpertDashboardData}
                        onNavigatePath={navigateToPath}
                        onLogout={handleLogout}
                    />
                ) : currentUser && hasValidToken ? (
                    renderAccessDenied('Ahli Pakar Terverifikasi')
                ) : (
                    <LoginPage
                        isAdminRoute={false}
                        routeNotice={
                            authGuardNotice ||
                            'Silakan masuk sebagai Ahli Pakar Terverifikasi untuk membuka dashboard pakar.'
                        }
                        onNavigatePath={navigateToPath}
                        onLoginSuccess={handleLoginSuccess}
                    />
                )
            ) : activePage === 'admin-dashboard' ? (
                canAccessAdminDashboard ? (
                    <AdminDashboardPage
                        currentUser={currentUser}
                        allProducts={products}
                        adminQueues={adminQueues}
                        adminMasters={adminMasters}
                        onDecideStore={handleDecideStore}
                        onDecideMedicine={handleDecideMedicine}
                        onDecideExpert={handleDecideExpert}
                        onToggleProductActive={handleToggleProductActive}
                        onResolveDispute={handleResolveDispute}
                        onProcessPayout={handleProcessPayout}
                        onCreateCategory={handleCreateCategory}
                        onCreatePetType={handleCreatePetType}
                        onNavigatePath={navigateToPath}
                        onLogout={handleLogout}
                    />
                ) : currentUser && hasValidToken ? (
                    renderAccessDenied('Administrator')
                ) : (
                    <LoginPage
                        isAdminRoute
                        routeNotice=""
                        onNavigatePath={navigateToPath}
                        onLoginSuccess={handleLoginSuccess}
                    />
                )
            ) : activePage === 'ai-scan' ? (
                currentUser && hasValidToken ? (
                    <MoraAiPage
                        products={publicProducts}
                        experts={experts}
                        currentUser={currentUser}
                        aiHistory={aiHistory}
                        aiQuota={aiQuota}
                        initialPreset={aiInitialPreset}
                        onBackHome={() => navigateToPath('/')}
                        onNavigatePath={navigateToPath}
                        onSelectCategoryAndGo={handleSelectCategoryAndGo}
                        onOpenProduct={openProductDetailPage}
                        onAddToCart={handleAddToCart}
                        onConsultExpert={(expert, mode, attachedScanLabel) =>
                            handleExpertAction(expert, mode, attachedScanLabel)
                        }
                        onScanRecorded={(entry) => {
                            if (entry?.id) {
                                setAiHistory((prev) => [entry, ...prev]);
                            }
                        }}
                        onQuotaUpdate={(nextQuota) => setAiQuota(nextQuota)}
                        onDeleteHistory={handleDeleteAiHistory}
                        onClearHistory={handleClearAiHistory}
                    />
                ) : (
                    <LoginPage
                        isAdminRoute={false}
                        routeNotice=""
                        onNavigatePath={(targetPath) => {
                            if (targetPath === '/login' || targetPath === '/register') {
                                setPostLoginPath('/ai-scan');
                            }
                            navigateToPath(targetPath);
                        }}
                        onLoginSuccess={handleLoginSuccess}
                    />
                )
            ) : activePage === 'expert-chat' ? (
                currentUser && hasValidToken ? (
                    <ExpertChatPage
                        experts={experts}
                        currentUser={currentUser}
                        initialExpertId={chatLaunch.expertId}
                        initialConsultationId={chatLaunch.consultationId}
                        initialScanLabel={chatLaunch.attachedScanLabel}
                        onBackToExperts={() => navigateToPath('/pakar')}
                        onNavigatePath={navigateToPath}
                        onHireExpert={(expert) => handleExpertAction(expert, 'hire', chatLaunch.attachedScanLabel)}
                    />
                ) : (
                    <LoginPage
                        isAdminRoute={false}
                        routeNotice={
                            authGuardNotice ||
                            'Silakan masuk terlebih dahulu untuk membuka dan menyimpan percakapan chat dengan Ahli Pakar.'
                        }
                        onNavigatePath={(targetPath) => {
                            if (targetPath === '/login' || targetPath === '/register') {
                                const fullCurrent =
                                    typeof window !== 'undefined'
                                        ? `${window.location.pathname}${window.location.search || ''}`
                                        : '/pakar/chat';
                                setPostLoginPath(fullCurrent);
                            }
                            navigateToPath(targetPath);
                        }}
                        onLoginSuccess={handleLoginSuccess}
                    />
                )
            ) : activePage === 'checkout' ? (
                currentUser && hasValidToken ? (
                    <CheckoutPage
                        items={directCheckoutProduct ? [directCheckoutProduct] : cartItems}
                        currentUser={currentUser}
                        savedAddresses={userAddresses}
                        preferredShipping={preferredShipping}
                        isDirectBuy={Boolean(directCheckoutProduct)}
                        onBack={() => navigateToPath(checkoutBackPath)}
                        onSaveAddress={handleSaveAddress}
                        onAddressesLoaded={(addrs) => {
                            setUserAddresses(addrs);
                            if (currentUser?.id) saveCachedAddresses(currentUser.id, addrs);
                        }}
                        onCompleteOrder={(wasDirect, createdOrder) => {
                            if (createdOrder) {
                                setUserOrders((prev) => {
                                    const exists = prev.some((o) => o.orderNumber === createdOrder.orderNumber);
                                    if (exists) {
                                        return prev.map((o) =>
                                            o.orderNumber === createdOrder.orderNumber ? createdOrder : o
                                        );
                                    }
                                    return [createdOrder, ...prev];
                                });
                            }
                            if (wasDirect) setDirectCheckoutProduct(null);
                            else setCartItems([]);
                            if (hasAuthToken()) {
                                refreshNotifications();
                            }
                        }}
                        onNavigatePath={navigateToPath}
                    />
                ) : (
                    <LoginPage
                        isAdminRoute={false}
                        routeNotice={
                            authGuardNotice ||
                            'Silakan login terlebih dahulu untuk mengakses halaman checkout.'
                        }
                        onNavigatePath={(targetPath) => {
                            if (targetPath === '/login' || targetPath === '/register') {
                                setPostLoginPath('/checkout');
                            }
                            navigateToPath(targetPath);
                        }}
                        onLoginSuccess={handleLoginSuccess}
                    />
                )
            ) : activePage === 'login' || activePage === 'admin-login' ? (
                <LoginPage
                    isAdminRoute={activePage === 'admin-login'}
                    routeNotice={activePage === 'admin-login' ? '' : authGuardNotice}
                    onNavigatePath={navigateToPath}
                    onLoginSuccess={handleLoginSuccess}
                />
            ) : activePage === 'register' ? (
                <RegisterPage
                    onNavigatePath={navigateToPath}
                    onRegisterSuccess={handleRegisterSuccess}
                />
            ) : (
                <>
                    <div className="flex-1" style={{ paddingTop: `${headerHeight + 20}px` }}>
                        {activePage === 'home' ? (
                            <HomePage
                                products={publicProducts}
                                experts={experts}
                                onNavigateCatalog={() => navigateToPath('/katalog')}
                                onNavigateExperts={() => navigateToPath('/pakar')}
                                onSelectCategoryAndGo={handleSelectCategoryAndGo}
                                onOpenAiScan={(preset) => openMoraAiPage(preset)}
                                onOpenProduct={openProductDetailPage}
                                onAddToCart={handleAddToCart}
                                onOpenExpert={(expert, mode) => handleExpertAction(expert, mode)}
                                wishlistIds={wishlistIds}
                                onToggleWishlist={handleToggleWishlist}
                            />
                        ) : activePage === 'orders' || activePage === 'profile' ? (
                            currentUser && hasValidToken ? (
                                <UserOrdersPage
                                    currentUser={currentUser}
                                    orders={userOrders}
                                    aiHistory={aiHistory}
                                    allProducts={publicProducts}
                                    wishlistIds={wishlistIds}
                                    savedAddresses={userAddresses}
                                    preferredShipping={preferredShipping}
                                    initialTab={
                                        activePage === 'profile'
                                            ? 'profile'
                                            : typeof window !== 'undefined' &&
                                                new URLSearchParams(window.location.search).get('tab') === 'consultations'
                                              ? 'consultations'
                                              : 'orders'
                                    }
                                    onUserUpdated={(updatedUser) => setCurrentUser(updatedUser)}
                                    onOpenExpertChat={(expert, consultationId) =>
                                        openExpertChatPage(expert, '', consultationId)
                                    }
                                    onSaveAddress={handleSaveAddress}
                                    onDeleteAddress={handleDeleteAddress}
                                    onSetDefaultAddress={handleSetDefaultAddress}
                                    onChangePreferredShipping={handleChangePreferredShipping}
                                    onPayOrder={handlePayOrder}
                                    onCompleteStoreOrder={handleCompleteStoreOrder}
                                    onSubmitDispute={handleSubmitDispute}
                                    onToggleWishlist={handleToggleWishlist}
                                    onAddToCart={handleAddToCart}
                                    onOpenProduct={openProductDetailPage}
                                    onOpenAiScan={(preset) => openMoraAiPage(preset)}
                                    onConsultScanWithExpert={(scanLabel) =>
                                        openExpertChatPage(experts[0], scanLabel)
                                    }
                                    onOrderUpdated={(updatedOrder) => {
                                        setUserOrders((prev) =>
                                            prev.map((o) =>
                                                o.orderNumber === updatedOrder.orderNumber ? updatedOrder : o
                                            )
                                        );
                                        refreshNotifications();
                                    }}
                                    onNotifyToast={showAuthToast}
                                    onNavigatePath={navigateToPath}
                                />
                            ) : (
                                <LoginPage
                                    isAdminRoute={false}
                                    routeNotice={
                                        authGuardNotice ||
                                        'Silakan login terlebih dahulu untuk mengakses riwayat pesanan dan profil.'
                                    }
                                    onNavigatePath={(targetPath) => {
                                        if (targetPath === '/login' || targetPath === '/register') {
                                            setPostLoginPath(activePage === 'profile' ? '/profile' : '/orders');
                                        }
                                        navigateToPath(targetPath);
                                    }}
                                    onLoginSuccess={handleLoginSuccess}
                                />
                            )
                        ) : activePage === 'experts' ? (
                            <ExpertsPage
                                experts={experts}
                                onOpenExpertDetail={openExpertDetailPage}
                                onOpenExpertAction={(expert, mode) => handleExpertAction(expert, mode)}
                                onOpenMoraAi={() => openMoraAiPage(null)}
                            />
                        ) : activePage === 'expert-detail' ? (
                            <ExpertDetailPage
                                expert={experts.find((e) => String(e.id) === String(selectedExpertId)) || null}
                                allExperts={experts}
                                currentUser={currentUser}
                                extraReviewsByExpert={extraReviewsByExpert}
                                onAddReview={handleAddExpertReview}
                                onOpenExpertDetail={openExpertDetailPage}
                                onOpenExpertAction={(expert, mode) => handleExpertAction(expert, mode)}
                                onBackToExperts={() => navigateToPath('/pakar')}
                            />
                        ) : activePage === 'product-detail' ? (
                            <ProductDetailPage
                                product={
                                    publicProducts.find(
                                        (p) =>
                                            String(p.slug) === String(selectedProductSlug) ||
                                            String(p.id) === String(selectedProductSlug)
                                    ) || null
                                }
                                allProducts={publicProducts}
                                currentUser={currentUser}
                                wishlistIds={wishlistIds}
                                cartIds={cartIds}
                                extraReviewsByProduct={extraReviewsByProduct}
                                onAddProductReview={handleAddProductReview}
                                onToggleWishlist={handleToggleWishlist}
                                onAddToCart={handleAddToCart}
                                onBuyNow={handleBuyNow}
                                onOpenCart={() => setCartOpen(true)}
                                onOpenProduct={openProductDetailPage}
                                onBackToCatalog={() => navigateToPath('/katalog')}
                            />
                        ) : activePage === 'article-detail' ? (
                            <ArticleDetailPage
                                article={
                                    articles.find(
                                        (a) =>
                                            String(a.slug) === String(selectedArticleSlug) ||
                                            String(a.id) === String(selectedArticleSlug)
                                    ) || null
                                }
                                allArticles={articles}
                                products={publicProducts}
                                currentUser={currentUser}
                                onAddComment={handleAddComment}
                                onOpenArticleDetail={openArticleDetailPage}
                                onOpenProduct={openProductDetailPage}
                                onAddToCart={handleAddToCart}
                                onOpenMoraAi={() => openMoraAiPage(null)}
                                onBackToEducation={() => navigateToPath('/edukasi')}
                                onGoToLogin={() => navigateToPath('/login')}
                            />
                        ) : activePage === 'education' ? (
                            <EducationPage
                                articles={articles}
                                onAddArticle={handleAddArticle}
                                onOpenArticleDetail={openArticleDetailPage}
                            />
                        ) : (
                            <CatalogPage
                                allProducts={publicProducts}
                                filteredProducts={filteredProducts}
                                catalogFilters={catalogFilters}
                                isLoading={isCatalogLoading}
                                selectedCategories={selectedCategories}
                                onToggleCategory={(cat) => setSelectedCategories((prev) => toggleListItem(prev, cat))}
                                onResetCategories={() => setSelectedCategories([])}
                                selectedPets={selectedPets}
                                onTogglePet={(pet) => setSelectedPets((prev) => toggleListItem(prev, pet))}
                                onResetPets={() => {
                                    setSelectedPets([]);
                                    setQuickPetFilter('');
                                }}
                                selectedSellerTypes={selectedSellerTypes}
                                onToggleSellerType={(type) => setSelectedSellerTypes((prev) => toggleListItem(prev, type))}
                                onResetSellerTypes={() => setSelectedSellerTypes([])}
                                maxPrice={effectiveMaxPrice}
                                sliderMaxPrice={sliderMaxPrice}
                                onMaxPriceChange={setMaxPrice}
                                onResetPrice={() => setMaxPrice(null)}
                                onResetAll={handleResetAllFilters}
                                wishlistIds={wishlistIds}
                                onToggleWishlist={handleToggleWishlist}
                                cartIds={cartIds}
                                onAddToCart={handleAddToCart}
                                onOpenProduct={openProductDetailPage}
                                onNavigateHome={() => navigateToPath('/')}
                            />
                        )}
                    </div>

                    {/* Editorial Footer matching reference: distinct #F3F3F3 surface + top info + giant full-width "animora" */}
                    <footer className="w-full overflow-hidden border-t border-[#E5E5E5] bg-[#F3F3F3] pb-20 text-[#111111] md:pb-0">
                        <div className="mx-auto w-full max-w-[1280px] px-6 pt-12 pb-6 sm:px-8 lg:px-12">
                            <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
                                <div className="md:col-span-4">
                                    <p className="max-w-xs text-[18px] font-medium leading-snug tracking-tight text-[#111111] md:text-[20px]">
                                        Animora memudahkan pecinta hewan merawat sahabat kecilnya.
                                    </p>
                                    <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-[#595959]">
                                        Perlengkapan harian, obat berlabel dokter terverifikasi, Mora AI Scan foto, serta konsultasi ahli pakar.
                                    </p>
                                </div>

                                <div className="md:col-span-2">
                                    <h2 className="text-[13px] font-semibold text-[#111111]">Jelajahi</h2>
                                    <ul className="mt-3.5 space-y-2 text-[13px] text-[#595959]">
                                        <li>
                                            <button
                                                type="button"
                                                onClick={() => navigateToPath('/')}
                                                className="hover:text-[#111111]"
                                            >
                                                Home
                                            </button>
                                        </li>
                                        <li>
                                            <button
                                                type="button"
                                                onClick={() => navigateToPath('/katalog')}
                                                className="hover:text-[#111111]"
                                            >
                                                Katalog Produk
                                            </button>
                                        </li>
                                        <li>
                                            <button
                                                type="button"
                                                onClick={() => navigateToPath('/edukasi')}
                                                className="hover:text-[#111111]"
                                            >
                                                Artikel &amp; Edukasi
                                            </button>
                                        </li>
                                        <li>
                                            <button
                                                type="button"
                                                onClick={() => handleSelectCategoryAndGo('Obat Dokter')}
                                                className="hover:text-[#111111]"
                                            >
                                                Obat Dokter
                                            </button>
                                        </li>
                                        <li>
                                            <button
                                                type="button"
                                                onClick={() => navigateToPath('/login')}
                                                className="hover:text-[#111111]"
                                            >
                                                Portal Masuk
                                            </button>
                                        </li>
                                    </ul>
                                </div>

                                <div className="md:col-span-3">
                                    <h2 className="text-[13px] font-semibold text-[#111111]">Peran Ekosistem</h2>
                                    <div className="mt-3.5 flex flex-wrap gap-2">
                                        {ROLES_SPEC.map((role) => (
                                            <button
                                                key={role.id}
                                                type="button"
                                                onClick={() =>
                                                    role.id === 'admin'
                                                        ? navigateToPath('/admin/login')
                                                        : navigateToPath('/login')
                                                }
                                                className="rounded-full border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
                                            >
                                                {role.id === 'user'
                                                    ? 'User'
                                                    : role.id === 'seller'
                                                        ? 'Penjual'
                                                        : role.id === 'medicine_seller'
                                                            ? 'Penjual Obat'
                                                            : role.id === 'expert'
                                                                ? 'Ahli Pakar'
                                                                : 'Admin'}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="md:col-span-3">
                                    <button
                                        type="button"
                                        onClick={() => openMoraAiPage(null)}
                                        className="group block w-full text-left"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <span className="text-[18px] font-semibold tracking-tight text-[#111111] group-hover:underline underline-offset-4">
                                                Mora AI Scan
                                            </span>
                                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-white">
                                                <CameraIcon className="h-3.5 w-3.5" />
                                            </span>
                                        </div>
                                        <p className="mt-1 text-[12px] text-[#595959]">
                                            Cek indikasi awal lewat foto hewan
                                        </p>
                                    </button>

                                    <div className="my-4 border-t border-[#E0E0E0]" />

                                    <button
                                        type="button"
                                        onClick={() => navigateToPath('/pakar')}
                                        className="group block w-full text-left"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <span className="text-[18px] font-semibold tracking-tight text-[#111111] group-hover:underline underline-offset-4">
                                                Konsultasi Pakar
                                            </span>
                                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#111111] text-white">
                                                <ChatIcon className="h-3.5 w-3.5" />
                                            </span>
                                        </div>
                                        <p className="mt-1 text-[12px] text-[#595959]">
                                            Chat atau hire ahli hewan terverifikasi
                                        </p>
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="w-full pt-4">
                            <svg
                                viewBox="0 0 1000 166"
                                className="block h-auto w-full select-none"
                                aria-hidden="true"
                            >
                                <text
                                    x="500"
                                    y="196"
                                    textAnchor="middle"
                                    textLength="996"
                                    lengthAdjust="spacing"
                                    fill="#111111"
                                    fontFamily="'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif"
                                    fontWeight="800"
                                    fontSize="240"
                                    letterSpacing="-12"
                                >
                                    animora
                                </text>
                            </svg>
                        </div>
                    </footer>
                </>
            )}
            </Suspense>

            {!isStandalonePage && (
                <MobileBottomNav
                    activePage={activePage}
                    currentUser={currentUser}
                    onNavigate={navigateToPage}
                    onOpenAiScan={() => openMoraAiPage(null)}
                    onOpenLogin={() => navigateToPath('/login')}
                    onOpenAccountSheet={() => setAccountSheetOpen(true)}
                />
            )}

            {accountSheetOpen && currentUser && (
                <div
                    role="dialog"
                    aria-label="Menu Akun Mobile"
                    onClick={() => setAccountSheetOpen(false)}
                    className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 md:hidden"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-[#E5E5E5] bg-white p-5"
                    >
                        <p className="text-[15px] font-bold text-[#111111]">{currentUser.name}</p>
                        <p className="text-[12px] text-[#595959]">
                            {currentUser.roleLabel} · {currentUser.email}
                        </p>
                        <div className="mt-4 space-y-2">
                            {(currentUser.role === 'seller' || currentUser.role === 'medicine_seller') && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAccountSheetOpen(false);
                                        navigateToPath('/seller/dashboard');
                                    }}
                                    className="min-h-[42px] w-full rounded-xl bg-[#18181B] px-4 text-[13px] font-semibold text-white"
                                >
                                    {currentUser.role === 'medicine_seller'
                                        ? 'Buka Dashboard Apotek'
                                        : 'Buka Dashboard Toko'}
                                </button>
                            )}
                            {currentUser.role === 'expert' && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAccountSheetOpen(false);
                                        navigateToPath('/expert/dashboard');
                                    }}
                                    className="min-h-[42px] w-full rounded-xl bg-[#18181B] px-4 text-[13px] font-semibold text-white"
                                >
                                    Buka Dashboard Pakar
                                </button>
                            )}
                            {currentUser.role === 'admin' && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAccountSheetOpen(false);
                                        navigateToPath('/admin');
                                    }}
                                    className="min-h-[42px] w-full rounded-xl bg-[#18181B] px-4 text-[13px] font-semibold text-white"
                                >
                                    Buka Panel Admin
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    setAccountSheetOpen(false);
                                    navigateToPath('/profile');
                                }}
                                className="min-h-[42px] w-full rounded-xl border border-[#E5E5E5] px-4 text-[13px] font-medium text-[#111111]"
                            >
                                Profil &amp; Alamat Pengiriman
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setAccountSheetOpen(false);
                                    navigateToPath('/orders');
                                }}
                                className="min-h-[42px] w-full rounded-xl border border-[#E5E5E5] px-4 text-[13px] font-medium text-[#111111]"
                            >
                                Pesanan, Riwayat AI &amp; Wishlist
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    handleLogout();
                                    setAccountSheetOpen(false);
                                }}
                                className="min-h-[42px] w-full rounded-xl border border-[#E5E5E5] px-4 text-[13px] font-medium text-[#111111]"
                            >
                                Keluar Akun
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <NavDrawer
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                activePage={activePage}
                onNavigate={navigateToPage}
                onNavigatePath={navigateToPath}
                onOpenAiScan={() => openMoraAiPage(null)}
                onOpenExperts={() => navigateToPath('/pakar')}
                onOpenRoles={() => setRolesOpen(true)}
                onOpenCart={() => setCartOpen(true)}
                cartCount={cartCount}
            />

            <ProductDetailDialog
                product={activeProduct}
                open={Boolean(activeProduct)}
                onClose={() => setActiveProduct(null)}
                onAddToCart={handleAddToCart}
                isWishlisted={activeProduct ? wishlistIds.includes(activeProduct.id) : false}
                onToggleWishlist={handleToggleWishlist}
            />

            <ExpertDialog
                open={expertState.open}
                experts={experts}
                expert={expertState.expert}
                initialMode={expertState.mode}
                attachedScanLabel={expertState.attachedScanLabel}
                onClose={() => setExpertState({ open: false, expert: null, mode: 'chat', attachedScanLabel: '' })}
                onViewConsultations={() => navigateToPath('/orders?tab=consultations')}
            />

            <CartDrawer
                open={cartOpen}
                onClose={() => setCartOpen(false)}
                cartItems={cartItems}
                onUpdateQty={handleUpdateCartQty}
                onRemoveItem={handleRemoveCartItem}
                onClearCart={handleClearCart}
                onCheckout={handleCartCheckout}
            />

            {/* Fly-to-Cart Product Image Overlay */}
            {flyEffect && (
                <div
                    aria-hidden="true"
                    className="pointer-events-none fixed z-[70] overflow-hidden rounded-2xl border border-[#E5E5E5] bg-[#EAECEF] shadow-lg"
                    style={{
                        left: `${flyEffect.startX}px`,
                        top: `${flyEffect.startY}px`,
                        width: `${flyEffect.size}px`,
                        height: `${flyEffect.size}px`,
                        transform: flyEffect.launched
                            ? `translate3d(${flyEffect.deltaX}px, ${flyEffect.deltaY}px, 0) scale(0.18)`
                            : 'translate3d(0, 0, 0) scale(1)',
                        opacity: flyEffect.launched ? 0.25 : 1,
                        transition: 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease',
                    }}
                >
                    <ProductVisual type={flyEffect.visual} className="h-full w-full" />
                </div>
            )}

            {/* Auth Login & Logout Toast Notification */}
            {authToast && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed inset-x-4 bottom-20 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-[#E5E5E5] bg-[#111111] p-3 text-white shadow-[0_10px_30px_rgba(17,17,17,0.22)] md:inset-x-auto md:right-6 md:bottom-6 md:w-[360px]"
                >
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                            {authToast.icon === 'check' ? (
                                <CheckIcon className="h-5 w-5" />
                            ) : (
                                <UserIcon className="h-5 w-5" />
                            )}
                        </div>
                        <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-semibold text-white">
                                {authToast.title}
                            </p>
                            <p className="truncate text-[11px] text-[#D4D4D8]">{authToast.subtitle}</p>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                        {authToast.actionLabel && (
                            <button
                                type="button"
                                onClick={() => {
                                    const nextPath = authToast.actionPath;
                                    setAuthToast(null);
                                    if (nextPath) navigateToPath(nextPath);
                                }}
                                className="rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-[#111111] hover:bg-[#EAECEF]"
                            >
                                {authToast.actionLabel}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setAuthToast(null)}
                            aria-label="Tutup notifikasi"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#D4D4D8] hover:text-white"
                        >
                            <CloseIcon className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {/* Add-to-Cart Toast Notification */}
            {cartToast && !isStandalonePage && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed inset-x-4 bottom-20 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-[#E5E5E5] bg-[#111111] p-3 text-white shadow-[0_10px_30px_rgba(17,17,17,0.22)] md:inset-x-auto md:right-6 md:bottom-6 md:w-[360px]"
                >
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[#EAECEF]">
                            <ProductVisual type={cartToast.product.visual} className="h-full w-full" />
                        </div>
                        <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-semibold text-white">
                                {cartToast.product.name}
                            </p>
                            <p className="text-[11px] text-[#D4D4D8]">Berhasil masuk ke keranjang</p>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => {
                                setCartToast(null);
                                setCartOpen(true);
                            }}
                            className="rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-[#111111] hover:bg-[#EAECEF]"
                        >
                            Lihat
                        </button>
                        <button
                            type="button"
                            onClick={() => setCartToast(null)}
                            aria-label="Tutup notifikasi"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#D4D4D8] hover:text-white"
                        >
                            <CloseIcon className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            )}

            <RolesDialog open={rolesOpen} onClose={() => setRolesOpen(false)} />

            <NotificationsDialog
                open={notificationsOpen}
                onClose={() => setNotificationsOpen(false)}
                apiSource={apiSource}
                notifications={notifications}
                onMarkAllRead={() => handleMarkNotificationsRead('all')}
                onMarkItemRead={(id) => handleMarkNotificationsRead(id)}
            />
        </div>
    );
}
