<?php

namespace App\Http\Controllers;

use App\Console\Commands\FetchWeather;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Http\Response;

class CronWeatherController extends Controller
{
    public function weatherFetch(Request $request): Response
    {
        if (! $this->hasValidBearerSecret($request, (string) config('services.cron.secret'))) {
            return response('fail', 401)->header('Content-Type', 'text/plain');
        }

        $exitCode = Artisan::call('weather:fetch');

        if ($exitCode === FetchWeather::RATE_LIMITED) {
            return response('rate-limited', 200)->header('Content-Type', 'text/plain');
        }

        if ($exitCode !== 0) {
            return response('fail', 503)->header('Content-Type', 'text/plain');
        }

        return response('ok', 200)->header('Content-Type', 'text/plain');
    }

    public function wake(Request $request): Response
    {
        if (! $this->hasValidBearerSecret($request, (string) config('services.cron.wake_secret'))) {
            return response('fail', 401)->header('Content-Type', 'text/plain');
        }

        return response('awake', 200)->header('Content-Type', 'text/plain');
    }

    private function hasValidBearerSecret(Request $request, string $secret): bool
    {
        if ($secret === '') {
            return false;
        }

        return hash_equals($secret, (string) $request->bearerToken());
    }
}
