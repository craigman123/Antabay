<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SaliChatTest extends TestCase
{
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
}
