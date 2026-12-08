<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;
use Illuminate\Support\Facades\Route;

Route::get('/health', [CatalogController::class, 'health']);
Route::get('/products', [CatalogController::class, 'products']);
Route::get('/products/{slug}', [CatalogController::class, 'showProduct']);
Route::get('/experts', [CatalogController::class, 'experts']);
Route::post('/ai-scan', [CatalogController::class, 'aiScan']);
Route::post('/articles/{slug}/comments', [CatalogController::class, 'storeArticleComment']);

Route::post('/login', [AuthController::class, 'login']);
Route::post('/register', [AuthController::class, 'register']);
Route::post('/admin/login', [AuthController::class, 'adminLogin']);
