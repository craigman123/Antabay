<?php

namespace App\Http\Controllers;

use App\Models\RainHour;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;

class WeatherController extends Controller
{
    public function rain(): JsonResponse
    {
        $timezone = 'Asia/Manila';
        $now = CarbonImmutable::now($timezone);
        $latestFetch = RainHour::query()
            ->where('source', 'open-meteo')
            ->where('area', 'Cebu City')
            ->latest('fetched_at')
            ->first();

        if (! $latestFetch) {
            return response()->json([
                'current' => null,
                'next_12_hours' => [],
                'fetched_at' => null,
                'source' => 'Open-Meteo',
                'status' => 'no_data',
            ]);
        }

        $fetchedAt = $latestFetch->fetched_at->timezone($timezone);
        $status = abs($fetchedAt->diffInMinutes($now)) <= 30 ? 'fresh' : 'stale';

        $currentRow = RainHour::query()
            ->where('source', 'open-meteo')
            ->where('area', 'Cebu City')
            ->where('fetched_at', $latestFetch->fetched_at)
            ->where('forecast_time', '<=', $now->utc())
            ->orderByDesc('forecast_time')
            ->first();

        $forecastRows = RainHour::query()
            ->where('source', 'open-meteo')
            ->where('area', 'Cebu City')
            ->where('fetched_at', $latestFetch->fetched_at)
            ->where('forecast_time', '>', $now->utc())
            ->orderBy('forecast_time')
            ->limit(12)
            ->get();

        $current = $currentRow
            ? [
                'precipitation_mm' => $currentRow->precipitation_mm === null
                    ? null
                    : (float) $currentRow->precipitation_mm,
                'observed_at' => $currentRow->forecast_time
                    ->timezone($timezone)
                    ->format('Y-m-d\TH:i:sP'),
            ]
            : null;

        return response()->json([
            'current' => $current,
            'next_12_hours' => $forecastRows->map(function (RainHour $row) use ($timezone) {
                $precipitation = $row->precipitation_mm === null
                    ? null
                    : (float) $row->precipitation_mm;

                return [
                    'forecast_time' => $row->forecast_time
                        ->timezone($timezone)
                        ->format('Y-m-d\TH:i:sP'),
                    'precipitation_mm' => $precipitation,
                    'probability_percent' => $row->probability_percent,
                    'level' => $this->rainLevel($precipitation),
                ];
            })->values(),
            'fetched_at' => $fetchedAt->format('Y-m-d\TH:i:sP'),
            'source' => 'Open-Meteo',
            'status' => $status,
        ]);
    }

    private function rainLevel(?float $millimeters): string
    {
        if ($millimeters === null) {
            return 'unknown';
        }
        if ($millimeters < 0.1) {
            return 'none';
        }
        if ($millimeters < 2.5) {
            return 'light';
        }
        if ($millimeters < 7.5) {
            return 'moderate';
        }
        if ($millimeters < 15) {
            return 'heavy';
        }
        return 'intense';
    }
}
