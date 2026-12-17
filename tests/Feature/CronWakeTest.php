<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CronWakeTest extends TestCase
{
    public function test_get_wake_with_valid_bearer_returns_200_without_db_or_http(): void
    {
        config(['services.cron.wake_secret' => 'test-wake-secret']);
        Http::fake();
        Artisan::shouldReceive('call')->never();
        DB::enableQueryLog();
        DB::flushQueryLog();

        $this->get('/cron/wake', [
            'Authorization' => 'Bearer test-wake-secret',
        ])
            ->assertOk()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('awake');

        Http::assertNothingSent();
        $this->assertSame([], DB::getQueryLog());
    }

    public function test_get_wake_with_missing_or_wrong_bearer_returns_401(): void
    {
        config(['services.cron.wake_secret' => 'test-wake-secret']);
        Http::fake();

        $this->get('/cron/wake')
            ->assertUnauthorized()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('fail');

        $this->get('/cron/wake', [
            'Authorization' => 'Bearer wrong-secret',
        ])
            ->assertUnauthorized()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('fail');

        Http::assertNothingSent();
    }

    public function test_get_wake_with_empty_secret_returns_401(): void
    {
        config(['services.cron.wake_secret' => '']);

        $this->get('/cron/wake', [
            'Authorization' => 'Bearer test-wake-secret',
        ])
            ->assertUnauthorized()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('fail');
    }

    public function test_get_wake_missing_or_empty_secret_rejects_empty_bearer_value(): void
    {
        foreach ([null, ''] as $configuredSecret) {
            config(['services.cron.wake_secret' => $configuredSecret]);

            $this->get('/cron/wake', [
                'Authorization' => 'Bearer ',
            ])
                ->assertUnauthorized()
                ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
                ->assertContent('fail');
        }
    }

    public function test_get_wake_rejects_weather_fetch_cron_secret(): void
    {
        config([
            'services.cron.secret' => 'test-cron-secret',
            'services.cron.wake_secret' => 'test-wake-secret',
        ]);

        $this->get('/cron/wake', [
            'Authorization' => 'Bearer test-cron-secret',
        ])
            ->assertUnauthorized()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('fail');
    }

    public function test_get_wake_throttle_limit_returns_plain_text_429(): void
    {
        config(['services.cron.wake_secret' => 'test-wake-secret']);

        for ($attempt = 0; $attempt < 6; $attempt++) {
            $this->get('/cron/wake', [
                'Authorization' => 'Bearer test-wake-secret',
            ])
                ->assertOk()
                ->assertContent('awake');
        }

        $this->get('/cron/wake', [
            'Authorization' => 'Bearer test-wake-secret',
        ])
            ->assertStatus(429)
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent('fail');
    }
}
