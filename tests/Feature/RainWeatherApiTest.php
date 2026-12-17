<?php

namespace Tests\Feature;

use App\Models\RainHour;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RainWeatherApiTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    public function test_fresh_rain_response_includes_current_and_next_hours(): void
    {
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-15 14:00:00', 'Asia/Manila'));
        $fetchedAt = CarbonImmutable::now('UTC');

        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15 14:00:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => 1.25,
            'probability_percent' => 40,
            'fetched_at' => $fetchedAt,
        ]);
        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15 15:00:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => 3.5,
            'probability_percent' => 55,
            'fetched_at' => $fetchedAt,
        ]);

        $this->getJson('/api/weather/rain')
            ->assertOk()
            ->assertJson([
                'status' => 'fresh',
                'source' => 'Open-Meteo',
                'current' => [
                    'precipitation_mm' => 1.25,
                ],
            ])
            ->assertJsonCount(1, 'next_12_hours');
    }

    public function test_stale_rain_response_is_marked_stale(): void
    {
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-15 14:00:00', 'Asia/Manila'));
        $fetchedAt = CarbonImmutable::now('UTC')->subMinutes(31);

        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15 13:00:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => 0.2,
            'probability_percent' => 20,
            'fetched_at' => $fetchedAt,
        ]);

        $this->getJson('/api/weather/rain')
            ->assertOk()
            ->assertJsonPath('status', 'stale');
    }

    public function test_no_data_response_returns_no_numbers(): void
    {
        $this->getJson('/api/weather/rain')
            ->assertOk()
            ->assertExactJson([
                'current' => null,
                'next_12_hours' => [],
                'fetched_at' => null,
                'source' => 'Open-Meteo',
                'status' => 'no_data',
            ]);
    }

    public function test_rain_map_returns_all_configured_areas(): void
    {
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-15 14:00:00', 'Asia/Manila'));
        $fetchedAt = CarbonImmutable::now('UTC');

        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15 14:00:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => 2.5,
            'probability_percent' => 60,
            'fetched_at' => $fetchedAt,
        ]);
        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15 15:00:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => 5,
            'probability_percent' => 70,
            'fetched_at' => $fetchedAt,
        ]);

        $this->getJson('/api/weather/rain-map')
            ->assertOk()
            ->assertJsonCount(7, 'areas')
            ->assertJsonPath('areas.0.name', 'Cebu City')
            ->assertJsonPath('areas.0.current_mm', 2.5)
            ->assertJsonPath('areas.0.level', 'moderate')
            ->assertJsonPath('areas.0.next_3_hours.max_mm', 5)
            ->assertJsonPath('areas.0.next_3_hours.max_chance_percent', 70)
            ->assertJsonPath('areas.1.status', 'no_data')
            ->assertJsonPath('areas.1.current_mm', null);
    }

    public function test_null_values_remain_null_and_level_is_unknown(): void
    {
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-15 14:00:00', 'Asia/Manila'));
        $fetchedAt = CarbonImmutable::now('UTC');

        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15 14:00:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => null,
            'probability_percent' => null,
            'fetched_at' => $fetchedAt,
        ]);
        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15 15:00:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => null,
            'probability_percent' => null,
            'fetched_at' => $fetchedAt,
        ]);

        $this->getJson('/api/weather/rain')
            ->assertOk()
            ->assertJsonPath('current.precipitation_mm', null)
            ->assertJsonPath('next_12_hours.0.level', 'unknown');
    }

    public function test_rain_and_rain_map_responses_are_cached_for_five_minutes(): void
    {
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-15 14:00:00', 'Asia/Manila'));
        $fetchedAt = CarbonImmutable::now('UTC');

        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15 14:00:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => 1.5,
            'probability_percent' => 50,
            'fetched_at' => $fetchedAt,
        ]);

        $this->getJson('/api/weather/rain')
            ->assertOk()
            ->assertJsonPath('current.precipitation_mm', 1.5);

        $this->getJson('/api/weather/rain-map')
            ->assertOk()
            ->assertJsonPath('areas.0.current_mm', 1.5);

        RainHour::query()->where('area', 'Cebu City')->update(['precipitation_mm' => 9.0]);

        $this->getJson('/api/weather/rain')
            ->assertOk()
            ->assertJsonPath('current.precipitation_mm', 1.5);

        $this->getJson('/api/weather/rain-map')
            ->assertOk()
            ->assertJsonPath('areas.0.current_mm', 1.5);

        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-15 14:06:00', 'Asia/Manila'));

        $this->getJson('/api/weather/rain')
            ->assertOk()
            ->assertJsonPath('current.precipitation_mm', 9);

        $this->getJson('/api/weather/rain-map')
            ->assertOk()
            ->assertJsonPath('areas.0.current_mm', 9);
    }
}
