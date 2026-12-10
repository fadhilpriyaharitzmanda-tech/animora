import React, { useEffect, useMemo, useRef, useState } from 'react';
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
    createAdminCategoryApi,
    createAdminPetTypeApi,
    createEducationArticleApi,
    decideAdminVerificationApi,
    deleteAiDiagnosisApi,
    fetchAdminDashboardApi,
    fetchArticles,
    fetchCatalogFilters,
    fetchExperts,
    fetchMeApi,
    fetchMyAiHistoryApi,
    fetchMyCartApi,
    fetchMyOrdersApi,
    fetchMyWishlistsApi,
    fetchNotificationsApi,
    fetchProducts,
    getStoredAuthSession,
    hasAuthToken,
    logoutAccountApi,
    markNotificationReadApi,
    payOrderApi,
    processAdminPayoutApi,
    removeCartItemApi,
    resolveAdminDisputeApi,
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
import CatalogPage from './components/CatalogPage';
import ProductDetailPage from './components/ProductDetailPage';
import CheckoutPage from './components/CheckoutPage';
import EducationPage from './components/EducationPage';
import ArticleDetailPage from './components/ArticleDetailPage';
import ExpertsPage from './components/ExpertsPage';
import ExpertDetailPage from './components/ExpertDetailPage';
import ExpertChatPage from './components/ExpertChatPage';
import LoginPage from './components/LoginPage';
import RegisterPage from './components/RegisterPage';
import MoraAiPage from './components/MoraAiPage';
import SellerDashboardPage from './components/SellerDashboardPage';
import UserOrdersPage from './components/UserOrdersPage';
import ExpertDashboardPage from './components/ExpertDashboardPage';
import AdminDashboardPage from './components/AdminDashboardPage';
import { CameraIcon, ChatIcon, CloseIcon } from './components/Icons';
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
    const clean = (pathname || '/').replace(/\/+$/, '') || '/';
    if (clean === '/admin/login') return 'admin-login';
    if (clean === '/admin' || clean === '/admin/verifications') return 'admin-dashboard';
    if (clean === '/login') return 'login';
    if (clean === '/register') return 'register';
    if (clean === '/katalog') return 'catalog';
    if (clean === '/orders') return 'orders';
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
    const clean = (pathname || '/').replace(/\/+$/, '') || '/';
    if (clean.startsWith('/produk/')) {
        return decodeURIComponent(clean.replace(/^\/produk\//, ''));
    }
    return '';
}

function resolveExpertIdFromPath(pathname) {
    const clean = (pathname || '/').replace(/\/+$/, '') || '/';
    if (clean.startsWith('/pakar/') && clean !== '/pakar/chat') {
        return decodeURIComponent(clean.replace(/^\/pakar\//, ''));
    }
    return '';
}

function resolveArticleSlugFromPath(pathname) {
    const clean = (pathname || '/').replace(/\/+$/, '') || '/';
    if (clean.startsWith('/edukasi/')) {
        return decodeURIComponent(clean.replace(/^\/edukasi\//, ''));
    }
    return '';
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
    const [cartBump, setCartBump] = useState(false);
    const toastTimerRef = useRef(null);
    const [currentUser, setCurrentUser] = useState(() => getStoredAuthSession().user);
    const [loginNotice, setLoginNotice] = useState('');
    const [authGuardNotice, setAuthGuardNotice] = useState('');
    const [products, setProducts] = useState(PRODUCTS);
    const [experts, setExperts] = useState(EXPERTS);
    const [articles, setArticles] = useState(EDUCATION_ARTICLES);
    const [userOrders, setUserOrders] = useState(INITIAL_USER_ORDERS);
    const [aiHistory, setAiHistory] = useState(INITIAL_AI_HISTORY);
    const [adminQueues, setAdminQueues] = useState(INITIAL_ADMIN_QUEUES);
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
    const [maxPrice, setMaxPrice] = useState(500000);
    const [isCatalogLoading, setIsCatalogLoading] = useState(false);

    // Interactive user states
    const [wishlistIds, setWishlistIds] = useState(['prod-3']);
    const [cartItems, setCartItems] = useState([{ product: PRODUCTS[2], qty: 1 }]);

    // Modal & Drawer states
    const [menuOpen, setMenuOpen] = useState(false);
    const [accountSheetOpen, setAccountSheetOpen] = useState(false);
    const [cartOpen, setCartOpen] = useState(false);
    const [rolesOpen, setRolesOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [activeProduct, setActiveProduct] = useState(null);
    const [aiInitialPreset, setAiInitialPreset] = useState(null);
    const [chatLaunch, setChatLaunch] = useState({ expertId: null, attachedScanLabel: '' });
    const [expertState, setExpertState] = useState({
        open: false,
        expert: null,
        mode: 'chat',
        attachedScanLabel: '',
    });

    const navigateToPath = (path) => {
        if (typeof window !== 'undefined' && window.location.pathname !== path) {
            window.history.pushState({}, '', path);
        }
        setActivePage(resolvePageFromPath(path));
        setSelectedProductSlug(resolveProductSlugFromPath(path));
        setSelectedArticleSlug(resolveArticleSlugFromPath(path));
        setSelectedExpertId(resolveExpertIdFromPath(path));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const navigateToPage = (page) => {
        if (page === 'catalog') navigateToPath('/katalog');
        else if (page === 'orders') navigateToPath('/orders');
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

    const openExpertChatPage = (expert = null, attachedScanLabel = '') => {
        setChatLaunch({
            expertId: expert?.id || null,
            attachedScanLabel: attachedScanLabel || '',
        });
        navigateToPath('/pakar/chat');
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
        navigateToPath('/checkout');
    };

    const handleCartCheckout = () => {
        setDirectCheckoutProduct(null);
        setCheckoutBackPath('/katalog');
        navigateToPath('/checkout');
    };

    const handleExpertAction = (expert, mode = 'chat', attachedScanLabel = '') => {
        if (mode === 'chat') {
            openExpertChatPage(expert, attachedScanLabel);
            return;
        }
        setExpertState({ open: true, expert, mode: 'hire', attachedScanLabel });
    };

    useEffect(() => {
        const handlePopState = () => {
            setActivePage(resolvePageFromPath(window.location.pathname));
            setSelectedProductSlug(resolveProductSlugFromPath(window.location.pathname));
            setSelectedArticleSlug(resolveArticleSlugFromPath(window.location.pathname));
            setSelectedExpertId(resolveExpertIdFromPath(window.location.pathname));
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

    const hydrateUserWorkspace = async (user) => {
        if (!user || !hasAuthToken()) return;

        const [ordRes, aiRes, wishRes, cartRes, notifRes] = await Promise.all([
            fetchMyOrdersApi(),
            fetchMyAiHistoryApi(),
            fetchMyWishlistsApi(),
            fetchMyCartApi(),
            fetchNotificationsApi(),
        ]);

        if (ordRes.source === 'api') setUserOrders(ordRes.data);
        if (aiRes.source === 'api') setAiHistory(aiRes.data);
        if (wishRes.source === 'api' && Array.isArray(wishRes.data)) setWishlistIds(wishRes.data);
        if (cartRes.source === 'api' && Array.isArray(cartRes.data)) setCartItems(cartRes.data);
        if (notifRes.source === 'api') {
            setNotifications(notifRes.data);
            setUnreadNotificationsCount(notifRes.unreadCount || 0);
        }

        if (user.role === 'admin') {
            const adminRes = await fetchAdminDashboardApi();
            if (adminRes.ok && adminRes.data) {
                setAdminQueues({
                    stores: adminRes.data.stores,
                    medicines: adminRes.data.medicines,
                    experts: adminRes.data.experts,
                    disputes: adminRes.data.disputes,
                    payouts: adminRes.data.payouts,
                });
                setAdminMasters({
                    categories: adminRes.data.categories || [],
                    petTypes: adminRes.data.petTypes || [],
                });
                if (Array.isArray(adminRes.data.products) && adminRes.data.products.length > 0) {
                    setProducts(adminRes.data.products);
                }
            }
        }
    };

    useEffect(() => {
        let active = true;
        Promise.all([fetchProducts(), fetchExperts(), fetchArticles(), fetchCatalogFilters()]).then(
            ([prodRes, expRes, artRes, filterRes]) => {
                if (!active) return;
                setProducts(prodRes.data);
                setExperts(expRes.data);
                setArticles(artRes.data);
                if (filterRes.data) {
                    setCatalogFilters(filterRes.data);
                }
                setApiSource(prodRes.source);

                if (prodRes.source === 'api' && !hasAuthToken()) {
                    const defaultItem = prodRes.data[2] || prodRes.data[0];
                    if (defaultItem) {
                        setWishlistIds([defaultItem.id]);
                        setCartItems([{ product: defaultItem, qty: 1 }]);
                    }
                }
            }
        );

        const stored = getStoredAuthSession();
        if (stored.user && stored.token) {
            fetchMeApi().then((meRes) => {
                if (!active) return;
                if (!meRes.ok && meRes.status === 401) {
                    clearAuthSession();
                    setCurrentUser(null);
                    setNotifications([]);
                    setUnreadNotificationsCount(0);
                    return;
                }
                const liveUser = meRes.ok && meRes.data ? meRes.data : stored.user;
                if (meRes.ok && meRes.data) {
                    setCurrentUser(meRes.data);
                }
                hydrateUserWorkspace(liveUser);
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
            if (product.price > maxPrice) return false;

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
        maxPrice,
    ]);

    const handleResetAllFilters = () => {
        triggerCatalogRefresh(() => {
            setSearchQuery('');
            setSelectedCategories([]);
            setSelectedPets([]);
            setSelectedSellerTypes([]);
            setOnlyNewFilter(false);
            setQuickPetFilter('');
            setMaxPrice(500000);
        });
    };

    const handleToggleWishlist = (productId) => {
        setWishlistIds((prev) => toggleListItem(prev, productId));
        if (hasAuthToken() && typeof productId === 'number') {
            toggleWishlistApi(productId);
        }
    };

    const handleAddToCart = (product, event) => {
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

    const handleLoginSuccess = (user) => {
        setAuthGuardNotice('');
        setCurrentUser(user);
        setLoginNotice(`Berhasil masuk sebagai ${user.roleLabel} (${user.email}).`);
        if (!user.id && hasAuthToken()) {
            fetchMeApi().then((meRes) => {
                const liveUser = meRes.ok && meRes.data ? meRes.data : user;
                if (meRes.ok && meRes.data) {
                    setCurrentUser(meRes.data);
                }
                hydrateUserWorkspace(liveUser);
                redirectByRole(liveUser.role);
            });
            return;
        }
        hydrateUserWorkspace(user);
        redirectByRole(user.role);
    };

    const handleRegisterSuccess = (user) => {
        if (user.verificationStatus === 'pending' || !user.hasToken) {
            clearAuthSession();
            setCurrentUser(null);
            const pendingMsg =
                user.registrationMessage ||
                `Pendaftaran ${user.roleLabel} (${user.email}) berhasil dikirim dan berstatus Menunggu Verifikasi Admin. Anda baru dapat masuk setelah disetujui Admin.`;
            setAuthGuardNotice(pendingMsg);
            setLoginNotice(pendingMsg);
            navigateToPath('/login');
            return;
        }

        setAuthGuardNotice('');
        setCurrentUser(user);
        setLoginNotice(`Pendaftaran ${user.roleLabel} berhasil (${user.email}).`);

        if (hasAuthToken()) {
            hydrateUserWorkspace(user);
        }

        redirectByRole(user.role);
    };

    const handleLogout = async () => {
        await logoutAccountApi();
        setCurrentUser(null);
        setLoginNotice('');
        setNotifications([]);
        setUnreadNotificationsCount(0);
        setUserOrders(INITIAL_USER_ORDERS);
        setAiHistory(INITIAL_AI_HISTORY);
        setWishlistIds([]);
        setCartItems([]);
    };

    useEffect(() => {
        const oauthResult = consumeGoogleOAuthFromUrl({ keepOnboardingParams: true });
        if (!oauthResult.handled) return;

        if (oauthResult.ok && oauthResult.user) {
            setCurrentUser(oauthResult.user);
            setLoginNotice(
                `Berhasil masuk dengan Google sebagai ${oauthResult.user.roleLabel} (${oauthResult.user.email}).`
            );
            fetchMeApi().then((meRes) => {
                const liveUser = meRes.ok && meRes.data ? meRes.data : oauthResult.user;
                if (meRes.ok && meRes.data) {
                    setCurrentUser(meRes.data);
                }
                hydrateUserWorkspace(liveUser);
                if (!oauthResult.needsOnboarding) {
                    redirectByRole(liveUser.role);
                }
            });
            return;
        }

        if (oauthResult.error) {
            setAuthGuardNotice(oauthResult.error);
            setLoginNotice(`Login Google gagal: ${oauthResult.error}`);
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
        }
        setAdminQueues((prev) => ({
            ...prev,
            disputes: prev.disputes.map((d) => (d.id === disputeId ? { ...d, status: nextStatus } : d)),
        }));
    };

    const handleProcessPayout = async (payoutId) => {
        if (hasAuthToken() && typeof payoutId === 'number') {
            await processAdminPayoutApi(payoutId);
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
                    onOpenNotifications={() => setNotificationsOpen(true)}
                    unreadNotificationsCount={unreadNotificationsCount}
                    cartCount={cartCount}
                    cartBump={cartBump}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                />
            )}

            {activePage === 'seller-dashboard' ? (
                canAccessSellerDashboard ? (
                    <SellerDashboardPage
                        allProducts={products}
                        pendingMedicines={adminQueues.medicines}
                        catalogFilters={catalogFilters}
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
                        routeNotice={
                            authGuardNotice ||
                            'Portal ini khusus Administrator Animora. Silakan login terlebih dahulu.'
                        }
                        onNavigatePath={navigateToPath}
                        onLoginSuccess={handleLoginSuccess}
                    />
                )
            ) : activePage === 'ai-scan' ? (
                <MoraAiPage
                    products={publicProducts}
                    experts={experts}
                    currentUser={currentUser}
                    aiHistory={aiHistory}
                    initialPreset={aiInitialPreset}
                    onBackHome={() => navigateToPath('/')}
                    onNavigatePath={navigateToPath}
                    onSelectCategoryAndGo={handleSelectCategoryAndGo}
                    onOpenProduct={openProductDetailPage}
                    onAddToCart={handleAddToCart}
                    onConsultExpert={(expert, mode, attachedScanLabel) =>
                        handleExpertAction(expert, mode, attachedScanLabel)
                    }
                    onScanRecorded={(entry) => setAiHistory((prev) => [entry, ...prev])}
                    onDeleteHistory={handleDeleteAiHistory}
                    onClearHistory={handleClearAiHistory}
                />
            ) : activePage === 'expert-chat' ? (
                <ExpertChatPage
                    experts={experts}
                    currentUser={currentUser}
                    initialExpertId={chatLaunch.expertId}
                    initialScanLabel={chatLaunch.attachedScanLabel}
                    onBackToExperts={() => navigateToPath('/pakar')}
                    onNavigatePath={navigateToPath}
                    onHireExpert={(expert) => handleExpertAction(expert, 'hire', chatLaunch.attachedScanLabel)}
                />
            ) : activePage === 'checkout' ? (
                <CheckoutPage
                    items={directCheckoutProduct ? [directCheckoutProduct] : cartItems}
                    currentUser={currentUser}
                    isDirectBuy={Boolean(directCheckoutProduct)}
                    onBack={() => navigateToPath(checkoutBackPath)}
                    onCompleteOrder={(wasDirect, createdOrder) => {
                        if (createdOrder) {
                            setUserOrders((prev) => [createdOrder, ...prev]);
                        }
                        if (wasDirect) setDirectCheckoutProduct(null);
                        else setCartItems([]);
                        if (hasAuthToken()) {
                            fetchNotificationsApi().then((notifRes) => {
                                if (notifRes.source === 'api') {
                                    setNotifications(notifRes.data);
                                    setUnreadNotificationsCount(notifRes.unreadCount || 0);
                                }
                            });
                        }
                    }}
                    onNavigatePath={navigateToPath}
                />
            ) : activePage === 'login' || activePage === 'admin-login' ? (
                <LoginPage
                    isAdminRoute={activePage === 'admin-login'}
                    routeNotice={authGuardNotice}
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
                        {loginNotice && (
                            <div className="mx-auto mb-4 w-full max-w-[1280px] px-4 sm:px-8 lg:px-12">
                                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] px-4 py-2.5 text-[13px] text-[#111111]">
                                    <span>{loginNotice}</span>
                                    <button
                                        type="button"
                                        onClick={() => setLoginNotice('')}
                                        className="shrink-0 text-[12px] font-semibold text-[#595959] hover:text-[#111111]"
                                    >
                                        Tutup
                                    </button>
                                </div>
                            </div>
                        )}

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
                        ) : activePage === 'orders' ? (
                            <UserOrdersPage
                                orders={userOrders}
                                aiHistory={aiHistory}
                                allProducts={publicProducts}
                                wishlistIds={wishlistIds}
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
                                onNavigatePath={navigateToPath}
                            />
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
                                maxPrice={maxPrice}
                                onMaxPriceChange={setMaxPrice}
                                onResetPrice={() => setMaxPrice(500000)}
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
