import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EDUCATION_ARTICLES, EXPERTS, PRODUCTS, ROLES_SPEC } from './data/animoraData';
import { fetchExperts, fetchProducts } from './services/api';
import Header from './components/Header';
import HomePage from './components/HomePage';
import CatalogPage from './components/CatalogPage';
import EducationPage from './components/EducationPage';
import ExpertsPage from './components/ExpertsPage';
import LoginPage from './components/LoginPage';
import RegisterPage from './components/RegisterPage';
import MoraAiPage from './components/MoraAiPage';
import SellerDashboardPage from './components/SellerDashboardPage';
import { CameraIcon, ChatIcon } from './components/Icons';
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
    if (clean === '/login') return 'login';
    if (clean === '/register') return 'register';
    if (clean === '/katalog') return 'catalog';
    if (clean === '/edukasi') return 'education';
    if (clean === '/pakar') return 'experts';
    if (clean === '/ai-scan') return 'ai-scan';
    if (clean === '/seller/dashboard') return 'seller-dashboard';
    return 'home';
}

export default function App() {
    const [activePage, setActivePage] = useState(() =>
        typeof window !== 'undefined' ? resolvePageFromPath(window.location.pathname) : 'home'
    );
    const [currentUser, setCurrentUser] = useState(null);
    const [loginNotice, setLoginNotice] = useState('');
    const [products, setProducts] = useState(PRODUCTS);
    const [experts, setExperts] = useState(EXPERTS);
    const [articles, setArticles] = useState(EDUCATION_ARTICLES);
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
    const [cartOpen, setCartOpen] = useState(false);
    const [rolesOpen, setRolesOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [activeProduct, setActiveProduct] = useState(null);
    const [aiInitialPreset, setAiInitialPreset] = useState(null);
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
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const navigateToPage = (page) => {
        if (page === 'catalog') navigateToPath('/katalog');
        else if (page === 'education') navigateToPath('/edukasi');
        else if (page === 'experts') navigateToPath('/pakar');
        else if (page === 'ai-scan') navigateToPath('/ai-scan');
        else if (page === 'seller-dashboard') navigateToPath('/seller/dashboard');
        else if (page === 'login') navigateToPath('/login');
        else if (page === 'register') navigateToPath('/register');
        else if (page === 'admin-login') navigateToPath('/admin/login');
        else navigateToPath('/');
    };

    const openMoraAiPage = (preset = null) => {
        setAiInitialPreset(preset);
        navigateToPath('/ai-scan');
    };

    useEffect(() => {
        const handlePopState = () => {
            setActivePage(resolvePageFromPath(window.location.pathname));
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

    useEffect(() => {
        let active = true;
        Promise.all([fetchProducts(), fetchExperts()]).then(([prodRes, expRes]) => {
            if (!active) return;
            setProducts(prodRes.data);
            setExperts(expRes.data);
            setApiSource(prodRes.source);
        });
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

    const filteredProducts = useMemo(() => {
        return products.filter((product) => {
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
        products,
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
    };

    const handleAddToCart = (product) => {
        setCartItems((prev) => {
            const existing = prev.find((item) => item.product.id === product.id);
            if (existing) {
                return prev.map((item) =>
                    item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item
                );
            }
            return [...prev, { product, qty: 1 }];
        });
    };

    const handleUpdateCartQty = (productId, nextQty) => {
        if (nextQty <= 0) {
            setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
            return;
        }
        setCartItems((prev) =>
            prev.map((item) => (item.product.id === productId ? { ...item, qty: nextQty } : item))
        );
    };

    const handleRemoveCartItem = (productId) => {
        setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
    };

    const handleSelectCategoryAndGo = (category) => {
        setSelectedCategories([category]);
        navigateToPath('/katalog');
    };

    const handleLoginSuccess = (user) => {
        setCurrentUser(user);
        setLoginNotice(`Berhasil masuk sebagai ${user.roleLabel} (${user.email}).`);
        if (user.role === 'seller') {
            navigateToPath('/seller/dashboard');
            return;
        }
        navigateToPath('/');
    };

    const handleRegisterSuccess = (user) => {
        setCurrentUser(user);
        const pendingInfo =
            user.verificationStatus === 'pending'
                ? ' Akun berstatus Menunggu Verifikasi Admin.'
                : '';
        setLoginNotice(`Pendaftaran ${user.roleLabel} berhasil (${user.email}).${pendingInfo}`);
        if (user.role === 'seller') {
            navigateToPath('/seller/dashboard');
            return;
        }
        navigateToPath('/');
    };

    const handleAddSellerProduct = (newProduct) => {
        setProducts((prev) => [newProduct, ...prev]);
    };

    const handleAddArticle = (newArticle) => {
        setArticles((prev) => [newArticle, ...prev]);
    };

    const handleAddComment = (articleId, comment) => {
        setArticles((prev) =>
            prev.map((art) =>
                art.id === articleId ? { ...art, comments: [...art.comments, comment] } : art
            )
        );
    };

    const cartCount = cartItems.reduce((sum, item) => sum + item.qty, 0);
    const cartIds = cartItems.map((item) => item.product.id);

    const isStandalonePage =
        activePage === 'ai-scan' ||
        activePage === 'login' ||
        activePage === 'admin-login' ||
        activePage === 'register' ||
        activePage === 'seller-dashboard';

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
                    onOpenExperts={() => navigateToPath('/pakar')}
                    onOpenCart={() => setCartOpen(true)}
                    onOpenLogin={() => navigateToPath('/login')}
                    onLogout={() => {
                        setCurrentUser(null);
                        setLoginNotice('');
                    }}
                    onOpenNotifications={() => setNotificationsOpen(true)}
                    cartCount={cartCount}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    selectedCategoryDropdown={selectedCategories.length === 1 ? selectedCategories[0] : ''}
                    onCategoryDropdownChange={(value) => {
                        setSelectedCategories(value ? [value] : []);
                    }}
                    onlyNewFilter={onlyNewFilter}
                    onToggleNewFilter={() => setOnlyNewFilter((prev) => !prev)}
                    onlyMedicineFilter={selectedCategories.includes('Obat Dokter')}
                    onToggleMedicineFilter={() =>
                        setSelectedCategories((prev) => toggleListItem(prev, 'Obat Dokter'))
                    }
                    quickPetFilter={quickPetFilter}
                    onQuickPetChange={setQuickPetFilter}
                />
            )}

            {activePage === 'seller-dashboard' ? (
                <SellerDashboardPage
                    allProducts={products}
                    currentUser={currentUser}
                    onAddSellerProduct={handleAddSellerProduct}
                    onNavigatePath={navigateToPath}
                    onLogout={() => {
                        setCurrentUser(null);
                        setLoginNotice('');
                    }}
                />
            ) : activePage === 'ai-scan' ? (
                <MoraAiPage
                    products={products}
                    experts={experts}
                    currentUser={currentUser}
                    initialPreset={aiInitialPreset}
                    onBackHome={() => navigateToPath('/')}
                    onNavigatePath={navigateToPath}
                    onSelectCategoryAndGo={handleSelectCategoryAndGo}
                    onOpenProduct={(prod) => setActiveProduct(prod)}
                    onAddToCart={handleAddToCart}
                    onConsultExpert={(expert, mode, attachedScanLabel) =>
                        setExpertState({ open: true, expert, mode, attachedScanLabel })
                    }
                />
            ) : activePage === 'login' || activePage === 'admin-login' ? (
                <LoginPage
                    isAdminRoute={activePage === 'admin-login'}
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
                            <div className="mx-auto mb-3 w-full max-w-[1280px] px-6 sm:px-8 lg:px-12">
                                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] px-4 py-2.5 text-[13px] text-[#111111]">
                                    <span>{loginNotice}</span>
                                    <button
                                        type="button"
                                        onClick={() => setLoginNotice('')}
                                        className="text-[12px] font-medium text-[#595959] hover:text-[#111111]"
                                    >
                                        Tutup
                                    </button>
                                </div>
                            </div>
                        )}

                        {activePage === 'home' ? (
                            <HomePage
                                products={products}
                                experts={experts}
                                onNavigateCatalog={() => navigateToPath('/katalog')}
                                onNavigateExperts={() => navigateToPath('/pakar')}
                                onSelectCategoryAndGo={handleSelectCategoryAndGo}
                                onOpenAiScan={(preset) => openMoraAiPage(preset)}
                                onOpenProduct={(prod) => setActiveProduct(prod)}
                                onAddToCart={handleAddToCart}
                                onOpenExpert={(expert, mode) =>
                                    setExpertState({ open: true, expert, mode, attachedScanLabel: '' })
                                }
                                wishlistIds={wishlistIds}
                                onToggleWishlist={handleToggleWishlist}
                            />
                        ) : activePage === 'experts' ? (
                            <ExpertsPage
                                experts={experts}
                                currentUser={currentUser}
                                onOpenExpertAction={(expert, mode) =>
                                    setExpertState({ open: true, expert, mode, attachedScanLabel: '' })
                                }
                                onOpenMoraAi={() => openMoraAiPage(null)}
                            />
                        ) : activePage === 'education' ? (
                            <EducationPage
                                articles={articles}
                                onAddArticle={handleAddArticle}
                                onAddComment={handleAddComment}
                                products={products}
                                currentUser={currentUser}
                                onOpenProduct={(prod) => setActiveProduct(prod)}
                                onAddToCart={handleAddToCart}
                                onOpenMoraAi={() => openMoraAiPage(null)}
                            />
                        ) : (
                            <CatalogPage
                                allProducts={products}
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
                                onOpenProduct={(prod) => setActiveProduct(prod)}
                                onNavigateHome={() => navigateToPath('/')}
                            />
                        )}
                    </div>

                    {/* Editorial Footer matching reference: distinct #F3F3F3 surface + top info + giant full-width "animora" */}
                    <footer className="w-full overflow-hidden border-t border-[#E5E5E5] bg-[#F3F3F3] text-[#111111]">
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
                onClearCart={() => setCartItems([])}
            />

            <RolesDialog open={rolesOpen} onClose={() => setRolesOpen(false)} />

            <NotificationsDialog
                open={notificationsOpen}
                onClose={() => setNotificationsOpen(false)}
                apiSource={apiSource}
            />
        </div>
    );
}
