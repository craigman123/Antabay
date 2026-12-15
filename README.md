# Antabay

A flood estimation app. Answers come from stored data (hazard maps, flood history, rainfall levels), not guesses. The mobile app works offline using area data downloaded earlier.

## How it fits together

| Part | Tool | Job |
|---|---|---|
| Web frontend | React + TypeScript via Inertia.js (`resources/js/`) | Pages and UI, rendered by React, served by Laravel |
| Mobile app | Flutter (planned, `mobile/`) | Shows the map and estimates, works offline, downloads area packs, receives alerts |
| Local storage | SQLite + local map tiles | Holds downloaded area packs on the phone |
| Backend and rain monitor | Laravel (this repo) on Render | API, rainfall checks, area status updates, alerts |
| Database and files | Supabase (Postgres + PostGIS, Storage) | Pack list, area status, device subscriptions, pack files |

## Requirements

- PHP 8.2 or newer, with the `pdo_pgsql` and `pgsql` extensions enabled
- Composer 2
- Node.js 22 (LTS) and npm
- A Supabase project (free plan is fine)
- Git
- Optional: Flutter SDK (for the mobile app)

## 1. Get the code

```bash
git clone https://github.com/craigman123/Antabay.git
cd Antabay
```

## 2.1 Allow these in C:/xampp/php/phpini
```bash 

extension=pgsql
extension=zip
extension=pgdo_sql
extension=openssl
extension=bmstring


```

## 2.2 Install dependencies

```bash
composer install
npm install
```

## 2.3 Install Map 360 Viewer
```bash
npm install mapillary-js
npm install leaflet.vectorgrid
```

If you cloned this repo, React, TypeScript, and Inertia are already listed in `package.json` and `composer.json`, so `npm install` and `composer install` are enough. Skip to step 3. Step 7 explains how they were set up, and how to do it on a fresh Laravel project.

## 3. Set up the environment file

```bash
copy .env.example .env      # Windows PowerShell
# cp .env.example .env      # macOS / Linux
php artisan key:generate
```

## 4. Set up Supabase

1. Create a project at supabase.com.
2. Go to **Database > Extensions**, search `postgis`, and enable it.
3. Click **Connect** and open the **Session pooler** tab. Do not use the Direct connection: it is IPv6-only and Render cannot reach it. Do not use the Transaction pooler (port 6543) either, because it conflicts with Laravel's prepared statements.
4. Copy the host, port, database, and user. If you forgot the password, use **Reset database password**.

## 5. Fill in `.env`

Make sure none of these lines start with `#`:

```env
APP_NAME=Antabay
APP_ENV=local
APP_DEBUG=true
APP_URL=http://localhost:8000

DB_CONNECTION=pgsql
DB_HOST=aws-0-<region>.pooler.supabase.com
DB_PORT=5432
DB_DATABASE=postgres
DB_USERNAME=postgres.<your-project-id>
DB_PASSWORD="<your-password>"
DB_SSLMODE=require
```

Never commit `.env`. It is already listed in `.gitignore`.

## 6. Create the tables

```bash
php artisan config:clear
php artisan migrate
```

Open Supabase > **Table Editor** (schema `public`). The tables should now be listed.

If you see `could not find driver`, enable `extension=pdo_pgsql` and `extension=pgsql` in `php.ini`, then restart the terminal.

If migrations run but Supabase stays empty, `.env` still has `DB_CONNECTION=sqlite`.

## 7. Set up React + TypeScript (Inertia)

Laravel serves one Blade file (`app.blade.php`) as a thin shell. Inertia.js passes the page name and data from a route to React, and React renders the page. No separate API is needed for page loads.

How a page loads:

1. `routes/web.php` calls `Inertia::render('Home', [...])`.
2. `@inertia` in `app.blade.php` prints an empty `<div id="app">` that holds the page name and props as JSON.
3. `@vite(...)` loads `resources/js/app.tsx` in the browser.
4. `app.tsx` reads that JSON, finds `resources/js/pages/Home.tsx`, and React renders it.

Follow these steps in order. Run every command from the project root.

### 7.1 Install the Inertia server package

```bash
composer require inertiajs/inertia-laravel
php artisan inertia:middleware
```

### 7.2 Register the Inertia middleware

Open `bootstrap/app.php` and add the middleware inside `withMiddleware`:

```php
->withMiddleware(function (Middleware $middleware): void {
    $middleware->web(append: [
        \App\Http\Middleware\HandleInertiaRequests::class,
    ]);
})
```

If you already have a `withMiddleware` block (for example with `trustProxies`), add the `web(append: ...)` call inside it instead of creating a second block.

The generated `app/Http/Middleware/HandleInertiaRequests.php` uses `app` as the root view by default, which matches `resources/views/app.blade.php`. Leave it as is.

### 7.3 Install React, Inertia, and TypeScript

```bash
npm install react react-dom @inertiajs/react
npm install -D typescript @types/react @types/react-dom @vitejs/plugin-react
```

### 7.4 Create `tsconfig.json` (project root)

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "lib": ["DOM", "DOM.Iterable", "ESNext"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "esModuleInterop": true,
    "types": ["vite/client"]
  },
  "include": ["resources/js/**/*.ts", "resources/js/**/*.tsx"]
}
```

### 7.5 Switch Vite to TypeScript and React

Rename `vite.config.js` to `vite.config.ts` and replace its contents. If your file already has other plugins (for example Tailwind), keep them in the `plugins` list.

```ts
import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    laravel({
      input: ['resources/css/app.css', 'resources/js/app.tsx'],
      refresh: true,
    }),
    react(),
  ],
});
```

### 7.6 Update the Blade root template

Edit `resources/views/app.blade.php`:

```blade
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" href="/assets/image/tab_icon.png" type="image/png">

    @viteReactRefresh
    @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
    @inertiaHead
</head>
<body>
    @inertia
</body>
</html>
```

Notes:

- `@viteReactRefresh` must come before `@vite`.
- The favicon path starts at `/assets/...`, not `/public/assets/...`, because `public/` is the web root.
- Keep the folder name `pages` in lowercase everywhere. On Linux and Docker, `Pages` and `pages` are different folders.

### 7.7 Create the React entry file

Create `resources/js/app.tsx`:

```tsx
import '../css/app.css';
import { createRoot } from 'react-dom/client';
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';

createInertiaApp({
  title: (title) => (title ? `${title} - Antabay` : 'Antabay'),
  resolve: (name) =>
    resolvePageComponent(
      `./pages/${name}.tsx`,
      import.meta.glob('./pages/**/*.tsx'),
    ),
  setup({ el, App, props }) {
    createRoot(el).render(<App {...props} />);
  },
  progress: { color: '#0e7490' },
});
```

If you used `app.js` before, delete it so only `app.tsx` remains.

### 7.8 Create your first page

Create `resources/js/pages/Home.tsx`. The file name must match the name in the route (`'Home'`).

```tsx
type HomeProps = {
  appName: string;
};

export default function Home({ appName }: HomeProps) {
  return (
    <main>
      <h1>Welcome to {appName}</h1>
    </main>
  );
}
```

### 7.9 Point the route to the page

In `routes/web.php`:

```php
<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', fn () => Inertia::render('Home', [
    'appName' => config('app.name'),
]));
```

### 7.10 Add scripts to `package.json`

Make sure the `scripts` section contains:

```json
"scripts": {
  "dev": "vite",
  "build": "vite build",
  "typecheck": "tsc --noEmit"
}
```

Run `npm run typecheck` before you commit to catch TypeScript errors. The `build` script does not run it, so a type error will not block a Render deploy.

### 7.11 Moving old Blade HTML into React

Paste the old HTML into the `return (...)` of a `.tsx` page, then convert it to JSX:

| Blade / HTML | React (TSX) |
|---|---|
| `class="..."` | `className="..."` |
| `for="..."` | `htmlFor="..."` |
| `<img>`, `<input>`, `<br>` | `<img />`, `<input />`, `<br />` |
| `style="color: red"` | `style={{ color: 'red' }}` |
| `{{ $name }}` | `{name}` (passed as a prop) |
| `@foreach ($items as $item)` | `{items.map((item) => (...))}` |
| `@if ($x)` | `{x && (...)}` |
| Image in `public/assets/image/a.png` | `src="/assets/image/a.png"` |

### 7.12 Adding more pages

1. Create `resources/js/pages/Map.tsx` with a default exported component.
2. Add a route: `Route::get('/map', fn () => Inertia::render('Map'));`
3. For navigation without a full page reload, use the Inertia `Link`:

```tsx
import { Link } from '@inertiajs/react';

<Link href="/map">Open map</Link>
```

## 8. Run it locally

Use two terminals:

```bash
php artisan serve
```

```bash
npm run dev
```

Open http://localhost:8000. Keep `npm run dev` running while you work, so React changes appear instantly.

## 9. Deploy to Render (Docker)

Render builds the image from the `Dockerfile` in the project root, so Docker Desktop is not needed on your PC. The Dockerfile runs `npm ci` and `npm run build`, which compiles the React and TypeScript code into `public/build`.

1. Run `npm run build` locally once to confirm it passes.
2. Commit and push to GitHub. Make sure `package-lock.json` is committed, because the build runs `npm ci`.
3. In Render, create a **New Web Service** and connect this repo.
4. Set:
   - Language: **Docker**
   - Branch: `master`
   - Instance type: Free
   - Health Check Path: `/up`
5. Add these environment variables:

| Variable | Value |
|---|---|
| `APP_ENV` | `production` |
| `APP_DEBUG` | `false` |
| `APP_KEY` | output of `php artisan key:generate --show` (use a new key, not your local one) |
| `APP_URL` | `https://<your-service>.onrender.com` |
| `LOG_CHANNEL` | `stderr` |
| `DB_CONNECTION` | `pgsql` |
| `DB_HOST` | Supabase session pooler host |
| `DB_PORT` | `5432` |
| `DB_DATABASE` | `postgres` |
| `DB_USERNAME` | `postgres.<your-project-id>` |
| `DB_PASSWORD` | your database password |
| `DB_SSLMODE` | `require` |
| `RUN_MIGRATIONS` | `true` (set `false` to skip migrations on start) |

6. Click **Deploy web service**, then open `https://<your-service>.onrender.com/up`. It should return OK.

Free Render services sleep after inactivity, so the first request after a pause can take 50 seconds or more.

## 10. Mobile app (planned)

```bash
flutter doctor
flutter create mobile
cd mobile
flutter pub add supabase_flutter sqflite
flutter run
```

## 11. Local AI model (Ollama + Qwen3)

Antabay uses a small local model to pull structured data (JSON) out of rainfall and flood reports, such as PAGASA bulletins. It runs on your own PC, not on Render's free tier, which does not have enough memory for it.

| Item | Value |
|---|---|
| Runtime | Ollama |
| Model | `qwen3:4b-instruct-2507-q4_K_M` |
| Download size | about 2.5 GB |
| Free disk space | at least 5 GB recommended |
| RAM | 8 GB or more (16 GB is comfortable) |
| License | Apache 2.0 |

### 11.1 Install Ollama (Windows)

Open PowerShell and run:

```powershell
irm https://ollama.com/install.ps1 | iex
```

Or download the installer from ollama.com. Ollama keeps running in the background after it installs. If `ollama` is not recognized, close the terminal and open a new one.

### 11.2 Download the model

```powershell
ollama pull qwen3:4b-instruct-2507-q4_K_M
```

The last line should say `success`. If the tag is not found, open ollama.com/library/qwen3, click **View all** under the tags, and copy the tag that contains `4b-instruct-2507`.

Do not use plain `qwen3:4b`. That is the slower "thinking" version.

### 11.3 Test it

```powershell
ollama run qwen3:4b-instruct-2507-q4_K_M
```

Type a short message such as `hi`. Type `/bye` or press Ctrl+D to exit.

### 11.4 Call it from code

Ollama serves a local API at `http://localhost:11434`. To force valid JSON, pass a schema in the `format` field:

```bash
curl http://localhost:11434/api/chat -d '{
  "model": "qwen3:4b-instruct-2507-q4_K_M",
  "stream": false,
  "messages": [
    { "role": "user", "content": "Extract the province and rainfall level: ..." }
  ],
  "format": {
    "type": "object",
    "properties": {
      "province": { "type": "string" },
      "rainfall_level": { "type": "string" }
    },
    "required": ["province", "rainfall_level"]
  }
}'
```

### 11.5 Limits

- Use it to extract data from reports. It is weak in Cebuano and Filipino, so do not rely on it for translated explanations.
- It cannot run on Render's free tier. Your Laravel app on Render cannot reach `localhost:11434` on your PC. It works when Laravel runs locally, or if the model is moved to a bigger server later.
- Even with a schema, check the extracted values before saving them to Supabase.

### 11.6 Manage models

```powershell
ollama list                                    # show installed models
ollama rm qwen3:4b-instruct-2507-q4_K_M        # delete a model to free space
```

## Project layout

```
app/                       Laravel application code
app/Http/Middleware/       HandleInertiaRequests.php (Inertia middleware)
database/migrations/       Table definitions
docker/                    entrypoint.sh and php.ini used by the Dockerfile
public/assets/image/       Static images (tab_icon.png)
resources/css/app.css      Global styles
resources/js/app.tsx       React + Inertia entry point
resources/js/pages/        React pages (Home.tsx, ...), names match Inertia::render()
resources/views/app.blade.php  Root Blade template (loads Vite and @inertia)
routes/web.php             Routes that render Inertia pages
tsconfig.json              TypeScript settings
vite.config.ts             Vite + Laravel + React plugin config
Dockerfile                 Production image (root folder, exact name)
.dockerignore              Keeps .env, vendor, and node_modules out of the image
mobile/                    Flutter app (planned)
```

## Troubleshooting

| Problem | Fix |
|---|---|
| `composer install` says no `composer.json` | You are in the wrong folder. `cd` into the project root. |
| Supabase Table Editor is empty after migrate | `.env` still uses SQLite. Set `DB_CONNECTION=pgsql` and run `php artisan config:clear`. |
| Render build fails: `package-lock.json: not found` | Run `npm install`, commit `package-lock.json`, and push. |
| Container crashes with `exec format error` or `bad interpreter` | Change `docker/entrypoint.sh` line endings from CRLF to LF. |
| Links use `http://` on Render | Add `$middleware->trustProxies(at: '*');` in `bootstrap/app.php`. |
| Blank white page | Open the browser console. Usually the page file is missing or the name does not match `Inertia::render('Home')`. Check `resources/js/pages/Home.tsx` (lowercase `pages`). |
| `Page not found: ./pages/Home.tsx` | The folder name or file name case is wrong. On Linux and Docker it is case-sensitive. |
| `Vite manifest not found` or `Unable to locate file in Vite manifest` | Run `npm run dev` locally, or `npm run build` for production. Check that `@vite(...)` in `app.blade.php` points to `resources/js/app.tsx`. |
| `Cannot find module 'react'` or missing type errors | Run `npm install` again and confirm `react`, `react-dom`, `@types/react`, and `@types/react-dom` are in `package.json`. |
| `@vitejs/plugin-react` not found when starting Vite | Run `npm install -D @vitejs/plugin-react`. |
| Page props are `undefined` | The prop name in `Inertia::render('Home', ['appName' => ...])` must match the prop in `Home.tsx`. |
| Changes in React do not appear | Make sure `npm run dev` is running, then hard refresh with Ctrl+F5. |
| 419 error on form submit | Inertia sends the CSRF token automatically. Make sure the page is loaded through Inertia and not a plain Blade form. |
| Favicon does not show | Use `/assets/image/tab_icon.png` (not `/public/...`) and hard refresh. |

## License

Built on Laravel, which is open-sourced software licensed under the [MIT license](https://opensource.org/licenses/MIT).