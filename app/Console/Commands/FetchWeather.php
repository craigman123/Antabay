<?php

namespace App\Console\Commands;

use App\Models\RainHour;
use App\Models\WeatherFetch;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Cache;
use Throwable;

class FetchWeather extends Command
{
    protected $signature = 'weather:fetch';

    protected $description = 'Fetch rain forecast data from Open-Meteo';

    public function handle(): int
    {
        $lock = Cache::lock('weather-fetch', 600);

        if (! $lock->get()) {
            return self::FAILURE;
        }

        $source = 'open-meteo';
        $area = 'Cebu City';
        $timezone = 'Asia/Manila';
        $fetchedAt = CarbonImmutable::now('UTC');

        try {
            $response = Http::timeout(30)
                ->retry(3, 1000)
                ->get('https://api.open-meteo.com/v1/forecast', [
                    'latitude' => 10.3157,
                    'longitude' => 123.8854,
                    'current' => 'precipitation,rain',
                    'hourly' => 'precipitation,precipitation_probability',
                    'forecast_days' => 2,
                    'timezone' => $timezone,
                ]);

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

            DB::transaction(function () use ($payload, $source, $area, $timezone, $fetchedAt): void {
                WeatherFetch::query()->create([
                    'source' => $source,
                    'raw' => $payload,
                    'fetched_at' => $fetchedAt,
                ]);

                $rows = [];
                $hourly = $payload['hourly'] ?? [];
                $times = is_array($hourly['time'] ?? null) ? $hourly['time'] : [];
                $precipitation = is_array($hourly['precipitation'] ?? null) ? $hourly['precipitation'] : [];
                $probability = is_array($hourly['precipitation_probability'] ?? null)
                    ? $hourly['precipitation_probability']
                    : [];

                foreach ($times as $index => $time) {
                    if (! is_string($time)) {
                        continue;
                    }

                    $rows[] = [
                        'source' => $source,
                        'area' => $area,
                        'forecast_time' => CarbonImmutable::parse($time, $timezone)->utc(),
                        'precipitation_mm' => $this->nullableNumber($precipitation[$index] ?? null),
                        'probability_percent' => $this->nullablePercent($probability[$index] ?? null),
                        'fetched_at' => $fetchedAt,
                        'created_at' => $fetchedAt,
                        'updated_at' => $fetchedAt,
                    ];
                }

                $current = $payload['current'] ?? [];
                $currentTime = $current['time'] ?? null;
                if (is_string($currentTime)) {
                    $currentForecastTime = CarbonImmutable::parse($currentTime, $timezone)->utc();
                    $currentIndex = null;

                    foreach ($rows as $index => $row) {
                        if ($row['forecast_time']->equalTo($currentForecastTime)) {
                            $currentIndex = $index;
                            break;
                        }
                    }

                    if ($currentIndex !== null) {
                        $rows[$currentIndex]['precipitation_mm'] = $this->nullableNumber(
                            $current['precipitation'] ?? null
                        );
                        $rows[$currentIndex]['fetched_at'] = $fetchedAt;
                        $rows[$currentIndex]['updated_at'] = $fetchedAt;
                    } else {
                        $rows[] = [
                            'source' => $source,
                            'area' => $area,
                            'forecast_time' => $currentForecastTime,
                            'precipitation_mm' => $this->nullableNumber($current['precipitation'] ?? null),
                            'probability_percent' => null,
                            'fetched_at' => $fetchedAt,
                            'created_at' => $fetchedAt,
                            'updated_at' => $fetchedAt,
                        ];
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
