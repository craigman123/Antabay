<?php

namespace Tests\Feature;

use App\Console\Commands\FetchWeather;
use App\Http\Controllers\WeatherController;
use App\Models\RainHour;
use App\Models\WeatherFetch;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Sleep;
use Tests\TestCase;

class FetchWeatherTest extends TestCase
{
    use RefreshDatabase;

    public function test_weather_command_fetches_and_stores_hours_and_current_reading(): void
    {
        $times = [
            '2026-12-15T14:00',
            '2026-12-15T15:00',
        ];
        $locations = [];
        for ($index = 0; $index < 7; $index++) {
            $locations[] = [
                'timezone' => 'Asia/Manila',
                'current' => [
                    'time' => '2026-12-15T14:00',
                    'precipitation' => $index + 0.25,
                    'rain' => $index + 0.25,
                ],
                'hourly' => [
                    'time' => $times,
                    'precipitation' => [$index + 0.25, null],
                    'precipitation_probability' => [40 + $index, null],
                ],
            ];
        }

        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::response($locations, 200),
        ]);

        $this->artisan('weather:fetch')
            ->expectsOutput('Weather data fetched successfully.')
            ->assertSuccessful();

        Http::assertSent(function ($request): bool {
            $url = parse_url($request->url());
            parse_str($url['query'] ?? '', $query);

            return ($url['scheme'] ?? null).'://' .($url['host'] ?? null).($url['path'] ?? null)
                === 'https://api.open-meteo.com/v1/forecast'
                && ($query['latitude'] ?? null) === '10.3157,10.3236,10.3103,10.3772,10.2447,10.245,10.373'
                && ($query['longitude'] ?? null) === '123.8854,123.9223,123.9494,123.9576,123.8494,123.796,123.883'
                && ($query['current'] ?? null) === 'precipitation'
                && ($query['hourly'] ?? null) === 'precipitation,precipitation_probability'
                && (int) ($query['forecast_hours'] ?? null) === 14
                && ! array_key_exists('forecast_days', $query)
                && ($query['timezone'] ?? null) === 'Asia/Manila';
        });

        $this->assertDatabaseCount('weather_fetches', 1);
        $this->assertDatabaseHas('rain_hours', [
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'precipitation_mm' => 0.25,
            'probability_percent' => 40,
        ]);

        $this->assertDatabaseHas('rain_hours', [
            'source' => 'open-meteo',
            'area' => 'Mandaue',
            'precipitation_mm' => 1.25,
            'probability_percent' => 41,
        ]);

        $this->assertDatabaseHas('rain_hours', [
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'precipitation_mm' => null,
            'probability_percent' => null,
        ]);
    }

    public function test_weather_command_upserts_without_duplicate_hours(): void
    {
        config(['rain_areas' => [
            ['name' => 'Cebu City', 'latitude' => 10.3157, 'longitude' => 123.8854],
        ]]);

        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::response([
                'current' => [
                    'time' => '2026-12-15T14:00',
                    'precipitation' => 0.5,
                ],
                'hourly' => [
                    'time' => ['2026-12-15T14:00'],
                    'precipitation' => [0.5],
                    'precipitation_probability' => [25],
                ],
            ], 200),
        ]);

        $this->artisan('weather:fetch')->assertSuccessful();
        $this->artisan('weather:fetch', ['--force' => true])->assertSuccessful();

        $this->assertDatabaseCount('rain_hours', 1);
        $this->assertSame(1, RainHour::query()->count());
        $this->assertSame(2, WeatherFetch::query()->count());
    }

    public function test_weather_failure_keeps_existing_data(): void
    {
        Sleep::fake();

        $oldTime = CarbonImmutable::parse('2026-12-15T14:00', 'Asia/Manila')->utc();
        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => $oldTime,
            'precipitation_mm' => 3.75,
            'probability_percent' => 80,
            'fetched_at' => CarbonImmutable::now('UTC')->subHour(),
        ]);

        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::response([
                'error' => true,
            ], 503),
        ]);

        $this->artisan('weather:fetch')->assertFailed();

        $this->assertDatabaseCount('weather_fetches', 0);
        $this->assertDatabaseHas('rain_hours', [
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'precipitation_mm' => 3.75,
            'probability_percent' => 80,
        ]);
    }

    public function test_raw_fetches_older_than_seven_days_are_deleted(): void
    {
        config(['rain_areas' => [
            ['name' => 'Cebu City', 'latitude' => 10.3157, 'longitude' => 123.8854],
        ]]);

        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::response([
                'current' => null,
                'hourly' => [
                    'time' => [],
                    'precipitation' => [],
                    'precipitation_probability' => [],
                ],
            ], 200),
        ]);

        WeatherFetch::query()->create([
            'source' => 'open-meteo',
            'raw' => ['old' => true],
            'fetched_at' => CarbonImmutable::now('UTC')->subDays(8),
        ]);

        $this->artisan('weather:fetch')->assertSuccessful();

        $this->assertDatabaseCount('weather_fetches', 1);
    }

    public function test_multi_area_fetch_stores_each_area_and_preserves_null(): void
    {
        $times = [
            '2026-12-15T14:00',
            '2026-12-15T15:00',
        ];
        $hourly = [];
        $current = [];
        for ($index = 0; $index < 7; $index++) {
            $hourly[] = [
                'time' => $times,
                'precipitation' => [$index === 1 ? null : $index + 0.5, null],
                'precipitation_probability' => [$index === 1 ? null : 20 + $index, null],
            ];
            $current[] = [
                'time' => '2026-12-15T14:00',
                'precipitation' => $index === 1 || $index === 2 ? null : $index + 0.25,
            ];
        }

        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::response(
                collect($hourly)->map(function (array $hourlyData, int $index) use ($current): array {
                    return [
                        'timezone' => 'Asia/Manila',
                        'current' => $current[$index],
                        'hourly' => $hourlyData,
                    ];
                })->all(),
                200
            ),
        ]);

        $this->artisan('weather:fetch')->assertSuccessful();

        $this->assertDatabaseHas('rain_hours', [
            'area' => 'Cebu City',
            'precipitation_mm' => 0.25,
        ]);
        $this->assertDatabaseHas('rain_hours', [
            'area' => 'Mandaue',
            'precipitation_mm' => null,
        ]);
        $this->assertDatabaseHas('rain_hours', [
            'area' => 'Lapu-Lapu',
            'precipitation_mm' => null,
        ]);
    }

    public function test_missing_weather_values_remain_null(): void
    {
        config(['rain_areas' => [
            ['name' => 'Cebu City', 'latitude' => 10.3157, 'longitude' => 123.8854],
        ]]);

        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::response([
                'current' => [
                    'time' => '2026-12-15T14:00',
                ],
                'hourly' => [
                    'time' => ['2026-12-15T15:00'],
                    'precipitation' => [null],
                    'precipitation_probability' => [null],
                ],
            ], 200),
        ]);

        $this->artisan('weather:fetch')->assertSuccessful();

        $this->assertDatabaseCount('rain_hours', 2);
        $this->assertSame(
            2,
            RainHour::query()->whereNull('precipitation_mm')->count()
        );
        $this->assertSame(
            2,
            RainHour::query()->whereNull('probability_percent')->count()
        );
    }

    public function test_skips_fetch_when_stored_data_is_under_one_hour_old(): void
    {
        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15T14:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => 1.25,
            'probability_percent' => 30,
            'fetched_at' => CarbonImmutable::now('UTC')->subMinutes(30),
        ]);

        Http::fake();

        $this->artisan('weather:fetch')
            ->expectsOutput('Skipping weather fetch: stored data is under 1 hour old.')
            ->assertSuccessful();

        Http::assertNothingSent();
    }

    public function test_500_response_retries_and_succeeds(): void
    {
        Sleep::fake();
        config(['rain_areas' => [
            ['name' => 'Cebu City', 'latitude' => 10.3157, 'longitude' => 123.8854],
        ]]);

        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::sequence()
                ->push(['error' => true], 500)
                ->push([
                    'current' => [
                        'time' => '2026-12-15T14:00',
                        'precipitation' => 0.75,
                    ],
                    'hourly' => [
                        'time' => ['2026-12-15T14:00'],
                        'precipitation' => [0.75],
                        'precipitation_probability' => [35],
                    ],
                ], 200),
        ]);

        $this->artisan('weather:fetch')->assertSuccessful();

        Http::assertSentCount(2);
        $this->assertDatabaseHas('rain_hours', [
            'area' => 'Cebu City',
            'precipitation_mm' => 0.75,
        ]);
    }

    public function test_429_daily_limit_does_not_retry_logs_warning_keeps_old_data_and_sets_cooldown(): void
    {
        Sleep::fake();
        Log::spy();

        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15T14:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => 2.25,
            'probability_percent' => 65,
            'fetched_at' => CarbonImmutable::now('UTC')->subHours(2),
        ]);

        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::response([
                'error' => true,
                'reason' => 'Daily API request limit exceeded. Please try again tomorrow.',
            ], 429),
        ]);

        $this->artisan('weather:fetch')
            ->assertExitCode(FetchWeather::RATE_LIMITED);

        Http::assertSentCount(1);
        Log::shouldHaveReceived('warning')->once();

        $this->assertDatabaseHas('rain_hours', [
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'precipitation_mm' => 2.25,
            'probability_percent' => 65,
        ]);

        $this->artisan('weather:fetch')
            ->expectsOutput('Skipping weather fetch: Open-Meteo rate-limit cooldown active.')
            ->assertExitCode(FetchWeather::RATE_LIMITED);

        Http::assertSentCount(1);
    }

    public function test_successful_fetch_clears_rain_api_caches(): void
    {
        config(['rain_areas' => [
            ['name' => 'Cebu City', 'latitude' => 10.3157, 'longitude' => 123.8854],
        ]]);

        Cache::put(WeatherController::RAIN_CACHE_KEY, ['cached' => true], 300);
        Cache::put(WeatherController::RAIN_MAP_CACHE_KEY, ['cached' => true], 300);

        Http::fake([
            'https://api.open-meteo.com/v1/forecast*' => Http::response([
                'current' => [
                    'time' => '2026-12-15T14:00',
                    'precipitation' => 0.5,
                ],
                'hourly' => [
                    'time' => ['2026-12-15T14:00'],
                    'precipitation' => [0.5],
                    'precipitation_probability' => [20],
                ],
            ], 200),
        ]);

        $this->artisan('weather:fetch')->assertSuccessful();

        $this->assertFalse(Cache::has(WeatherController::RAIN_CACHE_KEY));
        $this->assertFalse(Cache::has(WeatherController::RAIN_MAP_CACHE_KEY));
    }
}
