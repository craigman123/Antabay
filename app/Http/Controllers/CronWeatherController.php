<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Http\Response;

class CronWeatherController extends Controller
{
    public function weatherFetch(Request $request): Response
    {
        $secret = (string) config('services.cron.secret');

        if ($secret === '') {
            return response('fail', 401)->header('Content-Type', 'text/plain');
        }

        $provided = (string) $request->bearerToken();

        if (! hash_equals($secret, $provided)) {
            return response('fail', 401)->header('Content-Type', 'text/plain');
        }

        $exitCode = Artisan::call('weather:fetch');

        if ($exitCode !== 0) {
            return response('fail', 503)->header('Content-Type', 'text/plain');
        }

        return response('ok', 200)->header('Content-Type', 'text/plain');
    }
}
