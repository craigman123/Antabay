<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;
use Illuminate\Support\Facades\Schema;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'main';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return array_merge(parent::share($request), [
            'auth' => [
                'user' => fn () => $request->user()
                    ? (function ($user) {
                        $shared = [
                            'id' => $user->id,
                            'name' => $user->name,
                            'email' => $user->email,
                            'created_at' => $user->created_at?->toISOString(),
                        ];

                        if (Schema::hasColumn('users', 'avatar')) {
                            $shared['avatar'] = $user->avatar;
                        }

                        return $shared;
                    })($request->user())
                    : null,
            ],
            'areas' => fn () => [
            ['name' => 'Mabolo',    'lat' => 10.3170, 'lng' => 123.9150, 'rainfall' => 42, 'risk' => 'medium'],
            ['name' => 'Guadalupe', 'lat' => 10.3270, 'lng' => 123.8960, 'rainfall' => 18, 'risk' => 'low'],
            ['name' => 'Talisay',   'lat' => 10.2447, 'lng' => 123.8494, 'rainfall' => 67, 'risk' => 'high'],
        ],
        ]);
    }
}
