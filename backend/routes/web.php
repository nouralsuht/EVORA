<?php

use App\Http\Controllers\CustomerAuthController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});
Route::view('/admin/login', 'admin.login');
Route::view('/admin/customers', 'admin.login');
Route::view('/admin/feedback', 'admin.login');
Route::view('/admin/reviews', 'admin.login');

Route::view('/admin/ai-usage', 'admin.login');
Route::view('/admin/products', 'admin.login');

Route::controller(CustomerAuthController::class)->group(function () {
    Route::get('/auth/google', 'google')->middleware('throttle:15,1');
    Route::get('/auth/google/callback', 'callback');
    Route::prefix('api/auth')->group(function () {
        Route::get('/session', 'session');
        Route::post('/login', 'login')->middleware('throttle:6,1');
        Route::post('/code', 'sendCode')->middleware('throttle:3,1')->block();
        Route::post('/reset-code', 'verifyResetCode')->middleware('throttle:10,1')->block();
        Route::post('/verify', 'verify')->middleware('throttle:10,1')->block();
        Route::post('/logout', 'logout')->middleware('auth:sanctum');
        Route::delete('/account', 'destroy')->middleware('auth:sanctum');
    });
});
