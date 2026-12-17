<?php

namespace Tests\Feature;

use App\Console\Commands\FetchWeather;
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

    public function test_rate_limited_weather_fetch_returns_200_rate_limited(): void
    {
        config(['services.cron.secret' => 'test-cron-secret']);
        Artisan::shouldReceive('call')
            ->once()
            ->with('weather:fetch')
            ->andReturn(FetchWeather::RATE_LIMITED);

        $this->post('/cron/weather-fetch', [], [
            'Authorization' => 'Bearer test-cron-secret',
        ])
            ->assertOk()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('rate-limited');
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

    public function test_missing_or_empty_cron_secret_rejects_empty_bearer_value(): void
    {
        Artisan::shouldReceive('call')->never();

        foreach ([null, ''] as $configuredSecret) {
            config(['services.cron.secret' => $configuredSecret]);

            $this->post('/cron/weather-fetch', [], [
                'Authorization' => 'Bearer ',
            ])
                ->assertUnauthorized()
                ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
                ->assertContent('fail');
        }
    }

    public function test_weather_fetch_rejects_wake_cron_secret(): void
    {
        config([
            'services.cron.secret' => 'test-cron-secret',
            'services.cron.wake_secret' => 'test-wake-secret',
        ]);
        Artisan::shouldReceive('call')->never();

        $this->post('/cron/weather-fetch', [], [
            'Authorization' => 'Bearer test-wake-secret',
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
