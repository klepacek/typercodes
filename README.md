# typer.codes

A minimal, keyboard-first typing test built for developers — running on **Cloudflare Workers** + **Cloudflare D1** via **`vinext`**, with local Node.js / SQLite fallback.

## Highlights

- **Monkeytype-faithful `serika dark` UI** — Floating 3-pill config bar, smooth liquid caret glide (`105ms` GPU `translate3d` with gentle breathing pulse), disabled font ligatures (`<=`, `->`, `!=` render as literal ASCII), word-safe wrapping, pinned bottom footer, `Tab` restart highlight + tooltip, and pure timer-only focus mode while typing.
- **13 developer themes** — Led by `serika dark` and `carbon dark`, plus `tokyo night`, `gruvbox dark`, `catppuccin mocha`, `nord`, `dracula`, `monokai pro`, `github dark`, `rose pine`, `solarized dark`, `vesper`, and `paper light`.
- **Zero hardcoded snippets** — Procedural AST synthesizer across **14 languages** (`typescript`, `javascript`, `python`, `rust`, `go`, `cpp`, `java`, `csharp`, `php`, `ruby`, `swift`, `kotlin`, `sql`, `bash`) + live GitHub open-source fetcher with SSRF-safe custom URL import and D1 caching.
- **Syntax DNA & results analytics** — Tracks per-symbol accuracy & latency, interactive SVG WPM/Raw/Error chart, **new pb** detection (guest `localStorage` + signed-in D1), inline **review mistakes** diff, one-click **drill weak symbols**, and client-side **download png** share card (`1200×630`).
- **Accounts, Daily Challenge & Leaderboards** — Web Crypto PBKDF2-SHA256 password hashing, HTTP-only SHA-256 session cookies, GitHub OAuth support, profile self-service (bio, GitHub handle, password change, export CSV/JSON, account deletion), and server-side anti-cheat validation.
- **Secure Admin Panel (`/admin`)** — Role-gated dashboard with storage driver badge (`Cloudflare D1` / `Local SQLite`), live-preview announcement banners & inbox notifications, dynamic GitHub source management, site settings, user moderation, CSV export, flagged score review, and audit logging.
- **Public Launch Essentials** — Security headers (`src/middleware.ts`), custom `404` & error boundary, SVG favicon, `robots.txt`, `sitemap.xml`, web manifest, and `/terms`, `/privacy`, `/security` pages.

## Cloudflare Workers + D1 Setup

This repo is configured for Cloudflare Workers (`wrangler.jsonc` + `vite.config.ts`) using **vinext**:

- **Worker name:** `typercodes`
- **D1 Database:** `typercodes-db` (binding `DB`, `WEUR`, UUID `51136bf6-0e82-40c4-aac0-e93d85ab79bf`)
- **Observability:** Workers Logs + Traces enabled

### Deploy

```bash
npm install
npx wrangler login
npx wrangler d1 migrations apply typercodes-db --remote
# Set production secrets (never commit these!)
npx wrangler secret put SESSION_SECRET
npx wrangler secret put ADMIN_USERNAME
npx wrangler secret put ADMIN_EMAIL
npx wrangler secret put ADMIN_PASSWORD
# Optional: increases GitHub API rate limits
npx wrangler secret put GITHUB_TOKEN

npm run build:vinext
npx wrangler deploy
```

To attach your custom domain **`typer.codes`**, add it under **Workers & Pages → typercodes → Settings → Domains & Routes** in Cloudflare (and update `SITE_URL` in `wrangler.jsonc`).

## Local Development

### With Cloudflare `workerd` + local D1 (recommended)

```bash
cp .env.example .dev.vars   # fill in SESSION_SECRET + ADMIN_PASSWORD
npm run d1:migrate:local
npm run build:vinext
npm run start:vinext
```

### With standard Next.js + local SQLite

```bash
cp .env.example .env.local  # fill in SESSION_SECRET + ADMIN_PASSWORD
npm run dev
```

## Scripts

- `npm run dev` — Next.js dev server (local SQLite fallback)
- `npm run dev:vinext` — Vite / `vinext` dev server (Cloudflare Workers runtime)
- `npm run build` — Next.js production build
- `npm run build:vinext` — Cloudflare Workers production build (`dist/`)
- `npm run start:vinext` — Run built Worker locally with Wrangler + local D1
- `npm run deploy:vinext` — Deploy built Worker to Cloudflare Workers
- `npm run typecheck` — TypeScript check
