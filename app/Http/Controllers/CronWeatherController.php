<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;

class CronWeatherController extends Controller
{
    public function weatherFetch(Request $request): JsonResponse
    {
        $secret = (string) config('services.cron.secret');

        if ($secret === '') {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $provided = (string) $request->bearerToken();

        if (! hash_equals($secret, $provided)) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $exitCode = Artisan::call('weather:fetch');

        if ($exitCode !== 0) {
            return response()->json(['status' => 'error'], 503);
        }

        return response()->json(['status' => 'ok']);
    }
}
