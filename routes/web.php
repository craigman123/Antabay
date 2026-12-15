<?php

use Illuminate\Support\Facades\Route;

use Inertia\Inertia;
use App\Http\Controllers\SaliController;

Route::get('/', fn () => Inertia::render('Home', ['appName' => config('app.name')]));
Route::redirect('/', '/map');
Route::get('/map', fn () => Inertia::render('MapPage'));
Route::get('/dashboard', fn () => Inertia::render('Dashboard'));
Route::get('/about', fn () => Inertia::render('About'));
Route::post('/sali/chat', [SaliController::class, 'chat'])->middleware('throttle:20,1');
