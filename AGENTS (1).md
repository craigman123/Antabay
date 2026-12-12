# AGENTS.md

Instructions for AI coding agents (Claude Code, Copilot, Cursor, and similar) working on Antabay. Read this file and `DESIGN.md` before changing anything. `README.md` has the full setup guide.

## Project

Antabay is a flood estimation app. Answers come from stored data (hazard maps, flood history, rainfall levels), not guesses. The mobile app works offline using area data downloaded earlier. The project is software only, with no hardware.

| Part | Tool | Location |
|---|---|---|
| Web frontend | React + TypeScript via Inertia.js | `resources/js/` |
| Backend and rain monitor | Laravel (PHP 8.2+) on Render | `app/`, `routes/`, `database/` |
| Database and files | Supabase (Postgres + PostGIS, Storage) | remote |
| Mobile app (planned) | Flutter, SQLite, local map tiles | `mobile/` |
| Local AI model | Ollama + `qwen3:4b-instruct-2507-q4_K_M` | runs on the developer PC |

## Commands

Run all commands from the project root.

```bash
composer install            # PHP dependencies
npm install                 # JS dependencies
php artisan serve           # backend at http://localhost:8000
npm run dev                 # Vite dev server (keep running)
npm run typecheck           # TypeScript check (run before every commit)
npm run build               # production build (must pass before deploy)
php artisan migrate         # run migrations
php artisan config:clear    # after changing .env
php artisan test            # run tests
```

Windows PowerShell is the default shell. Use `copy` instead of `cp`, and `curl.exe` instead of `curl`.

## Project layout

```
app/                         Laravel application code
app/Http/Middleware/         HandleInertiaRequests.php
database/migrations/         Table definitions
docker/                      entrypoint.sh and php.ini for the Dockerfile
public/assets/image/         Static images
resources/css/app.css        Global styles and design tokens
resources/js/app.tsx         React + Inertia entry point
resources/js/pages/          React pages, names match Inertia::render()
resources/views/app.blade.php  Root Blade template
routes/web.php               Routes that render Inertia pages
DESIGN.md                    Visual design rules (glassmorphism, cyan)
```

## Code rules

### Frontend

- Use React function components in TypeScript (`.tsx`). Do not add plain `.js` or `.jsx` files.
- Pages live in `resources/js/pages/`. The folder name is lowercase `pages`. The file name must match the name in `Inertia::render('Name')`. Linux and Docker are case-sensitive.
- Use the Inertia `Link` for navigation between pages, not a plain `<a>`.
- Type every page's props (`type HomeProps = { ... }`). Do not use `any`.
- Do not use Blade for page content. `app.blade.php` is only the shell.
- Static images are referenced as `/assets/image/name.png`, not `/public/assets/...`.

### Styling

- Follow `DESIGN.md` exactly: glassmorphism surfaces, cyan palette, the three glass levels, and the status colors for flood risk only.
- Use the CSS variables from `resources/css/app.css`. Do not hardcode hex colors, blur values, or radii in components.
- Every glass surface needs the no-blur and reduced-transparency fallbacks.
- Support light and dark mode, and reduced motion.
- Flood risk is always shown with a label or icon, never color alone.

### Backend

- Follow existing Laravel conventions: Eloquent models, form requests for validation, controllers kept thin, logic in services.
- Add a migration for every schema change. Never edit a migration that has already run in Supabase. Create a new one.
- Use PostGIS functions for spatial queries rather than computing geometry in PHP.
- The Supabase connection must use the **Session pooler** on port 5432. Do not switch to the Direct connection (IPv6 only, Render cannot reach it) or the Transaction pooler (port 6543, conflicts with Laravel prepared statements).

## Data and AI rules

- Estimates must come from stored data (hazard maps, flood history, rainfall levels). Never invent values, thresholds, or place data.
- The local model is only for extracting structured data (JSON) from reports such as PAGASA bulletins. Use Ollama's structured output (`format` with a JSON schema) so the reply matches the schema.
- Small models make mistakes. Save extracted rows only after they are verified. Keep unverified output out of the main tables.
- The model is weak in Cebuano and Filipino. Do not use it to write or translate user-facing text.
- Ollama runs at `http://localhost:11434` on the developer PC. The Render free tier cannot run it, and the Render app cannot reach the developer PC. Do not write production code that depends on it being reachable from Render. Put the Ollama address in an environment variable, never hardcode it.
- If the AI step is unavailable, the app must still work with the data it already has.

## Security and secrets

- Never commit `.env`, database passwords, API keys, or Supabase service keys. `.env` is in `.gitignore`.
- Never print secrets in logs, test output, or error messages.
- Add new settings to `.env.example` with placeholder values, and document them in `README.md`.
- Use a different `APP_KEY` for production than for local.
- Validate and escape all user input. Use Eloquent or the query builder with bindings, never string-built SQL.

## Git

- Default branch: `master`. Use short feature branches such as `feature/flood-map`.
- Write clear commit messages in the imperative (`Add rainfall check job`).
- Commit `package-lock.json` and `composer.lock`. Render runs `npm ci`, which needs the lock file.
- Run `npm run typecheck` and `npm run build` before pushing.
- Do not commit `vendor/`, `node_modules/`, `public/build/`, or large data files.

## Deployment

- Render builds from the `Dockerfile` in the project root. The build runs `npm ci` and `npm run build`.
- `docker/entrypoint.sh` must keep LF line endings, not CRLF.
- Health check path: `/up`.
- Free Render services sleep when idle, and the first request can take 50 seconds or more. Do not treat that as a bug.
- If links use `http://` on Render, add `$middleware->trustProxies(at: '*');` in `bootstrap/app.php`.

## How agents should work

1. Read the relevant files before editing. Do not guess file contents or names.
2. Make the smallest change that solves the task. Do not refactor unrelated code.
3. Match the style of the surrounding code.
4. Do not add a new dependency without a clear reason. Say why in your reply.
5. After changes, run `npm run typecheck`, and `php artisan test` if you touched PHP. Report anything you could not run.
6. For UI work, check the result against the checklist at the end of `DESIGN.md`.
7. If the task is unclear or conflicts with this file, ask before acting.
8. Never delete files, drop tables, or run destructive commands (`migrate:fresh`, `rm -rf`, `git reset --hard`) without being asked.
9. When you finish, summarize what you changed, which files, and what the developer should test.

## Common problems

| Problem | Fix |
|---|---|
| `Page not found: ./pages/Home.tsx` | Folder or file name case is wrong. Use lowercase `pages`. |
| `Vite manifest not found` | Run `npm run dev` locally or `npm run build` for production. |
| Supabase tables empty after migrate | `.env` still has `DB_CONNECTION=sqlite`. Set `pgsql`, then `php artisan config:clear`. |
| `could not find driver` | Enable `pdo_pgsql` and `pgsql` in `php.ini`, then restart the terminal. |
| Blank white page | Check the browser console. The page file is missing or the name does not match the route. |
| Changes do not show | Confirm `npm run dev` is running, then hard refresh with Ctrl+F5. |
