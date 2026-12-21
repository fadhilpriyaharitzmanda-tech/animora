<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\ConsultationController;
use App\Http\Controllers\Api\ExpertController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\SellerController;
use App\Http\Controllers\Api\ShoppingController;
use Illuminate\Support\Facades\Route;

// Public health & catalog discovery
Route::get('/health', [CatalogController::class, 'health']);
Route::get('/catalog/bootstrap', [CatalogController::class, 'bootstrap']);
Route::get('/catalog/filters', [CatalogController::class, 'filters']);
Route::get('/products', [CatalogController::class, 'products']);
Route::get('/products/{slug}', [CatalogController::class, 'showProduct']);
Route::get('/experts', [CatalogController::class, 'experts']);
Route::get('/experts/{expertProfile}', [CatalogController::class, 'showExpert']);
Route::get('/articles', [CatalogController::class, 'articles']);
Route::get('/articles/{slug}', [CatalogController::class, 'showArticle']);
Route::get('/consultations/{consultation}/messages/{message}/attachment', [ConsultationController::class, 'attachment'])
    ->middleware('signed:relative')
    ->name('consultations.messages.attachment');
Route::get('/payments/midtrans/config', [ShoppingController::class, 'midtransConfig']);
Route::post('/payments/midtrans/notification', [ShoppingController::class, 'midtransNotification']);

// Portal Authentication & Future Google OAuth endpoints
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::post('/admin/login', [AuthController::class, 'adminLogin'])->middleware('throttle:login');
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');

Route::prefix('/auth/google')->middleware('throttle:login')->group(function (): void {
    Route::get('/redirect', [AuthController::class, 'googleRedirect']);
    Route::get('/callback', [AuthController::class, 'googleCallback']);
    Route::post('/token', [AuthController::class, 'googleToken']);
});

// Authenticated routes (all roles)
Route::middleware('auth:api')->group(function (): void {
    Route::get('/me', [AuthController::class, 'me']);
    Route::put('/me', [AuthController::class, 'updateProfile']);
    Route::put('/password', [AuthController::class, 'updatePassword']);
    Route::get('/workspace', [AuthController::class, 'workspace']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Customer & community interactions
    Route::post('/products/{slug}/reviews', [CatalogController::class, 'storeProductReview']);
    Route::post('/experts/{expertProfile}/reviews', [CatalogController::class, 'storeExpertReview']);
    Route::post('/articles', [CatalogController::class, 'storeArticle']);
    Route::post('/articles/{slug}/comments', [CatalogController::class, 'storeArticleComment']);
    Route::post('/ai-scan', [CatalogController::class, 'aiScan'])->middleware('throttle:ai-scan');
    Route::get('/ai-quota', [CatalogController::class, 'aiQuota']);
    Route::get('/ai-diagnoses', [CatalogController::class, 'aiDiagnoses']);
    Route::delete('/ai-diagnoses', [CatalogController::class, 'clearAiDiagnoses']);
    Route::get('/ai-diagnoses/{aiDiagnosis}', [CatalogController::class, 'showAiDiagnosis']);
    Route::delete('/ai-diagnoses/{aiDiagnosis}', [CatalogController::class, 'destroyAiDiagnosis']);

    // Notifications
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markRead']);

    // Wishlist, Cart, Addresses, Promo, Checkout & Orders
    Route::get('/wishlists', [ShoppingController::class, 'wishlists']);
    Route::post('/wishlists/toggle', [ShoppingController::class, 'toggleWishlist']);

    Route::get('/cart', [ShoppingController::class, 'cart']);
    Route::post('/cart/items', [ShoppingController::class, 'addToCart']);
    Route::patch('/cart/items/{cartItem}', [ShoppingController::class, 'updateCartItem']);
    Route::delete('/cart/items/{cartItem}', [ShoppingController::class, 'removeCartItem']);

    Route::get('/addresses', [ShoppingController::class, 'addresses']);
    Route::post('/addresses', [ShoppingController::class, 'storeAddress']);
    Route::put('/addresses/{userAddress}', [ShoppingController::class, 'updateAddress']);
    Route::delete('/addresses/{userAddress}', [ShoppingController::class, 'destroyAddress']);
    Route::post('/promo-codes/validate', [ShoppingController::class, 'validatePromo']);
    Route::post('/checkout', [ShoppingController::class, 'checkout']);

    Route::get('/orders', [ShoppingController::class, 'orders']);
    Route::get('/orders/{orderNumber}', [ShoppingController::class, 'showOrder']);
    Route::post('/orders/{orderNumber}/pay', [ShoppingController::class, 'payOrder']);
    Route::post('/orders/{orderNumber}/midtrans-token', [ShoppingController::class, 'createMidtransToken']);
    Route::post('/orders/{orderNumber}/midtrans-status', [ShoppingController::class, 'checkMidtransStatus']);
    Route::post('/store-orders/{storeOrder}/complete', [ShoppingController::class, 'completeStoreOrder']);
    Route::post('/store-orders/{storeOrder}/disputes', [ShoppingController::class, 'storeDispute']);

    // Consultations & Hire sessions
    Route::get('/consultations', [ConsultationController::class, 'index']);
    Route::post('/consultations', [ConsultationController::class, 'store']);
    Route::patch('/consultations/{consultation}', [ConsultationController::class, 'updateState']);
    Route::get('/consultations/{consultation}/messages', [ConsultationController::class, 'messages']);
    Route::post('/consultations/{consultation}/messages', [ConsultationController::class, 'sendMessage']);
    Route::post('/consultations/{consultation}/pay', [ConsultationController::class, 'pay']);

    // Seller & Medicine Seller Dashboard routes
    Route::prefix('/seller')->middleware(['role:seller,medicine_seller', 'verified.medicine_seller'])->group(function (): void {
        Route::get('/dashboard', [SellerController::class, 'dashboard']);
        Route::put('/store', [SellerController::class, 'updateStore']);
        Route::get('/products', [SellerController::class, 'products']);
        Route::post('/products', [SellerController::class, 'storeProduct']);
        Route::patch('/products/{product}', [SellerController::class, 'updateProduct']);
        Route::delete('/products/{product}', [SellerController::class, 'destroyProduct']);
        Route::get('/orders', [SellerController::class, 'orders']);
        Route::post('/orders/{storeOrder}/process', [SellerController::class, 'processOrder']);
        Route::post('/orders/{storeOrder}/ship', [SellerController::class, 'shipOrder']);
    });

    // Pet Expert Dashboard routes
    Route::prefix('/expert')->middleware(['role:expert', 'verified.expert'])->group(function (): void {
        Route::get('/dashboard', [ExpertController::class, 'dashboard']);
        Route::put('/profile', [ExpertController::class, 'updateProfile']);
        Route::post('/consultations/{consultation}/approve', [ExpertController::class, 'approveConsultation']);
        Route::post('/consultations/{consultation}/reject', [ExpertController::class, 'rejectConsultation']);
        Route::post('/consultations/{consultation}/start', [ExpertController::class, 'startConsultation']);
        Route::post('/consultations/{consultation}/complete', [ExpertController::class, 'completeConsultation']);
    });

    // Platform Administrator routes
    Route::prefix('/admin')->middleware('role:admin')->group(function (): void {
        Route::get('/dashboard', [AdminController::class, 'dashboard']);
        Route::get('/verifications', [AdminController::class, 'verifications']);
        Route::post('/verifications/stores/{store}', [AdminController::class, 'decideStore']);
        Route::post('/verifications/medicines/{medicineDetail}', [AdminController::class, 'decideMedicine']);
        Route::post('/verifications/experts/{expertProfile}', [AdminController::class, 'decideExpert']);
        Route::get('/products', [AdminController::class, 'products']);
        Route::post('/products/{product}/toggle-active', [AdminController::class, 'toggleProductActive']);

        Route::get('/transactions', [AdminController::class, 'transactions']);
        Route::post('/disputes/{orderDispute}/resolve', [AdminController::class, 'resolveDispute']);
        Route::post('/payouts/{storePayout}/process', [AdminController::class, 'processPayout']);

        Route::get('/categories', [AdminController::class, 'categories']);
        Route::post('/categories', [AdminController::class, 'storeCategory']);
        Route::put('/categories/{category}', [AdminController::class, 'updateCategory']);
        Route::delete('/categories/{category}', [AdminController::class, 'destroyCategory']);

        Route::get('/pet-types', [AdminController::class, 'petTypes']);
        Route::post('/pet-types', [AdminController::class, 'storePetType']);
        Route::put('/pet-types/{petType}', [AdminController::class, 'updatePetType']);
        Route::delete('/pet-types/{petType}', [AdminController::class, 'destroyPetType']);
    });
});
