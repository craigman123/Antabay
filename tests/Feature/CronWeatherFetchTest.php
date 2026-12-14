<?php

namespace Tests\Feature;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Tests\TestCase;

class CronWeatherFetchTest extends TestCase
{
    public function test_post_without_csrf_token_with_valid_bearer_returns_200(): void
    {
        config(['services.cron.secret' => 'test-cron-secret']);
        Artisan::shouldReceive('call')
            ->once()
            ->with('weather:fetch')
            ->andReturn(Command::SUCCESS);

        $this->post('/cron/weather-fetch', [], [
            'Authorization' => 'Bearer test-cron-secret',
        ])
            ->assertOk()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('ok');
    }

    public function test_failed_weather_fetch_returns_503(): void
    {
        config(['services.cron.secret' => 'test-cron-secret']);
        Artisan::shouldReceive('call')
            ->once()
            ->with('weather:fetch')
            ->andReturn(Command::FAILURE);

        $this->post('/cron/weather-fetch', [], [
            'Authorization' => 'Bearer test-cron-secret',
        ])
            ->assertStatus(503)
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('fail');
    }

    public function test_missing_bearer_token_returns_401(): void
    {
        config(['services.cron.secret' => 'test-cron-secret']);
        Artisan::shouldReceive('call')->never();

        $this->post('/cron/weather-fetch')
            ->assertUnauthorized()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('fail');
    }

    public function test_empty_cron_secret_returns_401(): void
    {
        config(['services.cron.secret' => '']);
        Artisan::shouldReceive('call')->never();

        $this->post('/cron/weather-fetch', [], [
            'Authorization' => 'Bearer test-cron-secret',
        ])
            ->assertUnauthorized()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('fail');
    }

    public function test_throttle_limit_returns_plain_text_429(): void
    {
        config(['services.cron.secret' => 'test-cron-secret']);
        Artisan::shouldReceive('call')
            ->times(6)
            ->with('weather:fetch')
            ->andReturn(Command::SUCCESS);

        for ($attempt = 0; $attempt < 6; $attempt++) {
            $this->post('/cron/weather-fetch', [], [
                'Authorization' => 'Bearer test-cron-secret',
            ])
                ->assertOk()
                ->assertContent('ok');
        }

        $this->post('/cron/weather-fetch', [], [
            'Authorization' => 'Bearer test-cron-secret',
        ])
            ->assertStatus(429)
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('fail');
    }
}
