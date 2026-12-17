<?php

use App\Http\Controllers\CronWeatherController;
use App\Http\Controllers\WeatherController;
use Illuminate\Support\Facades\Route;

Route::post('/cron/weather-fetch', [CronWeatherController::class, 'weatherFetch'])
    ->middleware('throttle:6,1');

Route::get('/cron/wake', [CronWeatherController::class, 'wake'])
    ->middleware('throttle:6,1');

Route::get('/api/weather/rain', [WeatherController::class, 'rain']);
Route::get('/api/weather/rain-map', [WeatherController::class, 'rainMap']);
