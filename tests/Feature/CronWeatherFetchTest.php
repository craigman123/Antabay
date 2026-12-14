<?php

namespace Tests\Feature;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class CronWeatherFetchTest extends TestCase
{
    public function test_successful_weather_fetch_returns_ok(): void
    {
        config(['services.cron.secret' => 'test-cron-secret']);
        Artisan::shouldReceive('call')
            ->once()
            ->with('weather:fetch')
            ->andReturn(Command::SUCCESS);

        $this->postJson('/api/cron/weather-fetch', [], [
            'Authorization' => 'Bearer test-cron-secret',
        ])
            ->assertOk()
            ->assertExactJson(['status' => 'ok']);
    }

    public function test_failed_weather_fetch_returns_503(): void
    {
        config(['services.cron.secret' => 'test-cron-secret']);
        Artisan::shouldReceive('call')
            ->once()
            ->with('weather:fetch')
            ->andReturn(Command::FAILURE);

        $this->postJson('/api/cron/weather-fetch', [], [
            'Authorization' => 'Bearer test-cron-secret',
        ])
            ->assertStatus(503)
            ->assertExactJson(['status' => 'error']);
    }

    public function test_missing_or_wrong_bearer_token_returns_401(): void
    {
        config(['services.cron.secret' => 'test-cron-secret']);
        Artisan::shouldReceive('call')->never();

        $this->postJson('/api/cron/weather-fetch')
            ->assertUnauthorized()
            ->assertExactJson(['message' => 'Unauthorized']);

        $this->postJson('/api/cron/weather-fetch', [], [
            'Authorization' => 'Bearer wrong-secret',
        ])
            ->assertUnauthorized()
            ->assertExactJson(['message' => 'Unauthorized']);
    }

    public function test_empty_cron_secret_returns_401(): void
    {
        config(['services.cron.secret' => '']);
        Artisan::shouldReceive('call')->never();

        $this->postJson('/api/cron/weather-fetch', [], [
            'Authorization' => 'Bearer test-cron-secret',
        ])
            ->assertUnauthorized()
            ->assertExactJson(['message' => 'Unauthorized']);
    }
}
