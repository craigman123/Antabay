<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    {{-- SEO / sharing --}}
    <meta name="description" content="Antabay: flood estimates from stored hazard maps, flood history, and rainfall data.">
    <meta name="theme-color" content="#0e7490">
    <meta property="og:title" content="Antabay">
    <meta property="og:description" content="Flood estimation that works offline.">

    {{-- Tab icon --}}
    <link rel="icon" type="image/png" href="{{ asset('assets/image/tab_icon.png') }}">
    <link rel="apple-touch-icon" href="{{ asset('assets/image/tab_icon.png') }}">

    {{-- Fonts --}}
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600&display=swap" rel="stylesheet">

    {{-- Tab title (React pages can override it with <Head>) --}}
    <title inertia>{{ config('app.name', 'Antabay') }}</title>

    @viteReactRefresh
    @vite(['resources/jsx/main.tsx', "resources/jsx/pages/{$page['component']}.tsx"])
    @inertiaHead
</head>
<body>
    @inertia

    <noscript>Antabay needs JavaScript turned on to work.</noscript>
</body>
</html>