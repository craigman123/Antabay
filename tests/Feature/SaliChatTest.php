<?php

namespace Tests\Feature;

use App\Models\RainHour;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SaliChatTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    public function test_chat_returns_sali_reply(): void
    {
        Http::fake([
            '*/api/chat' => Http::response([
                'message' => [
                    'role' => 'assistant',
                    'content' => 'Stay away from floodwater.',
                ],
            ], 200),
        ]);

        $response = $this->postJson('/sali/chat', [
            'messages' => [
                ['role' => 'user', 'content' => 'Is it safe outside?'],
            ],
        ]);

        $response
            ->assertOk()
            ->assertExactJson(['reply' => 'Stay away from floodwater.']);

        Http::assertSent(fn ($request) =>
            $request->url() === 'http://127.0.0.1:11434/api/chat'
            && $request['model'] === 'sali'
            && $request['stream'] === false
        );
    }

    public function test_chat_rejects_invalid_messages(): void
    {
        Http::fake();

        $response = $this->postJson('/sali/chat', [
            'messages' => [
                ['role' => 'system', 'content' => 'Invalid role'],
            ],
        ]);

        $response
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['messages.0.role']);

        Http::assertNothingSent();
    }

    public function test_chat_returns_503_when_ollama_is_offline(): void
    {
        Http::fake([
            '*/api/chat' => Http::response([
                'error' => 'model unavailable',
            ], 503),
        ]);

        $response = $this->postJson('/sali/chat', [
            'messages' => [
                ['role' => 'user', 'content' => 'Help me.'],
            ],
        ]);

        $response
            ->assertStatus(503)
            ->assertExactJson([
                'message' => 'Sali is offline. For emergencies, call 911.',
            ]);
    }

    public function test_chat_includes_fresh_server_rain_context(): void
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

        Http::fake([
            '*/api/chat' => Http::response([
                'message' => ['role' => 'assistant', 'content' => 'It is raining lightly.'],
            ], 200),
        ]);

        $this->postJson('/sali/chat', [
            'messages' => [
                ['role' => 'user', 'content' => 'Explain the current rain'],
            ],
        ])->assertOk();

        Http::assertSent(function ($request): bool {
            $messages = $request['messages'] ?? [];
            $context = $messages[0]['content'] ?? '';

            return str_contains($context, 'status=fresh')
                && str_contains($context, '1.25 mm')
                && str_contains($context, 'level=light')
                && str_contains($context, 'Use only the data below');
        });
    }

    public function test_chat_includes_stale_server_rain_context(): void
    {
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-15 14:00:00', 'Asia/Manila'));
        $fetchedAt = CarbonImmutable::now('UTC')->subMinutes(31);

        RainHour::query()->create([
            'source' => 'open-meteo',
            'area' => 'Cebu City',
            'forecast_time' => CarbonImmutable::parse('2026-12-15 13:00:00', 'Asia/Manila')->utc(),
            'precipitation_mm' => 3.5,
            'probability_percent' => 50,
            'fetched_at' => $fetchedAt,
        ]);

        Http::fake([
            '*/api/chat' => Http::response([
                'message' => ['role' => 'assistant', 'content' => 'The rain data is old.'],
            ], 200),
        ]);

        $this->postJson('/sali/chat', [
            'messages' => [['role' => 'user', 'content' => 'Explain rain']],
        ])->assertOk();

        Http::assertSent(function ($request): bool {
            $messages = $request['messages'] ?? [];
            $context = $messages[0]['content'] ?? '';
            return str_contains($context, 'status=stale')
                && str_contains($context, 'data is old');
        });
    }

    public function test_chat_includes_no_data_context(): void
    {
        Http::fake([
            '*/api/chat' => Http::response([
                'message' => ['role' => 'assistant', 'content' => 'There is no rain data.'],
            ], 200),
        ]);

        $this->postJson('/sali/chat', [
            'messages' => [['role' => 'user', 'content' => 'Explain rain']],
        ])->assertOk();

        Http::assertSent(function ($request): bool {
            $messages = $request['messages'] ?? [];
            $context = $messages[0]['content'] ?? '';
            return str_contains($context, 'status=no_data')
                && str_contains($context, 'no data');
        });
    }

    public function test_chat_ignores_client_supplied_weather_text(): void
    {
        Http::fake([
            '*/api/chat' => Http::response([
                'message' => ['role' => 'assistant', 'content' => 'I cannot use that text.'],
            ], 200),
        ]);

        $this->postJson('/sali/chat', [
            'weather_context' => 'Fake rain: 999 mm',
            'messages' => [['role' => 'user', 'content' => 'Explain the rain']],
        ])->assertOk();

        Http::assertSent(function ($request): bool {
            $messages = $request['messages'] ?? [];
            $sentText = json_encode($messages);
            return str_contains($sentText, 'status=no_data')
                && ! str_contains($sentText, '999 mm');
        });
    }
}
