<?php

namespace App\Console\Commands;

use App\Http\Controllers\WeatherController;
use App\Models\RainHour;
use App\Models\WeatherFetch;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class FetchWeather extends Command
{
    public const RATE_LIMITED = 2;

    public const RATE_LIMIT_CACHE_KEY = 'weather-fetch:rate-limited';

    protected $signature = 'weather:fetch {--force : Fetch even if stored data is under 1 hour old}';

    protected $description = 'Fetch rain forecast data from Open-Meteo';

    public function handle(): int
    {
        $lock = Cache::lock('weather-fetch', 600);

        if (! $lock->get()) {
            return self::FAILURE;
        }

        $source = 'open-meteo';
        $timezone = 'Asia/Manila';
        $fetchedAt = CarbonImmutable::now('UTC');
        $areas = config('rain_areas');
        $latitudes = implode(',', array_map(fn (array $area) => (string) $area['latitude'], $areas));
        $longitudes = implode(',', array_map(fn (array $area) => (string) $area['longitude'], $areas));

        try {
            if (! $this->option('force')) {
                if (Cache::has(self::RATE_LIMIT_CACHE_KEY)) {
                    $this->info('Skipping weather fetch: Open-Meteo rate-limit cooldown active.');
                    return self::RATE_LIMITED;
                }

                $latestFetchedAt = RainHour::query()
                    ->where('source', $source)
                    ->max('fetched_at');

                if ($latestFetchedAt !== null && CarbonImmutable::parse($latestFetchedAt, 'UTC')->gt($fetchedAt->subHour())) {
                    $this->info('Skipping weather fetch: stored data is under 1 hour old.');
                    return self::SUCCESS;
                }
            }

            $response = Http::timeout(30)
                ->retry(
                    3,
                    1000,
                    fn (Throwable $exception): bool => $exception instanceof ConnectionException
                        || ($exception instanceof RequestException && $exception->response->serverError()),
                    throw: false,
                )
                ->get('https://api.open-meteo.com/v1/forecast', [
                    'latitude' => $latitudes,
                    'longitude' => $longitudes,
                    'current' => 'precipitation',
                    'hourly' => 'precipitation,precipitation_probability',
                    'forecast_hours' => 14,
                    'timezone' => $timezone,
                ]);

            $reason = is_array($response->json()) ? (string) ($response->json('reason') ?? '') : '';
            if (
                $response->status() === 429
                || str_contains(strtolower($reason.' '.$response->body()), 'daily api request limit exceeded')
            ) {
                Log::warning('Open-Meteo daily API request limit exceeded; keeping existing weather data', [
                    'status' => $response->status(),
                    'reason' => $reason !== '' ? $reason : $response->body(),
                ]);
                Cache::put(self::RATE_LIMIT_CACHE_KEY, true, $fetchedAt->addHour());

                return self::RATE_LIMITED;
            }

            if (! $response->successful()) {
                Log::warning('Open-Meteo weather fetch failed', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);
                return self::FAILURE;
            }

            $payload = $response->json();
            if (! is_array($payload)) {
                Log::warning('Open-Meteo weather fetch returned invalid JSON');
                return self::FAILURE;
            }

            $locations = null;
            if (count($areas) === 1) {
                $locations = array_is_list($payload) && isset($payload[0])
                    ? [$payload[0]]
                    : [$payload];
            } elseif (array_is_list($payload)) {
                $locations = $payload;
            } else {
                Log::warning('Open-Meteo weather fetch returned invalid multi-location JSON');
                return self::FAILURE;
            }

            DB::transaction(function () use ($payload, $locations, $source, $areas, $timezone, $fetchedAt): void {
                WeatherFetch::query()->create([
                    'source' => $source,
                    'raw' => $payload,
                    'fetched_at' => $fetchedAt,
                ]);

                $rows = [];
                foreach ($areas as $index => $area) {
                    $areaName = $area['name'];
                    $location = $locations[$index] ?? null;
                    if (! is_array($location)) {
                        Log::warning('Missing weather data for area', ['area' => $areaName]);
                        continue;
                    }

                    $hasCurrent = is_array($location['current'] ?? null);
                    $hasHourly = is_array($location['hourly'] ?? null);
                    if (! $hasCurrent && ! $hasHourly) {
                        Log::warning('Missing weather data for area', ['area' => $areaName]);
                        continue;
                    }

                    $hourly = is_array($location['hourly'] ?? null) ? $location['hourly'] : [];
                    $times = is_array($hourly['time'] ?? null) ? $hourly['time'] : [];
                    $precipitation = is_array($hourly['precipitation'] ?? null) ? $hourly['precipitation'] : [];
                    $probability = is_array($hourly['precipitation_probability'] ?? null)
                        ? $hourly['precipitation_probability']
                        : [];

                    foreach ($times as $hourIndex => $time) {
                        if (! is_string($time)) continue;
                        $rows[] = [
                            'source' => $source,
                            'area' => $areaName,
                            'forecast_time' => CarbonImmutable::parse($time, $timezone)->utc(),
                            'precipitation_mm' => $this->nullableNumber($precipitation[$hourIndex] ?? null),
                            'probability_percent' => $this->nullablePercent($probability[$hourIndex] ?? null),
                            'fetched_at' => $fetchedAt,
                            'created_at' => $fetchedAt,
                            'updated_at' => $fetchedAt,
                        ];
                    }

                    $current = is_array($location['current'] ?? null) ? $location['current'] : [];
                    $currentTime = $current['time'] ?? null;
                    if (is_string($currentTime)) {
                        $currentForecastTime = CarbonImmutable::parse($currentTime, $timezone)->utc();
                        $merged = false;
                        foreach ($rows as $rowIndex => $row) {
                            if ($row['area'] === $areaName
                                && $row['forecast_time']->equalTo($currentForecastTime)) {
                                $rows[$rowIndex]['precipitation_mm'] = $this->nullableNumber($current['precipitation'] ?? null);
                                $rows[$rowIndex]['fetched_at'] = $fetchedAt;
                                $rows[$rowIndex]['updated_at'] = $fetchedAt;
                                $merged = true;
                                break;
                            }
                        }
                        if (! $merged) {
                            $rows[] = [
                                'source' => $source,
                                'area' => $areaName,
                                'forecast_time' => $currentForecastTime,
                                'precipitation_mm' => $this->nullableNumber($current['precipitation'] ?? null),
                                'probability_percent' => null,
                                'fetched_at' => $fetchedAt,
                                'created_at' => $fetchedAt,
                                'updated_at' => $fetchedAt,
                            ];
                        }
                    }
                }

                if ($rows !== []) {
                    RainHour::query()->upsert(
                        $rows,
                        ['source', 'area', 'forecast_time'],
                        ['precipitation_mm', 'probability_percent', 'fetched_at', 'updated_at'],
                    );
                }

                WeatherFetch::query()
                    ->where('fetched_at', '<', $fetchedAt->subDays(7))
                    ->delete();
            });

            Cache::forget(self::RATE_LIMIT_CACHE_KEY);
            Cache::forget(WeatherController::RAIN_CACHE_KEY);
            Cache::forget(WeatherController::RAIN_MAP_CACHE_KEY);

            $this->info('Weather data fetched successfully.');
            return self::SUCCESS;
        } catch (Throwable $exception) {
            Log::warning('Unable to fetch Open-Meteo weather data', [
                'exception' => $exception,
            ]);
            return self::FAILURE;
        } finally {
            $lock->release();
        }
    }

    private function nullableNumber(mixed $value): ?float
    {
        return is_numeric($value) ? (float) $value : null;
    }

    private function nullablePercent(mixed $value): ?int
    {
        return is_numeric($value) ? (int) round((float) $value) : null;
    }
}
