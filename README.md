# typer.codes

A minimal, keyboard-first typing test built for developers. Inspired by Monkeytype's calm layout and ergonomics, designed specifically for real coding syntax across 14 programming languages.

## Highlights

- **Zero hardcoded snippets** — Hybrid generator combining:
  - A procedural AST synthesizer rendering fresh, semantically coherent code across 14 languages (`typescript`, `javascript`, `python`, `rust`, `go`, `cpp`, `java`, `csharp`, `php`, `ruby`, `swift`, `kotlin`, `sql`, `bash`).
  - A live GitHub open-source fetcher with SQLite caching and SSRF-safe custom file URL imports.
- **Developer typing ergonomics** — Smart auto-indent on `Enter`, `Tab + Enter` quick restart, syntax highlighting (`typed`, `full`, or `mono`), line numbers, whitespace markers, 4 caret styles, and Web Audio mechanical/typewriter/soft sound packs.
- **Syntax DNA analytics** — Tracks accuracy and keystroke latency per coding symbol (`{}`, `[]`, `()`, `;`, `=>`, `&&`, etc.) with one-click **drill weak symbols** generation.
- **12 developer themes** — Led by `serika dark`, plus `tokyo night`, `gruvbox dark`, `catppuccin mocha`, `nord`, `dracula`, `monokai pro`, `github dark`, `rose pine`, `solarized dark`, `vesper`, and `paper light`.
- **Command palette** — Press `Esc` or `Cmd/Ctrl + K` to switch language, theme, caret, highlighting, sound, or jump anywhere.
- **Accounts, Leaderboards & Profiles** — Personal bests per language, 12-week activity heatmap, lifetime Syntax DNA, and server-side anti-cheat validation.
- **Secure Admin Panel (`/admin`)** — Role-gated admin dashboard with live-preview announcement banners & inbox notifications, dynamic GitHub repo source management, site settings (maintenance mode, registration toggle, enabled languages), user moderation, flagged score review, and audit logging.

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
