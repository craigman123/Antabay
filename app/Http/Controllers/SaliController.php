<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class SaliController extends Controller
{
    public function chat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'messages' => ['required', 'array', 'between:1,10'],
            'messages.*.role' => ['required', 'string', 'in:user,assistant'],
            'messages.*.content' => ['required', 'string', 'max:1000'],
        ]);

        $url = rtrim((string) config('services.ollama.url'), '/');
        $model = (string) config('services.ollama.model');

        try {
            $response = Http::timeout(120)->post($url.'/api/chat', [
                'model' => $model,
                'messages' => $validated['messages'],
                'stream' => false,
            ]);

            if (! $response->successful()) {
                Log::warning('Ollama chat request failed', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                return $this->offlineResponse();
            }

            $reply = data_get($response->json(), 'message.content');

            if (! is_string($reply) || $reply === '') {
                Log::warning('Ollama chat response did not contain a reply', [
                    'body' => $response->body(),
                ]);

                return $this->offlineResponse();
            }

            return response()->json(['reply' => $reply]);
        } catch (Throwable $exception) {
            Log::warning('Unable to reach Ollama', [
                'exception' => $exception,
            ]);

            return $this->offlineResponse();
        }
    }

    private function offlineResponse(): JsonResponse
    {
        return response()->json([
            'message' => 'Sali is offline. For emergencies, call 911.',
        ], 503);
    }
}
