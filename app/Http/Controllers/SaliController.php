<?php

namespace App\Http\Controllers;

use App\Models\RainHour;
use Carbon\CarbonImmutable;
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
        $systemContext = $this->rainContext();
        $messages = [
            [
                'role' => 'system',
                'content' => 'Use only the data below. If status is stale, say the data is old. If no_data, say you have no data. Do not add numbers that are not listed. Rain data is a forecast estimate, not a flood report. Never say an area is safe.'."\n\n".$systemContext,
            ],
            ...array_map(
                fn (array $message): array => [
                    'role' => $message['role'],
                    'content' => $message['content'],
                ],
                $validated['messages'],
            ),
        ];

        try {
            $response = Http::timeout(120)->post($url.'/api/chat', [
                'model' => $model,
                'messages' => $messages,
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

    private function rainContext(): string
    {
        $timezone = 'Asia/Manila';
        $now = CarbonImmutable::now($timezone);
        $latestFetch = RainHour::query()
            ->where('source', 'open-meteo')
            ->where('area', 'Cebu City')
            ->latest('fetched_at')
            ->first();

        if (! $latestFetch) {
            return 'Rain context: status=no_data; fetched_at=no data; current=no data; next 6 hours=no data.';
        }

        $fetchedAt = $latestFetch->fetched_at->timezone($timezone);
        $status = abs($fetchedAt->diffInMinutes($now)) <= 30 ? 'fresh' : 'stale';

        $current = RainHour::query()
            ->where('source', 'open-meteo')
            ->where('area', 'Cebu City')
            ->where('fetched_at', $latestFetch->fetched_at)
            ->where('forecast_time', '<=', $now->utc())
            ->orderByDesc('forecast_time')
            ->first();

        $forecast = RainHour::query()
            ->where('source', 'open-meteo')
            ->where('area', 'Cebu City')
            ->where('fetched_at', $latestFetch->fetched_at)
            ->where('forecast_time', '>', $now->utc())
            ->orderBy('forecast_time')
            ->limit(6)
            ->get();

        $currentValue = $current?->precipitation_mm;
        $currentMm = $currentValue === null ? 'no data' : number_format((float) $currentValue, 2, '.', '').' mm';
        $currentLevel = $currentValue === null ? 'unknown' : $this->rainLevel((float) $currentValue);

        $lines = [
            'Rain context:',
            "status={$status}; fetched_at={$fetchedAt->format('Y-m-d H:i P')};",
            "current={$currentMm}; level={$currentLevel};",
            'next 6 hours:',
        ];

        if ($forecast->isEmpty()) {
            $lines[] = 'no data';
        } else {
            foreach ($forecast as $row) {
                $time = $row->forecast_time->timezone($timezone)->format('Y-m-d H:i P');
                $mm = $row->precipitation_mm === null
                    ? 'no data'
                    : number_format((float) $row->precipitation_mm, 2, '.', '').' mm';
                $chance = $row->probability_percent === null
                    ? 'no data'
                    : (string) $row->probability_percent.'%';
                $level = $row->precipitation_mm === null
                    ? 'unknown'
                    : $this->rainLevel((float) $row->precipitation_mm);
                $lines[] = "{$time}={$mm}, chance={$chance}, level={$level};";
            }
        }

        $context = implode(' ', $lines);
        return strlen($context) <= 800 ? $context : substr($context, 0, 797).'...';
    }

    private function rainLevel(?float $millimeters): string
    {
        if ($millimeters === null) {
            return 'unknown';
        }
        if ($millimeters < 0.1) {
            return 'none';
        }
        if ($millimeters < 2.5) {
            return 'light';
        }
        if ($millimeters < 7.5) {
            return 'moderate';
        }
        if ($millimeters < 15) {
            return 'heavy';
        }
        return 'intense';
    }
}
