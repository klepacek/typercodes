# Changelog

All notable changes to **typer.codes** are documented here. See also the live changelog at [typer.codes/changelog](https://typer.codes/changelog).

This project follows strict [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`):
- **PATCH** (`x.x.+1`): bug fixes, copy/UI tweaks, and small performance improvements
- **MINOR** (`x.+1.0`): new features, modes, analytics metrics, or admin tools
- **MAJOR** (`+1.0.0`): breaking changes or major architectural/visual overhauls

## [v2.19.2] — 2026-12-27

### Added
- **Result ID in URL on Finish**: Finishing a saved, unflagged test on `/` now updates the URL to `/r/<resultId>` via `history.replaceState` and cleanly resets back to `/` when starting the next test or clicking Home/logo (guarded against in-flight restarts).

### Fixed
- **Owner Access on Private `/r/<id>` Pages**: Signed-in users with private profiles can now refresh their own `/r/<resultId>` URL without hitting 404 (while keeping metadata/crawlers private). Added monochrome `<LanguageIcon>` to shared result pages.

## [v2.19.1] — 2026-12-27

### Fixed
- **Google Search-Compliant Transparent Favicons**: Generated crisp transparent `tc` PNG icons at `32×32`, `48×48`, `96×96`, `180×180`, `192×192`, and `512×512` plus a 3-size `favicon.ico` (`16/32/48`) with cache-busted `?v=6` links.
- **Refreshed OG Card & Metadata**: Re-rendered `public/og-image.png` (`40 languages · procedural & GitHub code · live 1v1 races`), updated SEO/OpenGraph/Twitter/JSON-LD/manifest descriptions, added `alternates.canonical`, and synced `README.md` and `CHANGELOG.md`.
- **Complete Pre-Hydration Theme Map**: Added the 8 `v2.17` themes to the inline `<head>` theme script so none of the 22 themes flash on initial paint.

## [v2.19.0] — 2026-12-27

### Added
- **Compositional Procedural Code Generator**: Crypto-seeded PRNG (`crypto.getRandomValues`), 8 dynamic shapes across 30 languages, expanded parameter/threshold entropy, stronger anti-repeat memory (`sessionStorage` + 16 fingerprints), and instant custom tooltips on all 4 modifier toggles.

### Fixed
- **Working Modifier Toggles**: Made `@ comments`, `# types`, and `{} symbols` strictly functional across both compositional generation and a string-aware modifier post-processor.

## [v2.18.0] — 2026-12-27

### Added
- **Monochrome Language Icons & 40 Languages**: Replaced generic `</>` and globe language icons with official monochrome SVG silhouettes (`LanguageIcon.tsx`) and expanded from 28 → 40 languages (R, Julia, OCaml, F#, Clojure, Perl, Groovy, Solidity, Dockerfile, Terraform, TOML, PowerShell).

## [v2.17.0] — 2026-12-27

### Added
- **22 Themes, 9 Fonts & Custom Theme Builder**: Added 8 new themes, live 8-color custom theme builder, favorite/random themes, typed effect modes, speed units, hide-elements toggles, styled Settings quick-jump bar, custom sliders/number/color inputs, and custom tag tooltips.

## [v2.16.0] — 2026-12-27

### Security
- **Admin TOTP 2FA, Zero Trust, Turnstile, WAF & CSP Nonces**: Added optional admin TOTP 2FA, Cloudflare Access on `/admin`, Turnstile signup verification, WAF/edge rate limits, Dependabot/CodeQL, and migrated `middleware.ts` → `proxy.ts` with per-request 128-bit CSP nonces.

## [v2.15.2] — 2026-12-27

### Security
- **Security Hardening Phase 1**: Tightened CSRF Origin checks, constant-time crypto helpers, login timing equalization, GitHub SSRF/OOM limits, HMAC guest race cookies, CSV injection escaping, and strict security headers.

## [v2.15.1] — 2026-12-27

### Added
- **Smart IDE Auto-Close Skip-Over**: Upgraded `ide auto-close pairs` with a delimiter stack so typing past editor-closed `)`, `}`, `]`, and quotes (or pressing Enter) skips cleanly with zero error or Syntax DNA hesitation penalty. Added a quick `() auto-close` toggle directly in the top modifier bar.
- **Backticks & Category Latency Summary**: Added backtick/template-literal sequences (`${`, `` }` ``, `` `$ ``, `` `` ``) to Syntax DNA, expanded single-symbol results to 10 items, added an inline category summary (`braces`, `arrows`, `quotes & backticks`), and highlighted slow-but-accurate symbols (`>= 260ms`).

### Fixed
- **Latency Cap & Drill Polish**: Capped single-keystroke latency samples at `1500ms` to prevent pause spikes from skewing averages, and cleaned up TypeScript/JavaScript `!=` and backtick drill lines.

## [v2.15.0] — 2026-12-27

### Added
- **Syntax DNA Top 10 Slowest Sequences & Drill**: Separately tracks multi-character operators (`=>`, `->`, `!=`, `</`, `:=`, `::`, `&&`, `?.`), bracket clusters, and shift jumps from plain letters, displaying your 10 slowest sequences ranked by speed and errors with a one-click `drill slowest sequences` generator that weaves those exact sequences into idiomatic code.
- **Procedural Line-Shape Realism**: Added mixed-rhythm archetypes across TypeScript, JavaScript, Python, Rust, Go, C++, and HTML that pair very short guard/return lines with occasional longer lines featuring compound identifiers and punctuation bursts.
- **GitHub Single-Function 4-Space Extraction**: GitHub mode now prioritizes complete single functions/methods (brace-based, Python `def`, Ruby/Elixir/Lua `def ... end`) and normalizes indentation cleanly to 4 spaces across both fresh and cached snippets.
- **1v1 Ghost Cursor Toggle**: Added a persistent `hide opponent` toggle in live races and beat-a-friend challenges to hide opponent ghost cursors and live progress bars until you finish.
- **Language-Aware Mobile Symbol Bar**: Replaced the static mobile symbol strip with a compact, language-aware symbol row that highlights the next expected symbol/operator and never blurs the virtual keyboard.

## [v2.14.4] — 2026-12-27

### Added
- **Sharper Profile Banners**: Upgraded banner exports to `1500×300` high-quality WebP (max ~225 KB) with a persistent `10 uploads/hour` per-user rate limit in `/api/profile/me` to prevent DB flooding.

### Fixed
- **Exact 5:1 Preview Match**: Matched the banner cropper and profile header to `aspect-[5/1]` so displayed banners match the crop preview identically across screen sizes.
- **Crop Edge Clamping**: Added strict edge bounds when panning, dragging, or zooming so you can never drag outside the image.

## [v2.14.3] — 2026-12-27

### Added
- **Silent Background Discord Role Auto-Sync**: Added `syncAllLinkedDiscordRoles()` with no-op diff skipping and a scheduled background cron endpoint (`POST /api/cron/discord-roles`, every 30 min via GitHub Actions) that keeps every linked member's roles updated automatically.
- **Instant Silent Event Hooks**: Roles now also re-sync silently on ranked PBs, `#1` overtakes, supporter list edits, and admin role/ban/score-wipe updates.

## [v2.14.2] — 2026-12-27

### Fixed
- **Logo / Home Reset**: Clicking the top-left `typer.codes` logo or keyboard nav icon while on the Results screen (or mid-test) now immediately resets back to a fresh typing test.

## [v2.14.1] — 2026-12-27

### Fixed
- **Button Hover Contrast**: Fixed invisible hover text on `tc-mt-btn` buttons with custom `bg-[var(--bg)]` / `bg-[var(--bg-alt)]` utilities (Discord Sync/Join, Profile upload, Settings export, and Admin buttons).
- **Default Timer**: Restored `30s` as the default timed mode duration across all devices (desktop and mobile).

## [v2.14.0] — 2026-12-27

### Added
- **Discord Account Linking & Role Sync**: Connect your Discord account in **Edit Profile → Profile & Links** to automatically sync `Creator`, `#1 Champion`, `Supporter`, and WPM tier roles (`60+`–`150+ WPM`) on the official `typer.codes` Discord. Roles re-sync automatically on ranked PBs and `#1` overtakes.
- **Discord Social Links**: Added `discord.gg/tvscv9AXXz` with a monochrome Discord icon to the footer and `/about` contact grid.

### Changed
- **Decluttered Footer**: Removed redundant header navigation links (`leaderboard`, `about`, `settings`) from the footer so contact, socials, and legal links breathe cleanly.

## [v2.13.5] — 2026-12-27

### Added
- Added TikTok (`@typer.codes`) and Instagram (`@typer.codes`) social links with matching monochrome icons in the footer and `/about` contact section.

## [v2.13.4] — 2026-12-27

### Added
- **TikTok & YouTube Analytics**: Added TikTok in-app browser detection (`TikTok`, `musical_ly`, `BytedanceWebview`) and TikTok/YouTube referrer normalization in `/api/pulse` and Admin Analytics.
- **Mobile 15s Default**: First-time mobile visitors (`max-width: 767px`) now default to `15s` time mode for faster completions without affecting desktop or returning users.

### Fixed
- **Ad-Blocker Resilience**: Moved the privacy-safe telemetry beacon from `/api/analytics/event` to `/api/pulse` (keeping `/api/analytics/event` as a compatibility re-export) so ad blockers stop dropping visitor and test events.

## [v2.13.3] — 2026-12-26

### Fixed
- Removed the `#323437` square background from `icon.svg`, `favicon-32x32.png`, `icon-512.png`, and `favicon.ico`, added `public/icon.svg` so `/icon.svg` serves directly, and added `?v=4` cache-busting in `layout.tsx` (kept `apple-touch-icon.png` opaque for iOS home screens).

## [v2.13.2] — 2026-12-26

### Fixed
- Excluded `custom` and `zen` modes from leaderboards (all-time, weekly XP, daily), `#1` champion detection, personal bests, rank/level-up progression, achievements, streak notifications, player search best WPM, profile OG cards, and the About WPM distribution chart.
- Added clear `unranked` labels in ResultsView and Profile recent test history for `custom` and `zen` runs.

## [v2.13.1] — 2026-12-26

### Added
- **Organized Session Manager**: Grouped active sessions by user with avatars, `Creator`/`Admin` badges, parsed browser/OS/device icons, relative started/expiry timestamps, search, role/device filters, collapsible groups, a `by user` / `timeline` toggle, and safe one-click `revoke all` / `revoke other devices` per user.

### Security
- Revoking any session, user's sessions, or non-admin sessions in `/api/admin/sessions` now immediately invalidates the Worker isolate session cache.

## [v2.13.0] — 2026-12-26

### Added
- **Upgraded Admin Trolling Toolkit**: Added searchable `PlayerPicker` (with avatars, role badges, and active troll indicators), instant session-cache invalidation when applying/clearing trolls, and 5 new high-impact pranks (`flashbang`, `dvdLogo`, `blurPulse`, `rainbowChaos`, `fakeLag`).
- **Custom Theme-Native UI Primitives**: Built portal-rendered `CustomSelect` (with optional search and theme swatches), `CustomCheckbox`, and `PlayerPicker` under `src/components/ui/`.

### Changed
- Replaced **100%** of native `window.prompt`, `<select>`, and `<input type="checkbox">` controls across Settings (including JSON import modal), Leaderboard, Race, Profile, Login, and Admin with custom theme-native components.

### Fixed
- Fixed `all_caps` and `nospace` forced funbox trolls not applying in `TypingTest`, intensified `earthquake`, `nausea`, `tinyText` (`9px`), `giantText` (`64px`), and `runawayRestart`, and upgraded `swapKeys` to a 60% vowel scramble (`a↔e`, `i↔o`, `u↔y`).

## [v2.12.0] — 2026-12-26

### Changed
- **Instant modals & drawer**: Statically bundled `CommandPalette`, `NotificationDrawer`, `SupportModal`, and `ChangelogModal` in `DeferredModals.tsx`, switched opens to synchronous state (zero post-paint delay), dropped full-viewport backdrop blur on the drawer, and tightened animation durations.
- **Instant tab switching**: Added idle + hover route prefetching in `Header.tsx`, throttled notification background refreshes, and added client-side stale-while-revalidate caches on `/leaderboard` (30s) and `ProfileView` (25s).
- **Edge & D1 efficiency**: Added bounded Worker isolate caching for sessions (15s), personal notifications (15s), leaderboard rankings (20s), and raised settings/announcements TTL to 5 minutes with instant invalidation on mutations.

## [v2.11.3] — 2026-12-26

### Changed
- Refined the global motion system in `globals.css` with unified exponential/smooth easing tokens, smoother theme and button transitions, and full `prefers-reduced-motion` coverage.
- Added smooth exit slide animation to the Updates drawer (`NotificationDrawer`), gentle focus-mode glides on header/footer/banner/mode pills, zero-jump snippet cross-fades on restart/new code, staggered results reveals, and smooth leaderboard table cross-fades.

## [v2.11.2] — 2026-12-26

### Added
- Added an **exit** button inside live races (`/race/[code]`) backed by `POST /api/race/[code]` (`action: "leave"`), which removes the player cleanly, hands host controls to the next participant if needed, finishes active races when remaining racers are done, and deletes empty rooms from D1.

## [v2.11.1] — 2026-12-26

### Changed
- Flagged runs now highlight the entire row in red across Profile recent tests and Admin overview/explorer tables, and show a full red-tinted callout bar on the results screen.
- Widened the main site shell (`1536px`) and primary page containers (`1360px`–`1480px`) to match Monkeytype's widescreen proportions while keeping auth, modals, and legal prose narrow and readable.

## [v2.11.0] — 2026-12-26

### Added
- Automatic personal Inbox & Notifications system backed by D1 (`migrations/0016_user_notifications.sql`, `GET/PATCH/DELETE /api/notifications`) with triggers for `#1` leaderboard overtaken alerts (Inbox) and claimed notices, head-to-head challenge beaten/attempted notices, rank tier upgrades, newly unlocked achievements, and streak milestones.
- Individual dismiss (`×`) and `mark read` controls in the 3-section notification drawer, preserving admin-authored global Announcements.
- Frameless 1v1 duel typing UI (`DuelTypingCanvas`) for both Live Races (`/race/[code]`) and Head-to-Head Challenges (`/challenge/[slug]`) matching the main typing canvas with full syntax highlighting, slim top progress bars, and smooth opponent ghost cursor(s) with name labels.

## [v2.10.1] — 2026-12-26

### Added
- Player avatars (uploaded PFP with GitHub avatar fallback) and role/rank/custom tags (including the `#1` RGB champion badge) now display in both Command Palette and Leaderboard player search results.

## [v2.10.0] — 2026-12-26

### Added
- Announcement categories (`inbox`, `announcement`, `notification`) and optional tags with quick presets in Admin Panel, plus a redesigned 3-section notification drawer (`Inbox` with `unread/total`, `Announcements`, `Notifications`) and tag pills in the top banner.
- Live player search (`GET /api/players/search`) wired into the header search icon, Command Palette (`Esc` → `find player` or type any username), and the leaderboard sidebar (respects profile privacy settings).

### Security
- Added multi-layer anti-bot verification on signup (`/api/auth/register/challenge` + `POST /api/auth/register/send-code`): HMAC-signed SHA-256 Proof-of-Work (`"I am human"` checkbox), silent honeypot, 2s minimum dwell time, single-use replay protection, disposable email domain blocking, and optional Cloudflare Turnstile validation (`TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET` / `TURNSTILE_HOSTNAMES`).

## [v2.9.1] — 2026-12-26

### Fixed
- Fixed live code race rooms returning `"Race room not found or expired."` right after creation on Cloudflare Workers by moving race rooms and participants from per-isolate memory into Cloudflare D1 (`race_rooms` and `race_participants` via `migrations/0014_race_rooms.sql`), replacing per-isolate SSE with adaptive polling (`550ms` during countdown/racing, `1400ms` otherwise), and syncing countdowns using the server clock offset.

## [v2.9.0] — 2026-12-26

### Added
- Dynamic **Supporters** list management (add, reorder, remove) and a configurable **Support / Donation URL** in **Admin Panel → Site Settings**, powering `/about` and the `Donate` button in the Support modal (falling back to email when blank).

### Removed
- Removed snippet collections (`/collections`, API routes, starter packs, nav & command palette entries) and dropped the `snippet_collections` and `collection_items` tables via `migrations/0013_drop_collections.sql`.

## [v2.8.1] — 2026-12-26

### Changed
- Redesigned `public/og-image.png` (`1200×630`) with a live TypeScript typing preview, `{t.c}` mark, mode bar, and Serika Dark ambient glow, and added `?v=3` cache-busting in OpenGraph metadata.
- Replaced trailing arrow icons on profile links and the `</>` code icon in the footer with the real GitHub icon (`GithubIcon.tsx`).

## [v2.8.0] — 2026-12-26

### Added
- Custom profile banner uploads (`user_banners` table + `BannerCropperModal.tsx`), cropped to `960×240` (4:1) and automatically compressed to WebP/JPEG under `~100 KB` (`<= 160 KB` validated cap). Stored in a dedicated table so `SELECT u.*` session lookups never transfer banner bytes.

### Changed
- Made clickable vs non-clickable elements unmistakable on profiles: external links (`github`, `X`, `website`) display subtle underlines and `ArrowUpRight` icons, while `Share`/`Copied`, `Card PNG`, and `Edit profile`/`Close editor` render as compact tactile pill buttons with icons.
- Simplified achievements: removed the `All | Unlocked | Locked` filter bar and sorted completed achievements at the top (Creator first), followed by locked achievements ordered by completion progress.

### Removed
- Removed the **Syntax DNA & progress** section from profiles and dropped the redundant DNA aggregation loop from `/api/profile/[username]`.

## [v2.7.0] — 2026-12-26

### Added
- Dynamic 1200×630 OpenGraph PNG card generator (`src/lib/ogPng.ts`, zero native/WASM dependencies using Web `CompressionStream("deflate")`) for profiles (`/api/og/profile/[username]`), shared results (`/r/[id]` + `/api/og/result/[id]`), and challenges (`/api/og/challenge/[slug]`).
- Daily typing streak tracking (`users.streak_current`, `streak_longest`, `streak_last_day`, `streak_reminders`) shown in the header, leaderboards, and profile stats, plus optional Resend streak reminder emails (`POST /api/cron/streak-reminders` and Admin System button).
- Interactive **Syntax DNA & progress** section on profiles with per-symbol filtering, dual-series SVG accuracy/latency trend chart, hover tooltips, and delta pills.
- Head-to-head challenge links (`/challenge/[slug]`) generated from finished tests with deterministic snippet seeds, live ghost pace bar, comparison summary, and per-challenge leaderboard.
- Custom snippet collections / playlists (`/collections`) with 3 curated starter packs (`ts-generics-drills`, `rust-borrow-checker`, `python-async-idioms`), inline pack builder, and sequential drill runner.

## [v2.6.1] — 2026-12-26

### Fixed
- Eliminated the `Edit profile` / `Close settings` layout jump on profile pages by moving `Share` and `Edit profile` onto their own non-wrapping action row with zero-shift `inline-grid` overlapping labels (`Edit profile` / `Close` and `Share` / `Link copied`), and animated the edit drawer with `.tc-accordion-content` (0px collapsed height).

## [v2.6.0] — 2026-12-26

### Added
- Rich profile customization (`users.profile_style_json`): 6 CSS banner presets, curated accent colors, 4 avatar ring styles, keyboard setup, favorite language, website & X/Twitter links, pinned status quote, and featured unlocked achievement badge inside a tabbed `Edit profile` drawer (`Profile & Links`, `Appearance`, `Privacy`, `Security`) with live preview.
- Smooth RGB cycling level tag for the `#1` player on leaderboards (all-time, daily, and weekly XP) and on their profile header (with `prefers-reduced-motion` support and high-contrast `#111214` text).

### Changed
- Turned off error sounds (`soundOnError: "off"`) by default, with a one-time migration flag (`typercodes:err_sound_off_v6`) for existing browsers.

## [v2.5.0] — 2026-12-26

### Added
- Profile privacy controls (private profile, show/hide stats & PBs, activity & recent runs, achievements, GitHub handle, and leaderboard opt-out) enforced on `/api/profile/[username]`, `/u/[username]` OpenGraph metadata, and `/api/leaderboard`.
- 2-step 6-digit email verification codes via Resend on account registration (`POST /api/auth/register/send-code` + `email_verification_codes` table with hashed codes, 15m expiry, 5-attempt cap, and 45s cooldown).
- Reorganized Admin Panel into a 2-column grouped sidebar workspace with quick maintenance/signup toggles, `+ create user`, bulk user actions (`ban`, `unban`, `kick sessions`, `clear trolls`), and a **Trolling & Fun** suite with 1-click presets, custom effects, timers, and emergency `clear all`.

### Removed
- Removed run playback recordings UI, APIs, and `test_recordings` table to keep storage minimal.

## [v2.4.0] — 2026-12-26

### Added
- Eliminated `~2s` Cloudflare D1 cold-start DDL overhead, added `60s` isolate caches for settings/announcements (`30s` for `/about` stats), added edge cache headers on `/api/leaderboard`, and added `idx_results_created` / `idx_sessions_expires` indexes.
- Fixed `TypingTest` tokenization memoization so non-active lines skip re-rendering on keypress, removed per-character CSS color transitions, and lazy-loaded `ResultsView` plus closed-by-default global modals (`DeferredModals`).
- Added **Tools & System** tab in the Admin Panel with DB latency & table counts, maintenance/cleanup actions, searchable **Results Explorer** (with replay/flag/delete), **Active Sessions** manager, and sanitized JSON backups (`/api/admin/export`).

## [v2.3.1] — 2026-12-26

### Fixed
- Lowered coding speed tier brackets (`0–115+ wpm` instead of `0–170+ wpm`) and achievement targets (tests: `5/25/50`, speed: `40/60/80/100 wpm`, accuracy: `97%`, languages: `5`, time: `15m`) so milestones match real code typing.
- Refined the profile page with a single lead accent tag, true 7×12 calendar activity heatmap, hairline personal bests list, monospace weak-symbol keycaps, achievement status filters (`All`/`Unlocked`/`Locked`), and GPU `scaleX` progress bars.

## [v2.3.0] — 2026-12-26

### Added
- Compact run recording capture in a dedicated `test_recordings` table (delta-encoded `[dtMs, inserted | -deleted]` events, excluding `custom` and `zen` modes) with hard per-row caps (`24 KB`, `1500` events, `4000` code chars), 30-day retention, and automatic 500-recording cap.
- Admin Panel **Recordings** tab and interactive **Run Replay** modal with play/pause, speed controls (`0.5x`–`4x`), timeline scrubber, live WPM/accuracy, last-key telemetry, and keystroke rhythm sparkline.
- Strict SemVer versioning with `APP_VERSION` derived from `CHANGELOG_ENTRIES` and `npm run version:patch|minor|major` helper scripts.

## [v2.2.1] — 2026-12-26

### Fixed
- Simplified the about page credits and moved supporters into a clean multi-column text grid.
- Unified admin analytics bar charts and displayed full country names instead of two-letter codes.

## [v2.2.0] — 2026-12-26

### Added
- Optimized mobile layout with a compact responsive header, scaled code font, quick-access code symbol bar, always-accessible restart button, and cleaner leaderboard/settings/results views.
- Upgraded analytics with cross-day unique visitors, ephemeral tab sessions, bounce & engagement rates, conversion funnel, hourly/daily trends, top pages, in-app browser detection, and referrer normalization.
- Interactive Admin Overview filters (time range, device, country, language, player type, hide admin traffic) and CSV export.

### Fixed
- Fixed mobile typing on Android Gboard, iOS Safari, and in-app WebViews (including Reddit) by handling IME/`Unidentified` keystrokes via a unified textarea input, normalizing smart quotes, and preventing iOS focus zoom.

## [v2.1.2] — 2026-12-25

### Added
- Replaced the site logo, favicons, app icons, OpenGraph image, and PNG result card mark with the `{t.c}` keyboard-frame logo.
- Added early supporter and playtester acknowledgements on the about page.

## [v2.1.1] — 2026-12-25

### Fixed
- Moved procedural code generation to run synchronously on the client for instant `0ms` restarts and added background prefetching for GitHub mode.

## [v2.1.0] — 2026-12-25

### Added
- Privacy-friendly analytics (`analytics_events`) tracking daily hashed unique visitors, page views, tests started vs completed, referrers, countries, devices, and browsers (zero cookies or raw IPs stored).
- Guest completed runs are now saved anonymously (`user_id = NULL`) for accurate stats and admin analytics while staying excluded from ranked leaderboards.
- Upgraded Admin Panel Overview with traffic & gameplay KPIs, interactive 14-day trend chart, referrers, countries, devices/browsers, modes/sources breakdown, and recent completed runs feed.
- Added **High Contrast** readability toggle (Settings → Appearance and `Esc` command palette) and a **High Contrast Dark** theme (`sub: #9ea3ae` on `#111214`).

## [v2.0.1] — 2026-12-25

### Added
- GitHub snippet cleaner strips license/copyright/SPDX headers, block comments, triple-quoted docstrings, and multi-line comment runs, collapses extra blank lines, and respects the `@ comments` toggle.
- Added Changelog modal (accessible by clicking the version number in the footer) and standalone `/changelog` page.

### Fixed
- Fixed GitHub snippets starting with stray leading spaces on line 1 by enforcing a flush-left line invariant.
- Fixed `Shift + Enter` in zen mode clearing typed text instead of opening the results screen (added `stopPropagation`, non-empty check, and 350ms results shortcut guard).
- Fixed modal dark backdrops getting clipped inside the page container instead of spanning the full viewport.

## [v2.0.0] — 2026-12-25

### Added
- Public launch on `https://typer.codes` with canonical `www` → apex 301 redirect.
- New theme-adaptive `t=c` logo, favicons, PWA icon, and OpenGraph social card.
- Unified solid Monkeytype-style user tags for ranks, roles, and custom labels across leaderboards, profiles, and admin.
- Forgot-password recovery flow powered by Resend with admin one-time reset link fallback.
- Single-email registration with password visibility toggles, results screen keyboard shortcuts (`enter`, `shift + enter`, `c`), and shareable profile links with dynamic OG metadata.

### Security
- Stealth `404` responses on `/admin` and admin APIs for unauthorized visitors.
- Optional `ADMIN_ALLOWED_USERNAMES` Worker-level allowlist and shorter 7-day max admin sessions.
- Persistent D1-backed sliding-window rate limiting, stricter CSRF Origin/Referer/Fetch Metadata checks, CSP/HSTS/`no-store` headers, and OAuth hardening.
- Hashed single-use password reset tokens and automatic session revocation on password change/reset.

### Fixed
- Fixed stale DB column migration guard during hot reloads and added `safeJson` client response handling.

## [v1.1.0] — 2026-12-25

### Added
- Expanded to 28 programming languages with 185+ procedural snippet archetypes across 20 domains and anti-repeat tracking.
- Interactive profile picture cropper/uploader, typing speed ranks, 15 achievements, and username/bio moderation filter.
- Redesigned leaderboard, collapsible settings, about stats histogram, `esc` command palette, and centered support modal.

### Fixed
- Fixed `Tab + Enter` quick restart tooltip animation and Rules of Hooks render error in `TypingTest`.

## [v1.0.0] — 2026-12-25

### Added
- Core coding typing engine with smooth caret, live GitHub mode, Syntax DNA symbol tracking, and weak-symbol drills.
- Live SSE multiplayer code races, 13 themes, 16 Web Audio sound packs, and Cloudflare Workers + D1 backend.
