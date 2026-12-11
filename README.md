# Antabay

A flood estimation app. Answers come from stored data (hazard maps, flood history, rainfall levels), not guesses. The mobile app works offline using area data downloaded earlier.

## How it fits together

| Part | Tool | Job |
|---|---|---|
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

## 2. Install dependencies

```bash
composer install
npm install
```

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

## 7. Run it locally

```bash
php artisan serve
npm run dev
```

Open http://localhost:8000.

## 8. Deploy to Render (Docker)

Render builds the image from the `Dockerfile` in the project root, so Docker Desktop is not needed on your PC.

1. Commit and push to GitHub. Make sure `package-lock.json` is committed, because the build runs `npm ci`.
2. In Render, create a **New Web Service** and connect this repo.
3. Set:
   - Language: **Docker**
   - Branch: `master`
   - Instance type: Free
   - Health Check Path: `/up`
4. Add these environment variables:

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

5. Click **Deploy web service**, then open `https://<your-service>.onrender.com/up`. It should return OK.

Free Render services sleep after inactivity, so the first request after a pause can take 50 seconds or more.

## 9. Mobile app (planned)

```bash
flutter doctor
flutter create mobile
cd mobile
flutter pub add supabase_flutter sqflite
flutter run
```

## Project layout

```
app/                 Laravel application code
database/migrations/ Table definitions
docker/              entrypoint.sh and php.ini used by the Dockerfile
Dockerfile           Production image (root folder, exact name)
.dockerignore        Keeps .env, vendor, and node_modules out of the image
mobile/              Flutter app (planned)
```

## Troubleshooting

| Problem | Fix |
|---|---|
| `composer install` says no `composer.json` | You are in the wrong folder. `cd` into the project root. |
| Supabase Table Editor is empty after migrate | `.env` still uses SQLite. Set `DB_CONNECTION=pgsql` and run `php artisan config:clear`. |
| Render build fails: `package-lock.json: not found` | Run `npm install`, commit `package-lock.json`, and push. |
| Container crashes with `exec format error` or `bad interpreter` | Change `docker/entrypoint.sh` line endings from CRLF to LF. |
| Links use `http://` on Render | Add `$middleware->trustProxies(at: '*');` in `bootstrap/app.php`. |

## License

Built on Laravel, which is open-sourced software licensed under the [MIT license](https://opensource.org/licenses/MIT).