# typer.codes

A minimal, keyboard-first typing test built for developers. Inspired by Monkeytype's calm layout and ergonomics, designed specifically for real coding syntax across 14 programming languages.

## Highlights

- **Zero hardcoded snippets** — Hybrid generator combining:
  - A multi-style procedural AST synthesizer rendering fresh, semantically coherent code across **17 languages & drill modes** (`typescript`, `javascript`, `python`, `rust`, `go`, `cpp`, `java`, `csharp`, `php`, `ruby`, `swift`, `kotlin`, `sql`, `bash`, `regex`, `cli`, `json`).
  - A live GitHub open-source fetcher with SQLite caching and SSRF-safe custom file URL or `owner/repo` shorthand imports.
- **Developer typing ergonomics** — Smooth liquid GPU caret, pace caret (ghost cursor against your PB or custom WPM), `Alt/Ctrl + Backspace` token delete, optional IDE auto-close pairs, `Tab` restart highlight + tooltip, pure timer-only focus mode, non-ligature word-safe `30px` code canvas, syntax highlighting (`typed`, `full`, or `mono`), and Web Audio sound packs.
- **Syntax DNA & Bigram analytics** — Tracks accuracy and keystroke latency per coding symbol AND 2-key transition (`=>`, `->`, `<=`, `!=`, `::`, `&&`, etc.) with one-click **drill weak symbols** generation and **shareable PNG result cards** (`save png` / `copy card`).
- **Live Race Rooms (`/race`)** — Create or join real-time multiplayer rooms via shareable 6-character codes backed by Server-Sent Events (SSE) with countdowns, live progress bars, podium finishes, and rematch.
- **13 developer themes** — Led by `serika dark`, plus `carbon dark`, `tokyo night`, `gruvbox dark`, `catppuccin mocha`, `nord`, `dracula`, `monokai pro`, `github dark`, `rose pine`, `solarized dark`, `vesper`, and `paper light`, with **live theme preview** in the Command Palette (`Esc` or `Cmd/Ctrl + K`).
- **Accounts, Streaks, OAuth & Admin (`/admin`)** — Daily streaks, profile editing, password change, JSON/CSV history export, optional **Continue with GitHub** OAuth (`GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`), leaderboards, and a role-gated admin dashboard with scheduled announcements, 14-day trend charts, dynamic GitHub repo sources, bulk moderation, and audit logging.

## Deployment Notes

`node:sqlite` works out of the box on Node.js 22.13+ (VPS, Docker, Railway, Fly.io). Mount `/app/data` as a persistent volume for SQLite storage. For serverless platforms without persistent disk (e.g. Vercel), swap the thin database adapter in `src/lib/db/index.ts` for Turso/LibSQL or Postgres.

## Local Setup

```bash
npm install
cp .env.example .env.local
# Edit .env.local with a random SESSION_SECRET and your ADMIN_PASSWORD
npm run dev
```

On first run, the app initializes a local SQLite database via Node's built-in `node:sqlite` (`./data/typercodes.db`), seeds default site settings, curated GitHub repo sources, an initial welcome announcement, and your admin account from `.env.local`.

## Scripts

- `npm run dev` — Start development server (Turbopack)
- `npm run build` — Create production build
- `npm run start` — Run production server
- `npm run typecheck` — Run TypeScript type checking

## Requirements

- Node.js 22.13+ (or Node 26) for built-in `node:sqlite` support.
