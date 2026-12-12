<?php

use Illuminate\Support\Facades\Route;

use Inertia\Inertia;

Route::get('/', fn () => Inertia::render('Home', ['appName' => config('app.name')]));
Route::redirect('/', '/map');
Route::get('/map', fn () => Inertia::render('MapPage'));
Route::get('/dashboard', fn () => Inertia::render('Dashboard'));
