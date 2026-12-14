<?php

use App\Http\Controllers\CronWeatherController;
use Illuminate\Support\Facades\Route;

Route::post('/cron/weather-fetch', [CronWeatherController::class, 'weatherFetch'])
    ->middleware('throttle:6,1');
