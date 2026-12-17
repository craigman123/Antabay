<?php

namespace App\Http\Controllers;

use App\Models\RainHour;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

class WeatherController extends Controller
{
    public const RAIN_CACHE_KEY = 'weather:rain';

    public const RAIN_MAP_CACHE_KEY = 'weather:rain-map';

    public function rainMap(): JsonResponse
    {
        $payload = Cache::remember(self::RAIN_MAP_CACHE_KEY, 300, function (): array {
            $timezone = 'Asia/Manila';
            $now = CarbonImmutable::now($timezone);
            $areas = config('rain_areas');
            $areaData = [];

            foreach ($areas as $area) {
                $latestFetch = RainHour::query()
                    ->where('source', 'open-meteo')
                    ->where('area', $area['name'])
                    ->latest('fetched_at')
                    ->first();

                if (! $latestFetch) {
                    $areaData[] = [
                        'name' => $area['name'],
                        'latitude' => $area['latitude'],
                        'longitude' => $area['longitude'],
                        'current_mm' => null,
                        'level' => 'unknown',
                        'next_3_hours' => [
                            'max_mm' => null,
                            'max_chance_percent' => null,
                        ],
                        'fetched_at' => null,
                        'status' => 'no_data',
                    ];
                    continue;
                }

                $fetchedAt = $latestFetch->fetched_at->timezone($timezone);
                $status = abs($fetchedAt->diffInMinutes($now)) <= 30 ? 'fresh' : 'stale';
                $currentRow = RainHour::query()
                    ->where('source', 'open-meteo')
                    ->where('area', $area['name'])
                    ->where('fetched_at', $latestFetch->fetched_at)
                    ->where('forecast_time', '<=', $now->utc())
                    ->orderByDesc('forecast_time')
                    ->first();
                $forecastRows = RainHour::query()
                    ->where('source', 'open-meteo')
                    ->where('area', $area['name'])
                    ->where('fetched_at', $latestFetch->fetched_at)
                    ->where('forecast_time', '>', $now->utc())
                    ->orderBy('forecast_time')
                    ->limit(3)
                    ->get();

                $currentMm = $currentRow?->precipitation_mm === null
                    ? null
                    : (float) $currentRow?->precipitation_mm;
                $maxMm = $forecastRows
                    ->pluck('precipitation_mm')
                    ->filter(fn ($value) => $value !== null)
                    ->map(fn ($value) => (float) $value)
                    ->max();
                $maxChance = $forecastRows
                    ->pluck('probability_percent')
                    ->filter(fn ($value) => $value !== null)
                    ->max();

                $areaData[] = [
                    'name' => $area['name'],
                    'latitude' => $area['latitude'],
                    'longitude' => $area['longitude'],
                    'current_mm' => $currentMm,
                    'level' => $this->rainLevel($currentMm),
                    'next_3_hours' => [
                        'max_mm' => $maxMm === null ? null : (float) $maxMm,
                        'max_chance_percent' => $maxChance === null ? null : (int) $maxChance,
                    ],
                    'fetched_at' => $fetchedAt->format('Y-m-d\TH:i:sP'),
                    'status' => $status,
                ];
            }

            return [
                'areas' => $areaData,
                'source' => 'Open-Meteo',
            ];
        });

        return response()->json($payload);
    }

    public function rain(): JsonResponse
    {
        $payload = Cache::remember(self::RAIN_CACHE_KEY, 300, function (): array {
            $timezone = 'Asia/Manila';
            $now = CarbonImmutable::now($timezone);
            $latestFetch = RainHour::query()
                ->where('source', 'open-meteo')
                ->where('area', 'Cebu City')
                ->latest('fetched_at')
                ->first();

            if (! $latestFetch) {
                return [
                    'current' => null,
                    'next_12_hours' => [],
                    'fetched_at' => null,
                    'source' => 'Open-Meteo',
                    'status' => 'no_data',
                ];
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

            return [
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
                })->values()->all(),
                'fetched_at' => $fetchedAt->format('Y-m-d\TH:i:sP'),
                'source' => 'Open-Meteo',
                'status' => $status,
            ];
        });

        return response()->json($payload);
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
