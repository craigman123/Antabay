<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    @viteReactRefresh
    @vite(['resources/jsx/app.tsx', "resources/jsx/pages/{$page['component']}.tsx"])
    @inertiaHead
    <link rel="icon" href="/public/assets/image/tab_icon.png" type="image/x-icon">
</head>
<body>
    @inertia
</body>
</html>