# Changelog

All notable changes to **typer.codes** are documented here. See also the live changelog at [typer.codes/changelog](https://typer.codes/changelog).

This project follows strict [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`):
- **PATCH** (`x.x.+1`): bug fixes, copy/UI tweaks, and small improvements
- **MINOR** (`x.+1.0`): new features, modes, analytics metrics, or tools
- **MAJOR** (`+1.0.0`): breaking changes or major architectural/visual overhauls

## [v2.49.1] — Dec 31, 2026
*Internal admin diagnostics & maintenance*

### Improvements
- chore(admin): added internal admin-only timing utilities and unit tests ([@klepacek](https://github.com/klepacek)) ([`6c417c2`](https://github.com/typercodes/typercodes/commit/6c417c2))
- chore(admin): added internal admin-only command palette diagnostics with preview and ranked toggle support ([@klepacek](https://github.com/klepacek)) ([`e9b0dfa`](https://github.com/typercodes/typercodes/commit/e9b0dfa))

## [v2.49.0] — Dec 31, 2026
*Balanced Core Code leaderboard & 27 new achievements*

### Features
- feat(leaderboard): categorized all 40 languages into core code (28), shell (3), and data/config (9); defaulted the global leaderboard and #1 Champion checks to core programming languages so less symbol-heavy languages like CLI, SQL, and YAML do not skew overall rankings while keeping dedicated per-language boards and an all languages toggle (also synced in typercodes-bot) ([@klepacek](https://github.com/klepacek)) ([`d196562`](https://github.com/typercodes/typercodes/commit/d196562))
- feat(achievements): added 27 new achievements (42 total) across ranked tests (100/250/500/1000), speed (120/150/180/220 wpm), perfect runs (5/25), consistency (90%/95%), languages (10/20/40), GitHub runs (10/50), time typing (60m/5h/24h), streaks (3/7/30/100d), and daily challenges (1/7/30), with show all / show less pagination on profiles ([@klepacek](https://github.com/klepacek)) ([`b48228a`](https://github.com/typercodes/typercodes/commit/b48228a))

## [v2.48.3] — Dec 31, 2026
*Cleaner profile hero layout & date-only leaderboard rows*

### Improvements
- impr(profile): reorganized the profile hero card into four clear rows: identity with top-right action buttons, labeled metadata and links, a deduplicated 4-stat strip (Best speed, Ranked tests, Avg accuracy, Time typing), and side-by-side XP Level and Typing Rank progress bars; renamed the streak card heading to Daily streak ([@klepacek](https://github.com/klepacek)) ([`324d767`](https://github.com/typercodes/typercodes/commit/324d767))
- impr(leaderboard): removed the time-of-day line from leaderboard rows so only the date is displayed ([@klepacek](https://github.com/klepacek)) ([`a72e424`](https://github.com/typercodes/typercodes/commit/a72e424))

## [v2.48.2] — Dec 31, 2026
*Close custom text, custom GitHub import & spam abuse loopholes*

### Security
- fix(anticheat): excluded source='custom', custom GitHub imports (mode='github' subMode='custom'), and non-standard time/lines/snippet submodes from ranked runs, PBs, XP, streaks, and leaderboards; added detectRepetitiveText to flag repeated word spam and low-entropy strings plus a <5s 190+ WPM burst signal; forced pasted custom code into unranked custom mode and labeled custom GitHub imports as unranked ([@klepacek](https://github.com/klepacek)) ([`4e27e79`](https://github.com/typercodes/typercodes/commit/4e27e79))
- fix(api): unified all ranked SQL queries across results, leaderboard, profile, public profile metadata, about stats, player search, OG cards, admin review, Discord interactions, digest cron, and db helpers onto the shared rankedResultsSql helper (and mirrored the exact filter in typercodes-bot) ([@klepacek](https://github.com/klepacek)) ([`b841d87`](https://github.com/typercodes/typercodes/commit/b841d87))

## [v2.48.1] — Dec 31, 2026
*Live theme creator side panel, instant 60fps updates & sample code*

### Features
- feat(studio): rebuilt the live Partner Theme Creator as a docked right-hand neutral dark studio side panel with collapse toggle, inline theme renaming, Save for both new and existing drafts, Pick vs Browse/Type toggle, 1-click page switcher, sample code toggle, inline color picker with drag undo snapshots, 1-click contrast Fix button, grouped 16-token color list, and Palettes tab with auto-balance syntax ([@klepacek](https://github.com/klepacek)) ([`186949b`](https://github.com/typercodes/typercodes/commit/186949b))

### Fixes
- fix(themes): unified full-site preview on AppContext partnerLiveEditor so navigating from Theme Studio to the homepage never snaps back to the old theme, applied DOM CSS variables synchronously with body transition disabled during live editing for 60fps updates, disabled the typing canvas blur overlay while editing, switched mode pills to data-tc-token-self, and rendered an interactive syntax/caret/error sample code block on / ([@klepacek](https://github.com/klepacek)) ([`a29942c`](https://github.com/typercodes/typercodes/commit/a29942c))

## [v2.48.0] — Dec 31, 2026
*Click-to-color Partner Theme Inspector & smart color suggestions*

### Features
- feat(studio): added a live click-any-element Partner Theme Inspector overlay across every route with dashed hover outlines, automatic color-token detection, a quick token switcher for hidden tokens (caret, error, syntax), floating CustomColorPicker with 6 contrast-checked suggestions, undo history, direct Save, and upward Suggest Palette mood picker, plus direct element clicking inside the Theme Studio preview and clickable contrast audit checks ([@klepacek](https://github.com/klepacek)) ([`7381c3a`](https://github.com/typercodes/typercodes/commit/7381c3a))
- feat(themes): added a smart contrast-aware color and palette suggestion engine in partnerThemes.ts with ensureContrastHex, suggestTokenColors (6 unique contrast-checked options for every token), and 7 harmonious PALETTE_MOODS that all pass WCAG contrast checks with zero fails ([@klepacek](https://github.com/klepacek)) ([`55366bb`](https://github.com/typercodes/typercodes/commit/55366bb))

### Fixes
- fix(header): prevented the post-test XP gain toast from lingering over the typing mode bar after starting or leaving a test by clearing it immediately on result close, typing start, or route navigation and giving the toast card an opaque background surface ([@klepacek](https://github.com/klepacek)) ([`2b5f9d8`](https://github.com/typercodes/typercodes/commit/2b5f9d8))

## [v2.47.1] — Dec 30, 2026
*Cleaner result screen with no overlapping popups*

### Fixes
- fix(results): suppressed the bell notification popover on result screens, /r/ pages, while the XP toast is visible, and for run unlock events, replaced the large top unlock banner with compact inline chips below the icon bar, removed the duplicate bottom keytip row, and widened chart left padding ([@klepacek](https://github.com/klepacek)) ([`e0c0490`](https://github.com/typercodes/typercodes/commit/e0c0490))

## [v2.47.0] — Dec 30, 2026
*XP levels, Monkeytype result screen & Google + GitHub login*

### Features
- feat(xp): added Monkeytype style XP level curve (100 XP for level 1, +49 per level), D1 xp column with backfill from past runs, breakdown calculation (time typing, accuracy penalty, perfect accuracy, daily bonus, new pb, streak bonus), compact level badge beside the header profile button, animated post test XP gain bar and breakdown under the header profile, and profile card level progress bar ([@klepacek](https://github.com/klepacek)) ([`9172616`](https://github.com/typercodes/typercodes/commit/9172616))
- feat(results): redesigned ResultsView to match Monkeytype's clean layout with larger WPM/ACC hero numbers, PB crown icon, 220px borderless chart with axis labels and dashed PB line, spacious 6 column stat strip with today time typed clock and daily leaderboard rank, and bare icon action bar ([@klepacek](https://github.com/klepacek)) ([`ef032ba`](https://github.com/typercodes/typercodes/commit/ef032ba))
- feat(auth): added Google OAuth routes (/api/auth/google and callback) with matching security controls and rendered side by side GitHub and Google login buttons on both Sign In and Create Account ([@klepacek](https://github.com/klepacek)) ([`0f47fa0`](https://github.com/typercodes/typercodes/commit/0f47fa0))

## [v2.46.4] — Dec 30, 2026
*Sorted dark and light themes and fixed clipped active ring*

### Fixes
- fix(themes): grouped all dark themes before light themes across CORE_THEMES, seasonal/partner lists, Settings favorites, and the command palette, split the Settings theme grid into dark and light subsections under all, and added 6px horizontal/top inset padding inside AccordionGroup so the 2px active ring no longer clips on the left edge ([@klepacek](https://github.com/klepacek)) ([`b95bcae`](https://github.com/typercodes/typercodes/commit/b95bcae))

## [v2.46.3] — Dec 30, 2026
*Restore full height typing viewport while keeping compact keymap*

### Fixes
- revert(typing): restored the full height 260px/380px code typing canvas with the soft bottom fade and previous scroll offset math while keeping the compact borderless keymap and all new keymap options ([@klepacek](https://github.com/klepacek)) ([`8071d70`](https://github.com/typercodes/typercodes/commit/8071d70))

## [v2.46.2] — Dec 30, 2026
*3 line typing viewport and compact Monkeytype keymap*

### Improvements
- feat(typing): locked the typing viewport to 3 crisp visible lines by default with line 2 scroll anchoring and no bottom fade clip, and rebuilt the keymap into a compact borderless Monkeytype style layout with minimal/numrow/full key sets, staggered/matrix/split styles, lowercase/uppercase/blank/dynamic legends, live held key mode, and a size slider (0.5x to 1.5x) ([@klepacek](https://github.com/klepacek)) ([`7bc8d5f`](https://github.com/typercodes/typercodes/commit/7bc8d5f))

## [v2.46.1] — Dec 30, 2026
*Updated contact email, kecap creator credit & typercodes org links*

### Improvements
- refactor(brand): switched all public contact and security emails to contact@typer.codes, updated creator credits to kecap with handle reservation, and moved repository links to github.com/typercodes/typercodes ([@klepacek](https://github.com/klepacek)) ([`d7027be`](https://github.com/typercodes/typercodes/commit/d7027be))

## [v2.46.0] — Dec 30, 2026
*Real Monkeytype recorded audio packs, Roboto Mono scale & smoother caret*

### Features
- feat(audio): replaced synthetic switch modeling with 146 real recorded Monkeytype WAV samples (4.75 MB across click, beep, pop, nk creams, typewriter, osu, hitmarker, fist fight, rubber keys, akko lavenders, cherry black/blue/brown abs & pbt, kailh box white, razer green, tealios v2, trust gxt, error cues, and time warning) decoded lazily into cached Web Audio buffers with zero latency playback, anti repeat rotation, acoustic pitch/filter variants for thock, creamy, boba u4t, holy panda, topre, and silent alpaca, plus explicit GPL-3.0 credit in About and README ([@klepacek](https://github.com/klepacek)) ([`e855e35`](https://github.com/klepacek/typercodes/commit/e855e35))
- feat(ui): loaded Roboto Mono natively via next/font/google as the new default wider monospace font with a 32px (2rem) canvas scale, matched Monkeytype 1536px shell padding, header/footer/mode bar sizing, 0.1em liquid caret glide timing (85/100/150ms), smooth 200ms line scroll anchored on line 2, and subpixel jump free focus blur (opacity 0.25, blur 4px) with one time local migration ([@klepacek](https://github.com/klepacek)) ([`64b6974`](https://github.com/klepacek/typercodes/commit/64b6974))

## [v2.45.0] — Dec 30, 2026
*ASMR switch audio engine, 28 new themes, 8 new fonts & live keymap*

### Features
- feat(audio): rebuilt the Web Audio synthesizer with physical modal modeling: pre cached pink noise, housing and keycap cavity resonators, desk mat lowpass, subtle stereo spread, soft master limiter, upstroke echoes, stabilizer ticks on Space and Enter, carriage return bell on Typewriter, plus 8 new ASMR packs (Boba U4T, Holy Panda, Tealios V2, Akko Lavenders, Topre 45g, Cherry MX Black, Kailh Box White, Felt Pentatonic) and 2 new error cues ([@klepacek](https://github.com/klepacek)) ([`dbe507b`](https://github.com/klepacek/typercodes/commit/dbe507b))
- feat(themes): added 28 curated dark and light themes (51 core themes total) including 8008, Botanical, Olivia, Laser, Nautilus, Modern Dolch, Hammerhead, Red Samurai, Metropolis, Bushido, Palenight, Ayu Mirage, Rose Pine Moon/Dawn, Gruvbox Light, Solarized Light, Milkshake, Modern Ink, 9009, Terrazzo, Matcha Latte, Lilac Mist, Iceberg Light, Tangerine, and Taro, plus 8 new monospace Google Fonts (17 total) ([@klepacek](https://github.com/klepacek)) ([`e5d5013`](https://github.com/klepacek/typercodes/commit/e5d5013))
- feat(settings): added live KeyboardKeymap (static, react, next), delete on error (letter/word), repeat snippet on restart, repeated pace ghost caret, live 2.5s burst WPM, rolling 10 test average display, auto switch dark/light system theme with pair selectors, theme grid filters, and 4 new funboxes (read ahead, backwards, doubled, upside down) ([@klepacek](https://github.com/klepacek)) ([`5d1054b`](https://github.com/klepacek/typercodes/commit/5d1054b))

## [v2.44.5] — Dec 30, 2026
*Clearer comment highlight contrast across themes*

### Fixes
- fix(themes): widened contrast between untyped muted text and typed comments/operators in typer dark, kanagawa, everforest, stealth, nord light, citrus light, matcha blossom, and custom themes so typed comments stand out clearly ([@klepacek](https://github.com/klepacek)) ([`ee91f7a`](https://github.com/klepacek/typercodes/commit/ee91f7a))

## [v2.44.4] — Dec 30, 2026
*Live font previews in command palette*

### Improvements
- ui(palette): rendered every font row inside the command palette fonts tab in its actual typeface with an inline code sample preview and lazy Google Font loading ([@klepacek](https://github.com/klepacek)) ([`ca2e2cb`](https://github.com/klepacek/typercodes/commit/ca2e2cb))

## [v2.44.3] — Dec 30, 2026
*Cleaner header and seasonal overlay*

### Improvements
- ui(seasonal): removed the header seasonal tag, top edge bar, and bottom right event notice card so active seasons only show through the logo topper and optional ambient particles ([@klepacek](https://github.com/klepacek)) ([`6624e28`](https://github.com/klepacek/typercodes/commit/6624e28))

## [v2.44.2] — Dec 30, 2026
*Crisp seasonal cues & smoother focus animations*

### Improvements
- ui(seasonal): removed the top seasonal gradient wash and replaced it with a solid 2px top edge bar plus a quiet clickable season tag beside the wordmark that opens the limited seasonal themes ([@klepacek](https://github.com/klepacek)) ([`4124253`](https://github.com/klepacek/typercodes/commit/4124253))
- ui(focus): upgraded focus in and focus out transitions across the typing canvas, prompt overlay, header, mode bar, restart button, and footer with asymmetric GPU curves and smooth exit dissolves ([@klepacek](https://github.com/klepacek))

## [v2.44.1] — Dec 30, 2026
*Accept Space at line breaks & warm matte charcoal default theme*

### Fixes
- fix(typing): pressing Space at the end of a line now advances cleanly to the next line with auto indent instead of registering a false error (unless Strict Space is enabled), and genuine missed newlines now show visibly in red while typing across solo and race modes ([@klepacek](https://github.com/klepacek)) ([`6c0ecd6`](https://github.com/klepacek/typercodes/commit/6c0ecd6))

### Improvements
- ui(theme): lifted the default typer dark palette to a warmer Monkeytype inspired matte charcoal (#2b2c2f canvas, #232427 recessed surfaces, #383a3f hairlines, #e2dfd7 text, #e87a48 terracotta accent), refreshed all brand assets and favicons, and bumped OG image URLs to ?v=7 ([@klepacek](https://github.com/klepacek))

## [v2.44.0] — Dec 30, 2026
*New Flexoki inspired Ink & Vermilion default palette*

### Features
- feat(theme): replaced the old cold slate and emerald palette with a warm Flexoki inspired Ink & Vermilion default theme (#100f0f canvas, #1c1b1a surfaces, #282726 hairlines, #cecdc3 ink text, #da702c vermilion accent) across the site, CSS variables, error screen, manifest, emails, OG cards, partner starter palette, web snippet pack, and Discord embed color constants ([@klepacek](https://github.com/klepacek)) ([`cfc3e22`](https://github.com/klepacek/typercodes/commit/cfc3e22))

### Improvements
- ui(brand): regenerated OG preview card, GitHub banner, social preview, logo, multi size favicons, and full brand pack with flat Ink & Vermilion surfaces and zero glows or gradients, and bumped OG image URLs to ?v=6 ([@klepacek](https://github.com/klepacek))

## [v2.43.3] — Dec 30, 2026
*Bottom right floating toast notifications*

### Improvements
- ui(toast): replaced inline top of page status banners in Profile, Admin, and Theme Studio with a shared auto dismissing bottom right FloatingToast so actions never shift layout at the top of the screen ([@klepacek](https://github.com/klepacek)) ([`9842c2d`](https://github.com/klepacek/typercodes/commit/9842c2d))

## [v2.43.2] — Dec 30, 2026
*Fixed profile streak tiles & site wide unslop polish*

### Fixes
- fix(profile): fixed the collapsed narrow day tiles in the streak card by setting full block width on the tooltip wrapper and matching tile heights across active, today, and inactive states ([@klepacek](https://github.com/klepacek)) ([`8c93e59`](https://github.com/klepacek/typercodes/commit/8c93e59))

### Improvements
- ui(unslop): completed a full site wide craft pass removing heavy shadows, blur overlays, uppercase tracked labels, negative small text tracking, and width animations across typing, results, profile, leaderboard, race, settings, changelog, about, and admin views ([@klepacek](https://github.com/klepacek))

## [v2.43.1] — Dec 30, 2026
*New split profile streak card & smarter at risk warnings*

### Improvements
- ui(profile): replaced the stretched 3 column streak card with a balanced 2 panel split layout featuring a subtle icon only reminders toggle, bold streak stat, inline milestone bar, and full width 7 day activity tiles ([@klepacek](https://github.com/klepacek)) ([`abce805`](https://github.com/klepacek/typercodes/commit/abce805))

### Fixes
- fix(streaks): only show red at risk warnings in the profile card and header during the final 6 hours before local midnight, showing calm reminders earlier in the day ([@klepacek](https://github.com/klepacek))

## [v2.43.0] — Dec 30, 2026
*Redesigned streak card, 4 new Discord bot commands & daily drop fix*

### Features
- feat(discord): upgraded the Discord bot to 11 slash commands with /compare (head-to-head stats), /ranks (all 17 tiers plus linked progress), /recent (last 5 runs with clickable /r/[id] links), and /challenge (instant launchable challenge links), plus branded server emojis across embeds ([@klepacek](https://github.com/klepacek)) ([`90433de`](https://github.com/klepacek/typercodes/commit/90433de))

### Improvements
- ui(profile): redesigned the profile streak card into a balanced 3-column layout with bold current and best numbers, a centered 7-day strip, and a clean milestone bar with reminders toggle ([@klepacek](https://github.com/klepacek)) ([`1d4cb29`](https://github.com/klepacek/typercodes/commit/1d4cb29))

### Fixes
- fix(discord): moved the Daily Challenge digest cron schedule from 12:00 UTC to 00:05 UTC so @Daily Pings drops right after the daily challenge resets, and recolored remaining bugs forum and changelog info embeds to Typer Dark emerald ([@klepacek](https://github.com/klepacek)) ([`7d97a66`](https://github.com/klepacek/typercodes/commit/7d97a66))

## [v2.42.2] — Dec 30, 2026
*Fix announcement banner refresh flicker*

### Fixes
- fix(announcements): added clientHydrated gating in AnnouncementBanner via AppContext so dismissed announcements never flash briefly during page refresh before localStorage loads ([@klepacek](https://github.com/klepacek)) ([`4c777a6`](https://github.com/klepacek/typercodes/commit/4c777a6))

## [v2.42.1] — Dec 30, 2026
*Cleaner first visit experience & refreshed OG cards*

### Improvements
- ux: suppressed auto-popup notification peeks and seasonal event cards during a visitor's first session so new arrivals get a clean typing arena immediately (the bell icon remains clickable anytime) ([@klepacek](https://github.com/klepacek)) ([`c2368c6`](https://github.com/klepacek/typercodes/commit/c2368c6))

### Fixes
- fix(theme): bumped OG card cache params to ?v=5 across profiles, results, challenges, and Discord embeds, refreshed docs/banner.png, docs/social-preview.png, and public/logo.png to Typer Dark, and replaced the last remaining old-theme hex values in global-error and the web snippet generator ([@klepacek](https://github.com/klepacek)) ([`133e20b`](https://github.com/klepacek/typercodes/commit/133e20b))

## [v2.42.0] — Dec 30, 2026
*Blue favicons, full Discord role pings, overall PB highlight & seasonal upgrade*

### Features
- feat(discord): matched changelog embeds and live Discord roles (Creator, Supporter, 150+ WPM, Changelog Pings) to Typer Dark emerald #34d399, auto-pinged @Race Pings on /race, @Event Pings on /giveaway create, and @Announcement Pings + @Event Pings when a new seasonal event begins ([@klepacek](https://github.com/klepacek)) ([`8d2d4a7`](https://github.com/klepacek/typercodes/commit/8d2d4a7))

### Improvements
- feat(brand): switched all site favicons (SVG, PNG 32/48/96/192/512, apple-touch-icon, and multi-size favicon.ico) to sky blue #38bdf8, updated public/og-image.png to the Typer Dark card, and bumped icon cache query params ([@klepacek](https://github.com/klepacek)) ([`af0e54e`](https://github.com/klepacek/typercodes/commit/af0e54e))
- feat(seasons): added a subtle seasonal top-edge atmosphere glow, crisp canvas sprite glow on dark themes, and a dismissible per-season notice card linking straight to seasonal themes whenever a new season activates ([@klepacek](https://github.com/klepacek)) ([`5fab816`](https://github.com/klepacek/typercodes/commit/5fab816))

### Fixes
- fix(profile): updated Recent runs to highlight only the user's single biggest overall personal best with a PB badge instead of per-category PBs ([@klepacek](https://github.com/klepacek)) ([`33482a8`](https://github.com/klepacek/typercodes/commit/33482a8))

## [v2.41.0] — Dec 30, 2026
*Site-wide database, caching & runtime performance overhaul*

### Improvements
- perf(db): added composite D1 indexes for global leaderboards, per-user ranked lookups, and Discord ID resolution (migration 0024_global_perf_indexes.sql) ([@klepacek](https://github.com/klepacek)) ([`92cc7f6`](https://github.com/klepacek/typercodes/commit/92cc7f6))
- perf(api): deduplicated SSR session checks per request with React cache(), replaced SELECT * on profile and result history routes with explicit slim columns, added edge Cache-Control headers on public profiles and leaderboards, and tuned isolate cache TTLs across settings, champion, themes, stats, and notifications ([@klepacek](https://github.com/klepacek)) ([`1c11e32`](https://github.com/klepacek/typercodes/commit/1c11e32))
- perf(runtime): slowed background notification polling from 2m to 5m (visible tabs only), added immutable 1-year Cache-Control headers for static icons and chunk-load recovery, updated Discord digest embeds to Typer Dark emerald, and added daily D1 pruning for expired sessions, rate limits, and 90-day-old analytics rows ([@klepacek](https://github.com/klepacek)) ([`3da449c`](https://github.com/klepacek/typercodes/commit/3da449c))

## [v2.40.2] — Dec 29, 2026
*Major D1 rows_read optimization for Admin Overview*

### Improvements
- perf(d1): collapsed 11 separate full scans of analytics_events in /api/admin/overview into a single indexed query with in-memory aggregation, added a 60s isolate cache (bypassed via manual refresh) and 5m country options cache, and added D1 indexes on analytics_events(country) and test_results(is_flagged, created_at DESC) ([@klepacek](https://github.com/klepacek)) ([`169b660`](https://github.com/klepacek/typercodes/commit/169b660))

## [v2.40.1] — Dec 29, 2026
*Multi-announcement banner carousel & custom-only profile banners*

### Features
- feat(announcements): upgraded AnnouncementBanner to cycle through multiple active banners automatically every 7s (pauses on hover, focus, or typing), with prev/next arrows, a 1 / N counter, and instant advance when dismissing one banner ([@klepacek](https://github.com/klepacek)) ([`dc04d19`](https://github.com/klepacek/typercodes/commit/dc04d19))

### Improvements
- refactor(profile): removed all stock profile banner presets (Glow, Dots, Grid, Horizon, Code) from profiles, admin editor, profile parsing, and OG cards so profiles only show user uploaded custom banners ([@klepacek](https://github.com/klepacek)) ([`6b406d4`](https://github.com/klepacek/typercodes/commit/6b406d4))

## [v2.40.0] — Dec 29, 2026
*New Typer Dark default theme, ranks up to 400+ WPM & X social link*

### Features
- feat(theme): removed Serika Dark and launched our own signature default theme, Typer Dark (deep obsidian slate #111318 with Terminal Emerald #34d399), across the site, favicon, manifest, error screens, emails, OG cards, Discord embeds, and partner starter palette ([@klepacek](https://github.com/klepacek)) ([`0b0263b`](https://github.com/klepacek/typercodes/commit/0b0263b))
- feat(ranks): expanded typing rank tiers all the way up to 400+ WPM with Celestial (200+), Ethereal (230+), Quantum (260+), Singularity (300+), Apex (350+), and Omniscient (400+) ([@klepacek](https://github.com/klepacek)) ([`99d6155`](https://github.com/klepacek/typercodes/commit/99d6155))
- feat(socials): added X (@typercodes) icon and link in the footer and About page alongside Discord, TikTok, and Instagram ([@klepacek](https://github.com/klepacek)) ([`17f11b4`](https://github.com/klepacek/typercodes/commit/17f11b4))

### Improvements
- docs(brand): re-rendered all 10 branding pack PNGs in docs/brand-pack/ with the new Typer Dark obsidian and emerald palette ([@klepacek](https://github.com/klepacek)) ([`f9ab0bd`](https://github.com/klepacek/typercodes/commit/f9ab0bd))

### Nerd stuff
- nerd: bumped localStorage migration key to typercodes:typer_dark_v7 to seamlessly migrate existing Serika Dark users to Typer Dark, updated UserTag and ResultsView icon switches, and expanded tests/tiers.test.mjs and tests/partner-themes.test.mjs ([@klepacek](https://github.com/klepacek)) ([`0b0263b`](https://github.com/klepacek/typercodes/commit/0b0263b))

## [v2.39.0] — Dec 29, 2026
*High-speed ranks, typing engine fixes, Discord giveaways & UI refresh*

### Features
- feat(ranks): added Legend (115+ wpm), Immortal (130+ wpm), and Transcendent (175+ wpm) past Mythical, and moved Godlike to 150+ wpm so every high speed tier has a clear milestone ([@klepacek](https://github.com/klepacek)) ([`30d2306`](https://github.com/klepacek/typercodes/commit/30d2306))
- feat(discord): added /giveaway slash command (create, end, reroll, list) with live Enter Giveaway button counts persisted in D1 (migration 0022_discord_giveaways.sql), admin and Creator host checks, and crypto-random winner draws ([@klepacek](https://github.com/klepacek)) ([`d04d5f0`](https://github.com/klepacek/typercodes/commit/d04d5f0))

### Improvements
- ui(auth): replaced the uneven two-column auth layout with a single centered tabbed card (sign in / create account) and redesigned the maintenance page with status check and Discord links ([@klepacek](https://github.com/klepacek)) ([`8e0f954`](https://github.com/klepacek/typercodes/commit/8e0f954))
- docs(brand): added a full branding pack in docs/brand-pack/ with vector-rendered dark, light, and transparent logos, square icon, social banners, and platform bios ([@klepacek](https://github.com/klepacek)) ([`9d35aaf`](https://github.com/klepacek/typercodes/commit/9d35aaf))

### Fixes
- fix(engine): stopped auto-inserted indentation spaces and auto-close characters from inflating net or raw WPM, normalized CRLF input, and skipped trailing snippet spaces on Enter so pressing Enter at line end is never counted as a typo ([@klepacek](https://github.com/klepacek)) ([`666bc05`](https://github.com/klepacek/typercodes/commit/666bc05))
- fix(ghost): enforced the exact time control countdown when racing time-mode ghosts, compared progress against the ghost final position, and scored winner by WPM and accuracy instead of forcing full-snippet completion ([@klepacek](https://github.com/klepacek)) ([`f7dbe33`](https://github.com/klepacek/typercodes/commit/f7dbe33))
- fix(leaderboard): excluded custom time durations outside 15, 30, 60, and 120 seconds from global leaderboards, champion selection, Discord /leaderboard and /profile aggregates, and profile PB stats ([@klepacek](https://github.com/klepacek)) ([`e0bd95c`](https://github.com/klepacek/typercodes/commit/e0bd95c))
- fix(results): switched the shared result /r/[id] button to new test for signed-in users, removed duplicate race this ghost buttons, and highlighted personal best runs with a PB badge in Recent runs ([@klepacek](https://github.com/klepacek)) ([`0839b93`](https://github.com/klepacek/typercodes/commit/0839b93))

### Nerd stuff
- nerd: tracked autoInsertedIndicesRef across TypingTest, GhostRaceView, and compileReplayTimeline, added shared computeCharStats and isStandardLeaderboardRun helpers, and extended unit tests in tests/tiers.test.mjs and tests/scoring-and-leaderboard.test.mjs ([@klepacek](https://github.com/klepacek)) ([`666bc05`](https://github.com/klepacek/typercodes/commit/666bc05))

## [v2.38.3] — Dec 29, 2026
*Fix vertical clipping on Manage User modal tab bar*

### Fixes
- fix(admin): added shrink-0 and leading-normal to the Manage User modal header, tab bar, and section wrappers in AdminDashboard so the tab strip and descenders never clip vertically inside tall modals ([@klepacek](https://github.com/klepacek)) ([`c7fe742`](https://github.com/klepacek/typercodes/commit/c7fe742))

## [v2.38.2] — Dec 29, 2026
*Instant joinable 1v1 race links from Discord /race*

### Features
- feat(discord): upgraded /race to immediately spin up a live 1v1 room (supporting optional language and 6/10/14/20-line length choices), post the direct https://typer.codes/race/<CODE> link with a Join Race button, and auto-promote the first joiner to host if the caller is unlinked ([@klepacek](https://github.com/klepacek)) ([`ae2fdeb`](https://github.com/klepacek/typercodes/commit/ae2fdeb))

## [v2.38.1] — Dec 29, 2026
*Add admin test streak reminder email preview action*

### Features
- feat(admin): added an admin-only "send test streak email" button in System & backups (POST /api/cron/streak-reminders with { test: true }) that sends a real preview email with a valid signed one-click unsubscribe link to the admin account without touching streak state or emailing other users ([@klepacek](https://github.com/klepacek)) ([`1e3514b`](https://github.com/klepacek/typercodes/commit/1e3514b))

## [v2.38.0] — Dec 29, 2026
*Upgraded Discord community, serverless bot slash commands & daily digests*

### Features
- feat(discord): added a serverless Discord bot interactions endpoint (/api/discord/interactions) with 6 live slash commands: /profile (defaults to your linked account), /leaderboard, /daily, /race, /stats, and /link — all styled in Serika-Dark gold with clickable link buttons and full profile privacy respect ([@klepacek](https://github.com/klepacek)) ([`0e7ecf4`](https://github.com/klepacek/typercodes/commit/0e7ecf4))
- feat(discord): added automatic Partner role syncing across the Discord bot, silent 30-minute background sync, and instant admin role grants/revokes so partnered theme creators automatically receive their hoisted Partner role ([@klepacek](https://github.com/klepacek)) ([`0e7ecf4`](https://github.com/klepacek/typercodes/commit/0e7ecf4))
- feat(discord): added automated Daily Coding Challenge drops in #daily-challenge (with yesterday's winner & @Daily Pings) and Monday Weekly Top Typists recaps in #wpm-flex via /api/cron/discord-digest and GitHub Actions ([@klepacek](https://github.com/klepacek)) ([`4082252`](https://github.com/klepacek/typercodes/commit/4082252))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.
- security(discord): implemented pure Web Crypto Ed25519 request signature verification in src/lib/discordInteractions.ts, added unit tests in tests/discord-interactions.test.mjs and tests/og-role.test.mjs (53/53 passing), and upgraded the live Discord guild with a COMPETE category, custom branded emojis, layout/ping onboarding, phishing AutoMod, and a weekly Saturday race sprint event ([@klepacek](https://github.com/klepacek)) ([`0e7ecf4`](https://github.com/klepacek/typercodes/commit/0e7ecf4))

## [v2.37.0] — Dec 29, 2026
*Partner Theme Studio, creator review queue & streak email opt-out*

### Features
- feat(theme-studio): added the invite-only Partner Theme Studio (/theme-studio) where granted creators can design all 16 theme tokens, auto-balance syntax colors, check live WCAG contrast, clone base presets, import/export JSON, preview across an isolated typing arena/results/sandbox or the full site, and submit drafts for review ([@klepacek](https://github.com/klepacek)) ([`5627c33`](https://github.com/klepacek/typercodes/commit/5627c33))
- feat(admin): added the Partner themes review tab and Partner access grant/revoke controls in the admin panel and profile admin bar, allowing reviewers to flag specific color tokens, write targeted feedback in a review thread, approve, directly tweak, publish live site-wide, unpublish, or archive creator themes ([@klepacek](https://github.com/klepacek)) ([`5627c33`](https://github.com/klepacek/typercodes/commit/5627c33))
- feat(settings): added a dedicated Partner themes section in Settings and search integration in the Command Palette displaying creator credit and optional https:// attribution links for every published partner theme ([@klepacek](https://github.com/klepacek)) ([`5627c33`](https://github.com/klepacek/typercodes/commit/5627c33))
- feat(email): added signed one-click unsubscribe links to streak reminder emails (/unsubscribe/streak) with RFC-8058 List-Unsubscribe headers so players can opt out cleanly without signing in ([@klepacek](https://github.com/klepacek)) ([`16da478`](https://github.com/klepacek/typercodes/commit/16da478))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.
- feat(partner-db): added D1 migration 0021_partner_themes.sql (users.is_partner, partner_themes, partner_theme_reviews), pure WCAG 2.1 contrast auditing in src/lib/partnerThemes.ts, D1-safe uncached edge reads in getPublishedPartnerThemes(), and expanded favoriteThemes regex to support partner-<slug> IDs ([@klepacek](https://github.com/klepacek)) ([`c67be8d`](https://github.com/klepacek/typercodes/commit/c67be8d))
- security(email): implemented Web Crypto HMAC-SHA256 unsubscribe tokens with timingSafeEqualStr verification, 30-day expiry, scanner-safe read-only GET validation, and unit tests in tests/partner-themes.test.mjs & tests/unsubscribe.test.mjs (50/50 passing) ([@klepacek](https://github.com/klepacek)) ([`16da478`](https://github.com/klepacek/typercodes/commit/16da478))

## [v2.36.0] — Dec 29, 2026
*Real JetBrains Mono OG cards & sharper foreground profile banners*

### Features
- feat(og): replaced the hand-authored vector stroke font with real JetBrains Mono (500 & 700) Signed Distance Field glyph atlases baked straight from the site's font file, making every Profile, Result, and Challenge card crisp and authentic with zero deformed text ([@klepacek](https://github.com/klepacek)) ([`70c66b4`](https://github.com/klepacek/typercodes/commit/70c66b4))

### Improvements
- impr(og): cleaned up all OG banners (horizon, accent, dots, grid, code, none) with flat deep-slate bases, removed muddy washes and background blobs, and bumped OG cache-bust keys (?v=4 profile, ?v=3 result/challenge) ([@klepacek](https://github.com/klepacek)) ([`70c66b4`](https://github.com/klepacek/typercodes/commit/70c66b4))

### Fixes
- fix(profile): moved the code banner text upfront (left-aligned with a crisp accent gutter line on a clean dark editor surface, removing diagonal stripes and left fade mask) and raised the main layout shell above SeasonalOverlay (z-10 vs z-0) so snow/particles never draw over banner text ([@klepacek](https://github.com/klepacek)) ([`fd02b6e`](https://github.com/klepacek/typercodes/commit/fd02b6e))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.
- chore(og-atlas): added scripts/build-og-font-atlas.mjs using headless Chrome + exact 2D Felzenszwalb-Huttenlocher EDT (4x supersampled, 32x52 8-bit SDF per glyph, 39.2KB/41.1KB deflate b64), deleted src/lib/ogVectorFont.ts, and cut OG render time to 30-65 ms per 1200x630 PNG ([@klepacek](https://github.com/klepacek)) ([`70c66b4`](https://github.com/klepacek/typercodes/commit/70c66b4))

## [v2.35.1] — Dec 29, 2026
*Unify player rank tier & champion badges across all leaderboard filters*

### Fixes
- fix(leaderboard): resolved each player's rank tier from their true overall personal best (bestWpm) and tied the rainbow #1 Overall champion badge strictly to getLeaderboardChampionUserId() across all-time, mode filters (e.g. time 30), language filters, daily, and weekly XP boards so ranks never change between tabs ([@klepacek](https://github.com/klepacek)) ([`21494c2`](https://github.com/klepacek/typercodes/commit/21494c2))

## [v2.35.0] — Dec 29, 2026
*Centered vector logo, studio-grade OG cards & upgraded profile banners*

### Features
- feat(og): rebuilt the pure-TypeScript 1200x630 OG PNG renderer with rounded-rect clipping (zero corner bleed), Bayer 4x4 ordered dithering (zero dark gradient banding), exact vector BrandLogo rendering, mathematically centered badges, and redesigned Profile, Result, and Challenge cards ([@klepacek](https://github.com/klepacek)) ([`43305f0`](https://github.com/klepacek/typercodes/commit/43305f0))

### Improvements
- impr(profile): upgraded all 5 live profile banner presets (horizon, accent, dots, grid, code) with layered gradients, scanlines, radial spotlight masks, dual-scale blueprint grids, and syntax-highlighted code silhouettes, plus a subtle bottom scrim on uploaded banners ([@klepacek](https://github.com/klepacek)) ([`e18fa56`](https://github.com/klepacek/typercodes/commit/e18fa56))

### Fixes
- fix(logo): optically centered {t.c} and balanced the bottom keyboard row symmetrically around x=32.0 in BrandLogo.tsx, and upgraded the downloadable result PNG to use the exact vector brand mark, soft header glow, area WPM chart, raw dashed line, and structured stat tiles ([@klepacek](https://github.com/klepacek)) ([`171a9e6`](https://github.com/klepacek/typercodes/commit/171a9e6))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.
- feat(og-font): added zero-dependency anti-aliased vector stroke font in src/lib/ogVectorFont.ts for all printable ASCII, fixed Node/Workers CompressionStream deflate backpressure deadlock, bumped OG cache-bust query keys (?v=3 profile, ?v=2 result/challenge), and added tests/og-png.test.mjs (41/41 passing) ([@klepacek](https://github.com/klepacek)) ([`43305f0`](https://github.com/klepacek/typercodes/commit/43305f0))

## [v2.34.0] — Dec 29, 2026
*Site-wide local timezone support, fluid activity heatmap & reorganized admin panel*

### Features
- feat(timezone): adapted streaks, daily challenge numbering and countdowns, profile heatmaps, admin analytics trend buckets, seasonal scheduling, and displayed dates across /r/[id] and /leaderboard to the viewer's local timezone ([@klepacek](https://github.com/klepacek)) ([`682605e`](https://github.com/klepacek/typercodes/commit/682605e))

### Improvements
- refactor(admin): reorganized the admin panel into 4 balanced sidebar groups (Monitor, People, Safety, Platform) with a context header bar, URL query sync, cleaner Overview KPI hierarchy, and focused sub-tabs across Messages & banners, Flagged & audit, Site settings, and System & backups ([@klepacek](https://github.com/klepacek)) ([`4bd91c1`](https://github.com/klepacek/typercodes/commit/4bd91c1))

### Fixes
- fix(profile): removed horizontal scrolling on the 53-week ActivityHeatmap with a fluid responsive grid, aligned weekday labels, clipped end-of-year month labels cleanly inside the card, and added a local hover readout ([@klepacek](https://github.com/klepacek)) ([`7ed20f6`](https://github.com/klepacek/typercodes/commit/7ed20f6))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.
- refactor(admin): extracted AdminSidebar, AdminSettingsTab, AdminCommsTab, AdminModerationTab, AdminSourcesTab, and AdminBackupsPanel from AdminDashboard (-1,486 lines) ([@klepacek](https://github.com/klepacek)) ([`4bd91c1`](https://github.com/klepacek/typercodes/commit/4bd91c1))
- test(timezone): added tests/timezone.test.mjs and expanded tests/streaks.test.mjs to verify offset parsing, clamping, SQLite datetime modifiers, UTC midnight boundaries, and local countdowns (38/38 passing) ([@klepacek](https://github.com/klepacek)) ([`682605e`](https://github.com/klepacek/typercodes/commit/682605e))

## [v2.33.2] — Dec 29, 2026
*Ensure missing static chunks return 404 no-store in Cloudflare production*

### Fixes
- fix(worker): routed /_next/static/* through a lightweight env.ASSETS.fetch() fast-path in worker/index.ts by setting run_worker_first to ["/*"], keeping 1-year immutable caching on valid hashed assets while guaranteeing 404 no-store on missing chunks ([@klepacek](https://github.com/klepacek)) ([`582f57e`](https://github.com/klepacek/typercodes/commit/582f57e))

## [v2.33.1] — Dec 29, 2026
*Fix stale chunk crashes after deploys & stop caching chunk 404s*

### Fixes
- fix(deploy): prevented missing /_next/static/* asset 404 responses from being cached immutably for 1 year by returning Cache-Control: no-store from the Worker entrypoint ([@klepacek](https://github.com/klepacek)) ([`71eb922`](https://github.com/klepacek/typercodes/commit/71eb922))
- fix(recovery): upgraded chunk-load-recovery.js and added automatic single-reload recovery to error.tsx and global-error.tsx for Safari, Chromium, and Firefox dynamic import errors after new deploys ([@klepacek](https://github.com/klepacek)) ([`71eb922`](https://github.com/klepacek/typercodes/commit/71eb922))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.
- test(recovery): expanded tests/chunk-load-recovery.test.mjs with Safari unhandledrejection, Chromium unhandledrejection, capture-phase script error, and __tcRecoverChunkError retry-window tests ([@klepacek](https://github.com/klepacek)) ([`71eb922`](https://github.com/klepacek/typercodes/commit/71eb922))

## [v2.33.0] — Dec 29, 2026
*Upgraded streak system, polished profile page & UI surface fixes*

### Features
- feat(streaks): added a dedicated Streak Card on profiles with current and longest streaks, UTC reset countdown when at risk, a 7-day UTC activity strip, milestone progress bar (3 to 365 days), inline reminder toggle, and upgraded Header streak tooltip with urgent at-risk color ([@klepacek](https://github.com/klepacek)) ([`1e92d64`](https://github.com/klepacek/typercodes/commit/1e92d64))

### Improvements
- impr(profile): added top language and best streak sub-labels in the hero stats, expandable show all/less toggle for Personal Bests, all/unlocked/locked filters for Achievements, and direct /r/[id] links on Recent Runs ([@klepacek](https://github.com/klepacek)) ([`1e92d64`](https://github.com/klepacek/typercodes/commit/1e92d64))

### Fixes
- fix(ui): fixed tooltips covering opened share/more menus by dismissing on click and disabling while open, added crisp surfaces and borders to CustomSelect dropdowns inside modals, aligned Upload & crop avatar into its own full-width row, and gave Discord sync buttons visible fills ([@klepacek](https://github.com/klepacek)) ([`69b380f`](https://github.com/klepacek/typercodes/commit/69b380f))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.
- test(streaks): added Node 20-compatible unit tests for resolveEffectiveStreak, nextStreakState, getNextStreakMilestone, getStreakResetCountdown, and getRecentStreakDays in tests/streaks.test.mjs ([@klepacek](https://github.com/klepacek)) ([`1e92d64`](https://github.com/klepacek/typercodes/commit/1e92d64))

## [v2.32.4] — Dec 29, 2026
*Hover tooltips across controls, remove copy summary & admin-only activity indicator*

### Features
- feat(admin): added an admin-only live user activity indicator (active now / last active) on profiles and in Admin Users, plus an online filter tab powered by throttled background heartbeats ([@klepacek](https://github.com/klepacek)) ([`487c69e`](https://github.com/klepacek/typercodes/commit/487c69e))

### Improvements
- impr(ui): removed the redundant copy summary option, rebound the c shortcut to copy result link (or daily card in daily mode), made the Share menu compact, and added explanatory hover tooltips across Results actions, Share items, mode bar buttons, and import repo ([@klepacek](https://github.com/klepacek)) ([`7d55866`](https://github.com/klepacek/typercodes/commit/7d55866))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.
- chore(db,tests): added indexed users.last_active_at auto-migration, isolate-throttled touchUserActivity helper via runInBackground, visibility-aware 2-minute notification refresh in AppContext, and unit tests in tests/activity.test.mjs ([@klepacek](https://github.com/klepacek)) ([`487c69e`](https://github.com/klepacek/typercodes/commit/487c69e))

## [v2.32.3] — Dec 29, 2026
*Cleaner Results share menu with clear descriptions*

### Improvements
- impr(results): simplified the Results share menu to 4 distinct actions with short subtitles (copy link, copy daily card/copy text, challenge a friend, save image), removed the duplicate copy daily button from the action strip, unified the copy shortcut (c), and removed race your ghost since it lives inside the replay modal ([@klepacek](https://github.com/klepacek)) ([`601a5b3`](https://github.com/klepacek/typercodes/commit/601a5b3))

## [v2.32.2] — Dec 29, 2026
*Remove featured badge and add OG tag visibility toggle*

### Features
- feat(profile): added an OG tag visibility toggle in Edit Profile and Privacy settings so OG members can show or hide their OG badge across profiles, leaderboards, and player search ([@klepacek](https://github.com/klepacek)) ([`9b74e83`](https://github.com/klepacek/typercodes/commit/9b74e83))

### Improvements
- impr(profile): removed the featured badge selector from Edit Profile and its badge chip from profile headers for a cleaner layout ([@klepacek](https://github.com/klepacek)) ([`9b74e83`](https://github.com/klepacek/typercodes/commit/9b74e83))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.
- test(profile): added showOgTag default and opt-out parsing tests for parsePrivacy in tests/og-role.test.mjs while keeping legacy featuredBadgeId JSON fields backwards-compatible ([@klepacek](https://github.com/klepacek)) ([`9b74e83`](https://github.com/klepacek/typercodes/commit/9b74e83))

## [v2.32.1] — Dec 29, 2026
*OG role badge, Discord OG sync & early-member auto-grant*

### Features
- feat(roles): added a dedicated OG badge on profiles, leaderboard rows, and player search, paired with a hoisted OG role on Discord auto-synced with typer.codes ([@klepacek](https://github.com/klepacek)) ([`033ee1b`](https://github.com/klepacek/typercodes/commit/033ee1b))
- feat(roles): auto-granted the OG role to all existing accounts and all new signups until February 1, 2027 UTC, with admin toggle controls on profiles and in Admin Users ([@klepacek](https://github.com/klepacek)) ([`033ee1b`](https://github.com/klepacek/typercodes/commit/033ee1b))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.
- chore(db,tests): added users.is_og column with one-time auto-migration backfill, OG filter and CSV export support in AdminDashboard, and Node 20-compatible OG unit tests ([@klepacek](https://github.com/klepacek)) ([`033ee1b`](https://github.com/klepacek/typercodes/commit/033ee1b))

## [v2.32.0] — Dec 29, 2026
*Durable Objects 1v1 WebSockets, 12-month heatmap, daily share cards, switch audio & repo hygiene*

### Features
- feat(race): replaced D1 polling in live 1v1 races with Cloudflare Durable Objects (SQLite-backed RaceRoomDO) and hibernatable WebSockets with 60ms throttled live sync, exponential backoff reconnect, and HTTP polling fallback ([@klepacek](https://github.com/klepacek)) ([`cff96d7`](https://github.com/klepacek/typercodes/commit/cff96d7))
- feat(profile): upgraded the profile activity calendar to a full-width 53-week (12-month) UTC heatmap with 5-level legend, weekday/month labels, and accurate full-year D1 aggregation ([@klepacek](https://github.com/klepacek)) ([`bfcd08a`](https://github.com/klepacek/typercodes/commit/bfcd08a))
- feat(daily): added a live UTC daily challenge number and countdown timer in daily mode plus a Wordle-style copy daily share card with a 5-block accuracy grid on the results screen ([@klepacek](https://github.com/klepacek)) ([`c377f09`](https://github.com/klepacek/typercodes/commit/c377f09))
- feat(results): embedded an interactive inline replay preview directly on /r/[id] shared result pages and upgraded dynamic result OG cards with a top accent bar, NEW PB/DAILY/REPLAY badges, accuracy bar, and metric dividers ([@klepacek](https://github.com/klepacek)) ([`f7f331b`](https://github.com/klepacek/typercodes/commit/f7f331b))
- feat(audio): added thock, creamy, and tactile synthesized mechanical switch sound profiles plus a subtle warm harmonic chime on new PBs and milestone unlocks ([@klepacek](https://github.com/klepacek)) ([`f8b7fc5`](https://github.com/klepacek/typercodes/commit/f8b7fc5))

### Improvements
- impr(typing): trimmed the mode bar to 5 core modes with a portaled more popover for zen and custom, and added a quick import repo button in GitHub mode and next to repo attribution ([@klepacek](https://github.com/klepacek)) ([`c377f09`](https://github.com/klepacek/typercodes/commit/c377f09))

### Fixes
- fix(auth,ui): removed duplicate human verification on /login by silently solving PoW when Cloudflare Turnstile is active, and made rank #1 watch/race ghost leaderboard buttons compact icon-only to match ranks #2+ ([@klepacek](https://github.com/klepacek)) ([`bfcd08a`](https://github.com/klepacek/typercodes/commit/bfcd08a))

### Security
- sec(deps): resolved the medium fflate Dependabot alert via npm override (>=0.7.5, resolving to 0.8.4) and enforced Origin + session/HMAC cookie auth on WebSocket race upgrades ([@klepacek](https://github.com/klepacek)) ([`ddfb874`](https://github.com/klepacek/typercodes/commit/ddfb874))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(ui): extracted CustomCodeModal, CustomAmountModal, and DailyStatusBar from TypingTest, plus AdminSystemTab, AdminSessionsTab, and AdminMessagesSection from AdminDashboard (-853 lines) ([@klepacek](https://github.com/klepacek)) ([`d600f1b`](https://github.com/klepacek/typercodes/commit/d600f1b))
- chore(ci): replaced broken eslint script with zero-dependency scripts/lint.mjs (typecheck, forbidden UI/CSS scan, changelog SHA verification) and added Node 20-compatible scoring and GitHub URL unit tests ([@klepacek](https://github.com/klepacek)) ([`ddfb874`](https://github.com/klepacek/typercodes/commit/ddfb874))

## [v2.31.1] — Dec 29, 2026
*Compact profile admin menu & smart Discord changelog pings*

### Improvements
- impr(profile): collapsed the 4 inline profile admin buttons into a single compact Admin dropdown menu (Send message, Manage user, Add score, Admin panel) with animated popover and modal transitions ([@klepacek](https://github.com/klepacek)) ([`24f4500`](https://github.com/klepacek/typercodes/commit/24f4500))
- impr(discord): updated the Discord changelog webhook so @changelog pings are only triggered for major and minor releases (x.0.0 / x.y.0), posting patch updates silently ([@klepacek](https://github.com/klepacek)) ([`92c290d`](https://github.com/klepacek/typercodes/commit/92c290d))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- test(ci): added optional entry.ping override, --ping/--no-ping CLI flags, and unit tests for shouldPingChangelog in tests/changelog-ping.test.mjs ([@klepacek](https://github.com/klepacek)) ([`92c290d`](https://github.com/klepacek/typercodes/commit/92c290d))

## [v2.31.0] — Dec 29, 2026
*Fluid motion, animated achievement unlocks, redesigned auth & fixes*

### Features
- feat(results): upgraded achievement unlocks, rank-ups, and streak milestones with a smooth height-expanding card, diagonal accent sheen, popping icon badges, staggered entrances, and a focused celebratory particle burst when unlocked without a new PB ([@klepacek](https://github.com/klepacek)) ([`90774e8`](https://github.com/klepacek/typercodes/commit/90774e8))
- feat(motion): added smooth enter/exit transitions between the typing canvas and Results view (including next test, repeat, and Enter/Shift+Enter shortcuts) plus an eased 320ms WPM and accuracy count-up ([@klepacek](https://github.com/klepacek)) ([`90774e8`](https://github.com/klepacek/typercodes/commit/90774e8))

### Improvements
- impr(motion): made notifications, announcement banners, dropdowns, and modals flow smoothly in and out (card collapse on dismiss/clear-read, banner collapse, popover scale/glide, and double-page-enter flash fixed in template.tsx) ([@klepacek](https://github.com/klepacek)) ([`b38ff6a`](https://github.com/klepacek/typercodes/commit/b38ff6a))
- impr(auth): redesigned sign-in, sign-up, forgot-password, and reset-password pages with flat theme-native cards, BrandLogo header, mobile tab switcher, live username/password strength/match indicators, GitHub mark, and smooth step transitions ([@klepacek](https://github.com/klepacek)) ([`965bed9`](https://github.com/klepacek/typercodes/commit/965bed9))

### Fixes
- fix(auth): fixed the 'resend code' anti-bot challenge reuse bug during email verification by preloading and solving a fresh PoW token after step change, cleaned up Turnstile widget lifecycle, and redirected already signed-in users away from /login ([@klepacek](https://github.com/klepacek)) ([`965bed9`](https://github.com/klepacek/typercodes/commit/965bed9))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- nerd(motion): created shared useAnimatedPresence hook replacing render-phase setState in modals/drawers, added prefers-reduced-motion coverage for all new keyframes in globals.css, and replaced leftover shadow-2xl classes in TrollOverlay ([@klepacek](https://github.com/klepacek)) ([`b38ff6a`](https://github.com/klepacek/typercodes/commit/b38ff6a))

## [v2.30.0] — Dec 29, 2026
*Admin Power Update: profile controls, message manager & score editor*

### Features
- feat(profile): added an inline admin action bar on every user profile (including private and banned accounts) with direct Message & Inbox manager, Quick Manage modal, + Score button, and Admin panel deep-link, plus per-row edit/flag/approve/delete controls on Recent runs ([@klepacek](https://github.com/klepacek)) ([`71deecc`](https://github.com/klepacek/typercodes/commit/71deecc))
- feat(admin): added full message lifecycle controls: view sent messages across all users, filter and search, broadcast to all active users / admins / Discord-linked users, choose inbox or notification category, delete individual or bulk messages, and clear a user's inbox; users also get a 'clear read' button in their updates drawer ([@klepacek](https://github.com/klepacek)) ([`75259c5`](https://github.com/klepacek/typercodes/commit/75259c5))
- feat(admin): expanded the Manage User modal to 6 tabs (profile, appearance, badges, scores, messages, mod) with email editing, streak editor/reset, privacy toggles/reset, full appearance controls (banner preset, ring, accent, keyboard, links, quote, clear banner), Discord sync/unlink, grant all / clear achievement overrides, per-language/flagged/all score wipes, reset preferences, and disable 2FA ([@klepacek](https://github.com/klepacek)) ([`2cc1f5f`](https://github.com/klepacek/typercodes/commit/2cc1f5f))
- feat(admin): added a reusable Score Editor modal allowing admins to create, edit, reassign, flag/approve, or delete test scores from profiles, Manage User, Results Explorer, and the Review Result modal ([@klepacek](https://github.com/klepacek)) ([`2cc1f5f`](https://github.com/klepacek/typercodes/commit/2cc1f5f))

### Improvements
- impr(system): added user_notifications and result_replays row counts plus confirmed 'purge read notifications' and 'purge orphan replays' maintenance actions in the System tab ([@klepacek](https://github.com/klepacek)) ([`2cc1f5f`](https://github.com/klepacek/typercodes/commit/2cc1f5f))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- nerd(api): expanded GET/POST/DELETE /api/admin/messages, GET/PATCH /api/admin/users, GET/POST /api/admin/results, PATCH/DELETE /api/admin/results/[id], GET /api/profile/[username] adminMeta, and POST /api/admin/system with full audit logging and replay cleanup ([@klepacek](https://github.com/klepacek)) ([`327c1c5`](https://github.com/klepacek/typercodes/commit/327c1c5))
- nerd(ui): extracted reusable portaled AdminScoreModal (z-[65]) and ProfileAdminBar (z-[60]) with capture-phase Escape handling, ConfirmDialog gating on destructive actions, and deep-link ?tab=...&user=... routing into AdminDashboard ([@klepacek](https://github.com/klepacek)) ([`71deecc`](https://github.com/klepacek/typercodes/commit/71deecc))

## [v2.29.0] — Dec 29, 2026
*Esc pause fix, anti-cheat tuning, seasonal confetti, admin DMs, confirm dialogs, GitHub & mobile fixes*

### Features
- feat(admin): added direct admin-to-user messaging into the player Inbox from both the Announcements tab and the Manage User modal, and fixed the review modal ban payload ([@klepacek](https://github.com/klepacek)) ([`599def6`](https://github.com/klepacek/typercodes/commit/599def6))
- feat(ui): added theme-native portaled confirmation dialogs gating destructive actions across Admin moderation, Settings, and Profile (delete account, disconnect Discord, wipe scores, kick sessions, revoke tokens, clear history, and more) ([@klepacek](https://github.com/klepacek)) ([`cacd16f`](https://github.com/klepacek/typercodes/commit/cacd16f))

### Fixes
- fix(typing): fixed Escape pause and resume behavior during active tests, prevented navigation chrome from staying hidden after Esc -> /admin, and stopped natural runs using auto-indent or auto-close from triggering 'raw wpm lower than net wpm' anti-cheat flags ([@klepacek](https://github.com/klepacek)) ([`f5345c9`](https://github.com/klepacek/typercodes/commit/f5345c9))
- fix(seasons): replaced CSS confetti particles with a full-viewport canvas burst portaled from the seasonal logo topper, emitting 30 real themed sprites with fountain physics and reduced-motion support ([@klepacek](https://github.com/klepacek)) ([`27d6bfc`](https://github.com/klepacek/typercodes/commit/27d6bfc))
- fix(github): hardened custom GitHub imports by blocking private repositories and stopping Authorization headers from being sent to raw.githubusercontent.com; added /tree, /raw, and refs/heads URL support, unauthenticated rate-limit fallback, and language auto-detection ([@klepacek](https://github.com/klepacek)) ([`2c7d8d0`](https://github.com/klepacek/typercodes/commit/2c7d8d0))
- fix(mobile): improved responsive layouts across Header, horizontally scrollable TypingTest toolbar pills and font scaling, mobile leaderboard watch/ghost actions, Footer spacing, and scrollable Admin/custom modals ([@klepacek](https://github.com/klepacek)) ([`d525843`](https://github.com/klepacek/typercodes/commit/d525843))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- nerd(typing): reset isTypingActive on AppContext pathname changes and TypingTest unmount, guarded focus-resume with pausedByEscRef, subtracted activePauseMs on finish, tracked autoInsertedCharsRef in rawWpm, and relaxed anti-cheat to rawWpm + 5 < wpm && wpm >= 45 ([@klepacek](https://github.com/klepacek)) ([`f5345c9`](https://github.com/klepacek/typercodes/commit/f5345c9))
- nerd(seasons): extracted shared seasonal canvas drawers into src/lib/seasonalSprites.ts, split the BrandLogo Link from the wordmark Link to avoid nested interactive elements, and removed unused .tc-seasonal-burst-particle keyframes from globals.css ([@klepacek](https://github.com/klepacek)) ([`27d6bfc`](https://github.com/klepacek/typercodes/commit/27d6bfc))
- nerd(admin): added POST /api/admin/messages with user_notifications insertion and user.direct_message audit logging, plus allowGlobal/placeholder props on PlayerPicker and z-[70] capture-phase Escape handling on ConfirmDialog ([@klepacek](https://github.com/klepacek)) ([`599def6`](https://github.com/klepacek/typercodes/commit/599def6))

## [v2.28.1] — Dec 28, 2026

*Resilient client chunk recovery*

### Fixed
- **Stale client chunks after deploys or rollbacks:** added a one-time automatic page reload when Vite reports a failed dynamic-import preload, allowing an open tab to recover onto the active release instead of remaining broken. ([@klepacek](https://github.com/klepacek)) ([`c39edc6`](https://github.com/klepacek/typercodes/commit/c39edc6))
- **Reload-loop protection:** limits automatic recovery to one attempt per tab within 30 seconds and avoids reloading when session storage is unavailable. ([@klepacek](https://github.com/klepacek)) ([`c39edc6`](https://github.com/klepacek/typercodes/commit/c39edc6))

### Nerd stuff
- Added unit tests for chunk-recovery behavior and a production-build check that validates every Vite client manifest file, CSS/asset reference, and static/dynamic import edge exists before deployment. ([@klepacek](https://github.com/klepacek)) ([`c39edc6`](https://github.com/klepacek/typercodes/commit/c39edc6))

## [v2.28.0] — Dec 28, 2026

*Seasonal celebrations & focus-aware typing*

### Added
- **Seasonal logo celebration:** clicking the active seasonal logo accessory releases a short-lived burst of 30 season-themed particles using the existing seasonal color palette; the effect respects reduced-motion preferences. ([@klepacek](https://github.com/klepacek)) ([`57532c9`](https://github.com/klepacek/typercodes/commit/57532c9))
- **Focus-aware typing pause:** an active test pauses when the browser tab or window loses focus. Time away is excluded from elapsed time and WPM calculations, and typing resumes when the user returns. ([@klepacek](https://github.com/klepacek)) ([`57532c9`](https://github.com/klepacek/typercodes/commit/57532c9))

### Fixed
- **Escape behavior:** Escape pauses an active typing run while preserving the existing command/search menu behavior and configured quick-restart behavior. ([@klepacek](https://github.com/klepacek)) ([`57532c9`](https://github.com/klepacek/typercodes/commit/57532c9))

### Nerd stuff
- Restricted CI, deployment, and changelog workflow token permissions; passed manual changelog input through an environment variable rather than shell interpolation. ([@klepacek](https://github.com/klepacek)) ([`57532c9`](https://github.com/klepacek/typercodes/commit/57532c9))
- Updated GitHub Actions checkout/setup-node to v7 and CodeQL actions to v4. Kept project dependency majors unchanged rather than merging unvalidated breaking upgrades. ([@klepacek](https://github.com/klepacek)) ([`57532c9`](https://github.com/klepacek/typercodes/commit/57532c9))

## [v2.27.3] — Dec 28, 2026
*Custom GitHub repository access*

### Fixes
- fix(github): allow custom repository imports to use the server-side GITHUB_TOKEN for private repositories and return actionable errors for inaccessible repositories, missing files, and rate limits ([@klepacek](https://github.com/klepacek)) ([`805ba6f`](https://github.com/klepacek/typercodes/commit/805ba6f))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(race): corrected the multiplayer transport documentation: live rooms currently use adaptive polling and throttled progress POSTs, not persistent SSE or WebSockets ([@klepacek](https://github.com/klepacek)) ([`881a762`](https://github.com/klepacek/typercodes/commit/881a762))

## [v2.27.2] — Dec 27, 2026
*Consistent supporter settings across workers*

### Fixes
- fix(settings): read site settings directly from shared D1 on every request instead of serving stale isolate-local supporter lists ([@klepacek](https://github.com/klepacek)) ([`bc2780a`](https://github.com/klepacek/typercodes/commit/bc2780a))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(api): marked admin settings GET and PATCH responses no-store to prevent intermediary caching of supporter configuration ([@klepacek](https://github.com/klepacek)) ([`bc2780a`](https://github.com/klepacek/typercodes/commit/bc2780a))

## [v2.27.1] — Dec 27, 2026
*Declutter results action bar with compact share menu*

### Improvements
- impr(results): replaced the crowded 9-button results action strip with a balanced 4–5 button bar (next test, repeat, mistakes, optional replay, and share) and moved copy summary, copy result link, challenge a friend, race your ghost, and download png into an upward share popover menu ([@klepacek](https://github.com/klepacek)) ([`10d3fdf`](https://github.com/klepacek/typercodes/commit/10d3fdf))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(ui): switched ReplayModal and the share popover Escape handlers to capture phase with e.preventDefault() and guarded AppContext against defaultPrevented so closing overlays never opens the command palette ([@klepacek](https://github.com/klepacek)) ([`10d3fdf`](https://github.com/klepacek/typercodes/commit/10d3fdf))

## [v2.27.0] — Dec 27, 2026
*Leaderboard replays, solo ghost racing & site-wide maintenance mode*

### Features
- feat(leaderboard): added 'watch replay' playback modal for recorded personal bests with syntax highlighting, gliding caret, 0.5x–2x speed controls, mistake tick markers, and pointer scrubbing (also available on /r/<id> and your own results) ([@klepacek](https://github.com/klepacek)) ([`6da6997`](https://github.com/klepacek/typercodes/commit/6da6997))
- feat(race): added 1-click 'race this ghost' solo duels at /race/ghost/<id> using the full DuelTypingCanvas, real-time opponent ghost cursor, hide-ghost toggle, countdown, and head-to-head finish comparison ([@klepacek](https://github.com/klepacek)) ([`6da6997`](https://github.com/klepacek/typercodes/commit/6da6997))
- feat(admin): embedded keystroke playback directly inside the Result Review Modal for flagged runs and automatically clear replay blobs after approval unless the run is a personal best ([@klepacek](https://github.com/klepacek)) ([`6da6997`](https://github.com/klepacek/typercodes/commit/6da6997))
- feat(maintenance): made maintenance mode website-wide for non-admin visitors (hiding header, footer, modals, and all public pages while keeping /login open for admin sign-in and showing admins a top bypass bar) ([@klepacek](https://github.com/klepacek)) ([`3aed03d`](https://github.com/klepacek/typercodes/commit/3aed03d))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(db): added bounded result_replays table (migration 0019_result_replays.sql) storing only current clean PBs per (user, language, mode, sub_mode) slot and pending flagged runs to keep Cloudflare D1 storage tiny ([@klepacek](https://github.com/klepacek)) ([`e3b59c1`](https://github.com/klepacek/typercodes/commit/e3b59c1))
- feat(api): added GET /api/replays/[id] with admin/privacy enforcement, exposed hasReplay on leaderboard & shared result queries, added replay pruning hooks in moderation endpoints, and returned 503 on public write APIs during maintenance ([@klepacek](https://github.com/klepacek)) ([`e3b59c1`](https://github.com/klepacek/typercodes/commit/e3b59c1))

## [v2.26.5] — Dec 27, 2026
*Instant PB celebration & animated Syntax DNA redesign*

### Improvements
- impr(results): redesigned the Syntax DNA panel with a flat theme-native card, inline recessed token preview, uniform 5-column transition grid, hairline latency bars, and a clean symbols row ([@klepacek](https://github.com/klepacek)) ([`0f23401`](https://github.com/klepacek/typercodes/commit/0f23401))
- impr(ui): added smooth expand/collapse accordion animation with inner glide, chevron rotation, fade-out preview, and staggered bar sweeps when opening Syntax DNA (respects prefers-reduced-motion) ([@klepacek](https://github.com/klepacek)) ([`0f23401`](https://github.com/klepacek/typercodes/commit/0f23401))

### Fixes
- perf(results): eliminated the ~1s delay before the 'new pb' badge and confetti fireworks appear by preloading user PBs, evaluating anti-cheat locally for instant feedback, preloading the ResultsView chunk, and moving Discord role sync into Cloudflare Workers waitUntil() ([@klepacek](https://github.com/klepacek)) ([`3261b80`](https://github.com/klepacek/typercodes/commit/3261b80))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(api): added GET /api/results?pbs=1 returning grouped ranked personal bests per language/mode/sub-mode and exported runInBackground() in src/lib/env.ts ([@klepacek](https://github.com/klepacek)) ([`3261b80`](https://github.com/klepacek/typercodes/commit/3261b80))
- fix(results): guarded PB confetti with a mount-lifetime ref so background result reconciliation never cancels or replays the burst ([@klepacek](https://github.com/klepacek)) ([`3261b80`](https://github.com/klepacek/typercodes/commit/3261b80))

## [v2.26.4] — Dec 27, 2026
*Security hardening & CodeQL alert fixes*

### Security
- security(github): hardened custom GitHub snippet URL fetching by encoding every path segment and validating raw.githubusercontent.com origin before fetch to resolve the SSRF alert ([@klepacek](https://github.com/klepacek)) ([`16e61e4`](https://github.com/klepacek/typercodes/commit/16e61e4))
- security(validation): replaced backtracking email and slash-trimming regular expressions with linear O(n) helpers across registration, password reset, admin users, and GitHub source routes ([@klepacek](https://github.com/klepacek)) ([`16e61e4`](https://github.com/klepacek/typercodes/commit/16e61e4))
- security(crypto): switched analytics session ID and guest race player ID generation to crypto.getRandomValues instead of Math.random() ([@klepacek](https://github.com/klepacek)) ([`16e61e4`](https://github.com/klepacek/typercodes/commit/16e61e4))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(generator): stripped block comments repeatedly until stable in stripComments() to resolve incomplete multi-character sanitization findings ([@klepacek](https://github.com/klepacek)) ([`16e61e4`](https://github.com/klepacek/typercodes/commit/16e61e4))

## [v2.26.3] — Dec 27, 2026
*Anchored notification preview card*

### Improvements
- impr(header): redesigned the unread notification preview from an inline pill into a compact two-layer card popover anchored beneath the bell icon, showing the source icon, label, timestamp, title, body preview, unread count, dismiss, view all, and mark read actions ([@klepacek](https://github.com/klepacek)) ([`8656e78`](https://github.com/klepacek/typercodes/commit/8656e78))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(ui): added NotificationPopover rendered via createPortal at fixed z-40 with resize/scroll repositioning and zero-rect guard so header or main transforms never clip it ([@klepacek](https://github.com/klepacek)) ([`8656e78`](https://github.com/klepacek/typercodes/commit/8656e78))

## [v2.26.2] — Dec 27, 2026
*Remove tinted pill badges & middot status chips*

### Improvements
- impr(ui): replaced tinted, ringed pill badges and middot status chips across Admin, Header, Results, Settings, and Notifications with quiet flat typography and borderless surfaces ([@klepacek](https://github.com/klepacek)) ([`e0efacd`](https://github.com/klepacek/typercodes/commit/e0efacd))
- impr(header): removed the ring and leading dot inside the unread notification preview and the ring on the at-risk streak pill for a calmer top bar ([@klepacek](https://github.com/klepacek)) ([`e0efacd`](https://github.com/klepacek/typercodes/commit/e0efacd))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- impr(admin): switched sidebar counts, seasonal status, schedule active indicator, moderation severity labels, repeat-flag counts, and the Result Review Modal risk banner from ringed pills to plain tabular text and a left accent border ([@klepacek](https://github.com/klepacek)) ([`e0efacd`](https://github.com/klepacek/typercodes/commit/e0efacd))
- impr(settings): matched unselected seasonal theme cards to the standard flat hover ring and replaced middot labels in Results, Settings, and NotificationDrawer ([@klepacek](https://github.com/klepacek)) ([`e0efacd`](https://github.com/klepacek/typercodes/commit/e0efacd))

## [v2.26.1] — Dec 27, 2026
*Discard incomplete AFK tests instead of flagging them*

### Fixes
- fix(anticheat): stopped flagging incomplete/AFK runs (fewer than 5 typed characters or under 2s) as cheats — they are now cleanly discarded without entering your history or the admin moderation queue ([@klepacek](https://github.com/klepacek)) ([`f1d1354`](https://github.com/klepacek/typercodes/commit/f1d1354))

### Improvements
- impr(results): replaced the red anti-cheat warning on incomplete runs with a quiet muted 'test not saved' notice and suppressed PB badges/confetti ([@klepacek](https://github.com/klepacek)) ([`f1d1354`](https://github.com/klepacek/typercodes/commit/f1d1354))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(admin): fixed the Result Review Modal badge to read 'manual flag' instead of 'manual risk' ([@klepacek](https://github.com/klepacek)) ([`f1d1354`](https://github.com/klepacek/typercodes/commit/f1d1354))
- refactor(scoring): extracted getIncompleteTestReason() shared between TypingTest and POST /api/results so incomplete tests are short-circuited before persistence or anti-cheat scoring ([@klepacek](https://github.com/klepacek)) ([`f1d1354`](https://github.com/klepacek/typercodes/commit/f1d1354))

## [v2.26.0] — Dec 27, 2026
*Multi-signal anti-cheat flagging & interactive admin review modal*

### Features
- feat(anticheat): upgraded anti-cheat from single-reason checks to weighted multi-signal scoring (high/medium/low severity) covering CPM/raw mismatches, timed duration forgery, untrusted synthetic keystrokes, multi-char bursts, robotic cadence/consistency, timeline spikes/flatlines, and historical outlier jumps ([@klepacek](https://github.com/klepacek)) ([`8200f69`](https://github.com/klepacek/typercodes/commit/8200f69))
- feat(admin): added an interactive Result Review Modal with keyboard queue navigation (←/→/Esc), risk signal breakdown, expected-WPM and baseline delta comparisons, recent clean runs, custom flag reason editor with presets, approve & notify, and 2-step delete & ban ([@klepacek](https://github.com/klepacek)) ([`613780d`](https://github.com/klepacek/typercodes/commit/613780d))
- feat(admin): upgraded Moderation queue with KPI summary strip, severity and user/guest filters, repeat-flag badges, quick delete guest flagged button, custom manual flag reason dialog in Results Explorer, and readable audit log details ([@klepacek](https://github.com/klepacek)) ([`613780d`](https://github.com/klepacek/typercodes/commit/613780d))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(api): added GET /api/admin/results/[id] for full review context, expanded bulk moderation to support flagging, sent automatic review-approval Inbox notifications + Discord role sync, and invalidated champion cache on every moderation mutation ([@klepacek](https://github.com/klepacek)) ([`d6125ec`](https://github.com/klepacek/typercodes/commit/d6125ec))
- impr(results): added parseFlagReason() so the player-facing flagged notice displays clean text without internal severity bracket prefixes ([@klepacek](https://github.com/klepacek)) ([`8200f69`](https://github.com/klepacek/typercodes/commit/8200f69))

## [v2.25.0] — Dec 27, 2026
*Automatic seasonal schedule in Admin settings*

### Features
- feat(admin): added an optional Auto-Schedule toggle in Admin → Site Settings → Seasonal Events with recurring MM-DD date windows per season, per-season on/off switches, and a one-click reset to recommended calendar ([@klepacek](https://github.com/klepacek)) ([`0725404`](https://github.com/klepacek/typercodes/commit/0725404))
- feat(seasons): added year-wrapping date-window resolution (e.g. 12-30 to 01-04 for New Year's) with holiday priority rules and a pre-populated annual schedule ([@klepacek](https://github.com/klepacek)) ([`2e96b17`](https://github.com/klepacek/typercodes/commit/2e96b17))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(seasons): wired resolveEffectiveSeason() across themes, ambient overlay, logo topper, PB confetti, snippet generator, Settings, and Command Palette so scheduled transitions update seamlessly ([@klepacek](https://github.com/klepacek)) ([`2e96b17`](https://github.com/klepacek/typercodes/commit/2e96b17))
- feat(api): deep-merged seasonal schedule patches and sanitized MM-DD bounds in PATCH /api/admin/settings ([@klepacek](https://github.com/klepacek)) ([`2e96b17`](https://github.com/klepacek/typercodes/commit/2e96b17))

## [v2.24.1] — Dec 27, 2026
*Calmer sparse seasonal effects with center-safe masking*

### Improvements
- impr(seasonal): cut ambient element counts by ~70% across every season (5–7 subtle elements instead of 16–22, max 1 quiet firework burst at a time) and slowed drift speed and opacity ([@klepacek](https://github.com/klepacek)) ([`a70113a`](https://github.com/klepacek/typercodes/commit/a70113a))

### Fixes
- fix(seasonal): locked summer ocean wave rotation to 0 so waves stay horizontal instead of tilting sideways ([@klepacek](https://github.com/klepacek)) ([`a70113a`](https://github.com/klepacek/typercodes/commit/a70113a))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- impr(seasonal): added pickEdgeX peripheral spawning (80% outer edges) and a radial CSS mask around the center typing buffer so seasonal art never distracts from code ([@klepacek](https://github.com/klepacek)) ([`a70113a`](https://github.com/klepacek/typercodes/commit/a70113a))

## [v2.24.0] — Dec 27, 2026
*Upgraded Esc command palette with fuzzy search, modes, fonts & filters*

### Features
- feat(search): added ranked fuzzy matching with word-boundary bonuses, multi-token AND queries, keyword boosting, and inline match highlighting ([@klepacek](https://github.com/klepacek)) ([`bd6ff98`](https://github.com/klepacek/typercodes/commit/bd6ff98))
- feat(palette): redesigned Esc / Cmd+K search to open instantly with grouped sections, recent commands, quick filter tabs (all, modes, languages, themes, fonts, players), and inline prefixes (`@player`, `l:lang`, `t:theme`, `m:mode`, `f:font`) ([@klepacek](https://github.com/klepacek)) ([`0052525`](https://github.com/klepacek/typercodes/commit/0052525))
- feat(palette): added test mode switching (time, lines, snippet, github, daily, zen, custom), font family switching with live previews, restart test, and quick toggles for types, symbol boost, live HUD, Syntax DNA, and seasonal effects ([@klepacek](https://github.com/klepacek)) ([`0052525`](https://github.com/klepacek/typercodes/commit/0052525))

### Improvements
- style(palette): added keyboard auto-scroll (↑↓, Home/End, PageUp/PageDown), Tab category cycling, calm left-accent selection rows, spinner & clear button, and a keyboard shortcut footer with match count ([@klepacek](https://github.com/klepacek)) ([`0052525`](https://github.com/klepacek/typercodes/commit/0052525))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(palette): restored custom themes and seasonal fallbacks via resolveAccessibleThemeId + applyUserThemeToDom and reset font previews cleanly on close ([@klepacek](https://github.com/klepacek)) ([`0052525`](https://github.com/klepacek/typercodes/commit/0052525))

## [v2.23.0] — Dec 27, 2026
*Seasonal logo toppers, themed canvas art, effects toggle & site-wide unslop*

### Features
- feat(seasonal): replaced the header seasonal pill with hand-crafted SVG logo toppers perched on {t.c} (Santa hat, witch hat, party hat, sun, sakura blossom, twin hearts) ([@klepacek](https://github.com/klepacek)) ([`53f7eb1`](https://github.com/klepacek/typercodes/commit/53f7eb1))
- feat(seasonal): replaced generic ambient dots with real themed canvas art per season — crystalline snowflakes, drifting ghosts & flapping bats, floating hearts, 5-petal sakura flowers, bursting mini fireworks, and suns & ocean waves ([@klepacek](https://github.com/klepacek)) ([`1c3514e`](https://github.com/klepacek/typercodes/commit/1c3514e))
- feat(settings): added a seasonal effects toggle under hide elements so players can disable on-screen seasonal animations at any time ([@klepacek](https://github.com/klepacek)) ([`1c3514e`](https://github.com/klepacek/typercodes/commit/1c3514e))

### Improvements
- style(unslop): removed transition-all, hover scaling, uppercase tracked labels, and italic quotes across the app for crisper typography and feedback ([@klepacek](https://github.com/klepacek)) ([`92a86fc`](https://github.com/klepacek/typercodes/commit/92a86fc))
- style(unslop): unified hairline borders, soft neutral shadows, icon stroke weights, and calm lowercase copy across About, Support, Race, Results, Profile, Settings, and shared result pages ([@klepacek](https://github.com/klepacek)) ([`43d7093`](https://github.com/klepacek/typercodes/commit/43d7093))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(admin): updated headerBadge control copy to seasonal logo topper and removed the obsolete custom header pill label field ([@klepacek](https://github.com/klepacek)) ([`53f7eb1`](https://github.com/klepacek/typercodes/commit/53f7eb1))

## [v2.22.0] — Dec 27, 2026
*Seasonal site events, 16 limited themes & admin controls*

### Features
- feat(admin): added a Seasonal Events control panel in Site Settings with one-click switches for Christmas, New Year's, Halloween, Summer, Spring, and Valentine's, plus per-feature toggles, limited theme previews, and custom header pill labels ([@klepacek](https://github.com/klepacek)) ([`9cbb97b`](https://github.com/klepacek/typercodes/commit/9cbb97b))
- feat(seasons): added 16 exclusive limited seasonal themes (dark & light) unlocked across Settings, Command Palette, and random theme rotation only while their season is active ([@klepacek](https://github.com/klepacek)) ([`cdd7949`](https://github.com/klepacek/typercodes/commit/cdd7949))
- feat(seasonal): added subtle seasonal ambient background effects (snow, stardust, embers, fireflies, sakura petals, rose hearts) that auto-pause while typing and honor prefers-reduced-motion ([@klepacek](https://github.com/klepacek)) ([`a58c6b3`](https://github.com/klepacek/typercodes/commit/a58c6b3))
- feat(seasonal): added a clickable header seasonal pill, festive PB confetti palettes, and optional seasonal procedural code vocabulary across all 40 languages ([@klepacek](https://github.com/klepacek)) ([`a58c6b3`](https://github.com/klepacek/typercodes/commit/a58c6b3))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(api): added sanitizeSeasonalSettings validation, D1 persistence inside site_settings, and automatic fallback to serika-dark when disabling an active season's default theme ([@klepacek](https://github.com/klepacek)) ([`cf73131`](https://github.com/klepacek/typercodes/commit/cf73131))
- refactor(layout): generated the pre-hydration theme script dynamically from getVisibleThemes(settings.seasonal) with CSP nonce preserved to eliminate flash of disabled or seasonal themes ([@klepacek](https://github.com/klepacek)) ([`a58c6b3`](https://github.com/klepacek/typercodes/commit/a58c6b3))

## [v2.21.2] — Dec 27, 2026
*Theme-native inline unread notification pill & header z-index fix*

### Fixes
- fix(header): replaced the overlapping floating bell dropdown with a flat, lowercase inline notification pill beside the bell icon (and below the nav bar on mobile) with full preview on hover ([@klepacek](https://github.com/klepacek)) ([`375b7a4`](https://github.com/klepacek/typercodes/commit/375b7a4))

### Improvements
- style(results): aligned the result-screen unlock banner with the site's flat, lowercase, borderless pill aesthetic ([@klepacek](https://github.com/klepacek)) ([`f683c8d`](https://github.com/klepacek/typercodes/commit/f683c8d))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(layout): added relative z-30 to `<header>` so its transform stacking context can never paint behind `<main>` chrome ([@klepacek](https://github.com/klepacek)) ([`375b7a4`](https://github.com/klepacek/typercodes/commit/375b7a4))
- refactor(header): removed the rotated caret and fixed-width floating popover in favor of CustomTooltip hover previews and responsive normal-flow mobile placement ([@klepacek](https://github.com/klepacek)) ([`375b7a4`](https://github.com/klepacek/typercodes/commit/375b7a4))

## [v2.21.1] — Dec 27, 2026
*Compact expandable Syntax DNA & settings toggle*

### Improvements
- impr(results): collapsed Syntax DNA into a single compact expandable summary row with inline slowest-token previews, plain-language copy, and a direct hide-in-settings link ([@klepacek](https://github.com/klepacek)) ([`9e3258b`](https://github.com/klepacek/typercodes/commit/9e3258b))

### Features
- feat(settings): added a show syntax dna toggle under hide elements so you can turn off the results-screen breakdown completely ([@klepacek](https://github.com/klepacek)) ([`d6e36a8`](https://github.com/klepacek/typercodes/commit/d6e36a8))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(prefs): added showSyntaxDna (default true) to UserPreferences with automatic localStorage and D1 persistence via parsePreferences ([@klepacek](https://github.com/klepacek)) ([`d6e36a8`](https://github.com/klepacek/typercodes/commit/d6e36a8))
- refactor(results): separated the drill action button from the aria-expanded disclosure button to avoid nested interactive elements and trimmed keycap padding inside the expanded panel ([@klepacek](https://github.com/klepacek)) ([`9e3258b`](https://github.com/klepacek/typercodes/commit/9e3258b))

## [v2.21.0] — Dec 27, 2026
*Result-screen achievement unlocks & bell unread preview card*

### Features
- feat(results): added an unlock announcement strip on the results screen for newly earned achievements, rank-ups, and streak milestones — never shown while typing ([@klepacek](https://github.com/klepacek)) ([`1e42434`](https://github.com/klepacek/typercodes/commit/1e42434))
- feat(header): added a compact floating peek card near the bell icon displaying the latest unread notification with a +N more counter, click-to-open updates drawer, and per-item dismiss ([@klepacek](https://github.com/klepacek)) ([`d0c6cc3`](https://github.com/klepacek/typercodes/commit/d0c6cc3))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(api): returned unlockedAchievements, rankUp, and streakMilestone directly from POST /api/results by reusing the existing notification calculations with zero extra DB queries ([@klepacek](https://github.com/klepacek)) ([`a295705`](https://github.com/klepacek/typercodes/commit/a295705))
- refactor(header): gated the bell peek card behind a client hydration flag, persisted dismissed notification keys in localStorage, hid it whenever isTypingActive or drawerOpen is true, and anchored with relative sm:static + sm:relative for clean mobile/desktop alignment ([@klepacek](https://github.com/klepacek)) ([`d0c6cc3`](https://github.com/klepacek/typercodes/commit/d0c6cc3))

## [v2.20.2] — Dec 27, 2026
*Compact tactile keycap ribbon for Syntax DNA*

### Improvements
- impr(results): replaced stretched 5-column Syntax DNA cards with a compact, content-hugging tactile keycap ribbon with bottom bevel accents and press feedback ([@klepacek](https://github.com/klepacek)) ([`1ce4859`](https://github.com/klepacek/typercodes/commit/1ce4859))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(results): removed unused maxSeqLatencyMs memoization and switched sequence grid to flex-wrap to eliminate orphan rows and dead space ([@klepacek](https://github.com/klepacek)) ([`1ce4859`](https://github.com/klepacek/typercodes/commit/1ce4859))

## [v2.20.1] — Dec 27, 2026
*Profile Share button padding & OG card spacing*

### Fixes
- fix(profile): removed the extra trailing space inside the Share button so padding matches Card PNG and Edit profile ([@klepacek](https://github.com/klepacek)) ([`c50b3bd`](https://github.com/klepacek/typercodes/commit/c50b3bd))
- fix(og): prevented AVG ACC and TESTS values from colliding on profile share cards ([@klepacek](https://github.com/klepacek)) ([`c215a51`](https://github.com/klepacek/typercodes/commit/c215a51))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(og): switched renderProfileOgPng to scale 6 stat values with measured dynamic column spacing and bumped profile OG cache key to ?v=2 ([@klepacek](https://github.com/klepacek)) ([`c215a51`](https://github.com/klepacek/typercodes/commit/c215a51))
- chore(meta): updated private profile fallback OG image URLs to /og-image.png?v=4 ([@klepacek](https://github.com/klepacek)) ([`c215a51`](https://github.com/klepacek/typercodes/commit/c215a51))

## [v2.20.0] — Dec 27, 2026
*Monkeytype-style changelogs with Nerd stuff & commit links*

### Features
- feat(changelog): grouped every release into Features, Improvements, Fixes, Security, and Nerd stuff with clickable GitHub commit links and @klepacek attribution ([@klepacek](https://github.com/klepacek)) ([`d937bb6`](https://github.com/klepacek/typercodes/commit/d937bb6))
- feat(discord): added Improvements, Nerd stuff, and clickable commit SHAs to Discord changelog embeds with safe 1024-char field packing ([@klepacek](https://github.com/klepacek)) ([`b2a4eb5`](https://github.com/klepacek/typercodes/commit/b2a4eb5))

### Improvements
- impr(changelog): backfilled real git commit SHAs and detailed developer notes across all 50 releases from v1.0.0 onward ([@klepacek](https://github.com/klepacek)) ([`d937bb6`](https://github.com/klepacek/typercodes/commit/d937bb6))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- docs(changelog): regenerated root CHANGELOG.md to mirror the live changelog format with full commit links ([@klepacek](https://github.com/klepacek)) ([`3edcaa0`](https://github.com/klepacek/typercodes/commit/3edcaa0))
- chore(git): switched release workflow to granular atomic commits (one per logical unit) ([@klepacek](https://github.com/klepacek)) ([`d937bb6`](https://github.com/klepacek/typercodes/commit/d937bb6))

## [v2.19.5] — Dec 27, 2026
*Minimalist Syntax DNA results strip*

### Features
- feat(results): made every Syntax DNA sequence token and symbol directly clickable to launch a targeted drill ([@klepacek](https://github.com/klepacek)) ([`a3e0678`](https://github.com/klepacek/typercodes/commit/a3e0678))

### Improvements
- impr(results): replaced boxed Syntax DNA progress bars with a frameless hairline-divided 5-column token grid and quiet inline symbol strip ([@klepacek](https://github.com/klepacek)) ([`a3e0678`](https://github.com/klepacek/typercodes/commit/a3e0678))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(ui): removed redundant 100% accuracy labels, reused CustomTooltip portals on sequence tokens, and swapped the filled drill pill for a ghost link ([@klepacek](https://github.com/klepacek)) ([`a3e0678`](https://github.com/klepacek/typercodes/commit/a3e0678))
- docs: regenerated CHANGELOG.md and bumped package.json/README badge to v2.19.5 ([@klepacek](https://github.com/klepacek)) ([`a3e0678`](https://github.com/klepacek/typercodes/commit/a3e0678))

## [v2.19.4] — Dec 27, 2026
*Zero repeating snippets & fixed result screen flash*

### Features
- feat(languages): added 24 new idiomatic archetypes (2 each) across all 12 newer languages in packs/extended.ts ([@klepacek](https://github.com/klepacek)) ([`916bde8`](https://github.com/klepacek/typercodes/commit/916bde8))

### Improvements
- impr(generator): balanced composer share to ~25% so curated language packs carry ~75% of runs with zero consecutive archetype repeats ([@klepacek](https://github.com/klepacek)) ([`916bde8`](https://github.com/klepacek/typercodes/commit/916bde8))

### Fixes
- fix(router): stopped the results screen from flashing back to the homepage 1 second after finishing a test ([@klepacek](https://github.com/klepacek)) ([`916bde8`](https://github.com/klepacek/typercodes/commit/916bde8))
- fix(generator): rewrote composer.ts into 3 genuinely distinct shapes (sliding window, kv parser, retry runner) and prevented identical back-to-back fallthrough ([@klepacek](https://github.com/klepacek)) ([`916bde8`](https://github.com/klepacek/typercodes/commit/916bde8))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(ui): keyed PageTransition on pathname.startsWith('/r/') ? '/' : pathname so vinext replaceState never remounts TypingTest ([@klepacek](https://github.com/klepacek)) ([`916bde8`](https://github.com/klepacek/typercodes/commit/916bde8))
- perf(generator): keyed recentArchetypes in sessionStorage per language (18-item window), raised API excludeArch cap to 24, and hardened pickArchetype wrap-around ([@klepacek](https://github.com/klepacek)) ([`916bde8`](https://github.com/klepacek/typercodes/commit/916bde8))
- test(generator): verified 0 consecutive archetype repeats and 0 comment leaks across 600 runs covering all 40 languages ([@klepacek](https://github.com/klepacek)) ([`916bde8`](https://github.com/klepacek/typercodes/commit/916bde8))

## [v2.19.3] — Dec 27, 2026
*Rewritten changelogs, full-width Discord embeds & input focus fix*

### Improvements
- impr(changelog): rewrote all 48 releases with clearer headings and color-coded badges on /changelog and the footer modal ([@klepacek](https://github.com/klepacek)) ([`668b4ad`](https://github.com/klepacek/typercodes/commit/668b4ad))
- impr(discord): removed squishing right-side thumbnails and reorganized #welcome, #announcements, #bugs-and-issues, and #changelog into full-width embeds ([@klepacek](https://github.com/klepacek)) ([`668b4ad`](https://github.com/klepacek/typercodes/commit/668b4ad))

### Fixes
- fix(ui): fixed the clipped inner focus outline cutting across the custom duration input suffix and sibling controls ([@klepacek](https://github.com/klepacek)) ([`668b4ad`](https://github.com/klepacek/typercodes/commit/668b4ad))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(css): applied no-focus-ring to inner inputs/buttons inside overflow-hidden wrappers and added outer focus-within:ring-1 ([@klepacek](https://github.com/klepacek)) ([`668b4ad`](https://github.com/klepacek/typercodes/commit/668b4ad))
- chore(discord): updated post-discord-changelog.mjs to emit Discord embed fields instead of squeezed description blocks ([@klepacek](https://github.com/klepacek)) ([`668b4ad`](https://github.com/klepacek/typercodes/commit/668b4ad))

## [v2.19.2] — Dec 27, 2026
*Result ID in URL on test completion*

### Features
- feat(results): updated the address bar to /r/<resultId> automatically when finishing a saved, unflagged test and restored / on restart ([@klepacek](https://github.com/klepacek)) ([`2d8336b`](https://github.com/klepacek/typercodes/commit/2d8336b))

### Improvements
- impr(results): added monochrome language icons to shared /r/[id] pages ([@klepacek](https://github.com/klepacek)) ([`2d8336b`](https://github.com/klepacek/typercodes/commit/2d8336b))

### Fixes
- fix(results): allowed signed-in owners with private profiles to refresh their own /r/<resultId> URL without exposing it publicly ([@klepacek](https://github.com/klepacek)) ([`2d8336b`](https://github.com/klepacek/typercodes/commit/2d8336b))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(race): added monotonic runSeqRef guard so immediate restarts ignore stale in-flight POST /api/results responses ([@klepacek](https://github.com/klepacek)) ([`2d8336b`](https://github.com/klepacek/typercodes/commit/2d8336b))
- refactor(header): updated handleGoHome to restore / and emit typercodes:home-reset from /r/<id> result views ([@klepacek](https://github.com/klepacek)) ([`2d8336b`](https://github.com/klepacek/typercodes/commit/2d8336b))

## [v2.19.1] — Dec 27, 2026
*Google Search favicons, 40-language OG card & metadata sync*

### Fixes
- fix(seo): generated transparent multi-size favicons (32, 48, 96, 180, 192, 512px) and a 3-size favicon.ico (16/32/48) for Google Search ([@klepacek](https://github.com/klepacek)) ([`eeffa00`](https://github.com/klepacek/typercodes/commit/eeffa00))
- fix(og): re-rendered the 1200x630 OpenGraph card to display 40 languages and live 1v1 races ([@klepacek](https://github.com/klepacek)) ([`eeffa00`](https://github.com/klepacek/typercodes/commit/eeffa00))
- fix(theme): added all 8 v2.17 themes to the inline pre-hydration script so colors never flash on reload ([@klepacek](https://github.com/klepacek)) ([`eeffa00`](https://github.com/klepacek/typercodes/commit/eeffa00))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- chore(seo): added alternates.canonical, bumped icon (?v=6) and OG (?v=4) cache keys, and updated manifest.ts icons ([@klepacek](https://github.com/klepacek)) ([`eeffa00`](https://github.com/klepacek/typercodes/commit/eeffa00))
- docs: synced README.md (proxy.ts, 22 themes, security hardening) and root CHANGELOG.md ([@klepacek](https://github.com/klepacek)) ([`eeffa00`](https://github.com/klepacek/typercodes/commit/eeffa00))

## [v2.19.0] — Dec 27, 2026
*Compositional code generator, working modifiers & tooltips*

### Features
- feat(generator): added compositional procedural synthesis across 30 languages with crypto-seeded PRNG and expanded parameter/threshold entropy ([@klepacek](https://github.com/klepacek)) ([`cb97e0e`](https://github.com/klepacek/typercodes/commit/cb97e0e))
- feat(ui): added instant CustomTooltip hover explanations to @ comments, # types, {} symbols, and () auto-close ([@klepacek](https://github.com/klepacek)) ([`cb97e0e`](https://github.com/klepacek/typercodes/commit/cb97e0e))

### Fixes
- fix(modifiers): made @ comments, # types, and {} symbols strictly functional via string-aware comment stripping, type omission, and symbol boosting ([@klepacek](https://github.com/klepacek)) ([`cb97e0e`](https://github.com/klepacek/typercodes/commit/cb97e0e))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- perf(generator): added cryptoSeed() using globalThis.crypto.getRandomValues and fingerprint de-duplication with up to 4 automatic re-rolls ([@klepacek](https://github.com/klepacek)) ([`cb97e0e`](https://github.com/klepacek/typercodes/commit/cb97e0e))
- fix(packs): replaced hardcoded comments[0] in packs/python.ts with randomized fn.comment and fixed TS return object type-stripping edge case ([@klepacek](https://github.com/klepacek)) ([`cb97e0e`](https://github.com/klepacek/typercodes/commit/cb97e0e))

## [v2.18.0] — Dec 27, 2026
*Official monochrome language icons & 40 languages*

### Features
- feat(ui): replaced generic </> and globe badges with official monochrome SVG language icons across profiles, canvas, palette, settings, leaderboard, race lobby, and about ([@klepacek](https://github.com/klepacek)) ([`6934a7c`](https://github.com/klepacek/typercodes/commit/6934a7c))
- feat(languages): expanded from 28 to 40 languages adding R, Julia, OCaml, F#, Clojure, Perl, Groovy, Solidity, Dockerfile, Terraform, TOML, and PowerShell ([@klepacek](https://github.com/klepacek)) ([`6934a7c`](https://github.com/klepacek/typercodes/commit/6934a7c))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(icons): added LanguageIcon.tsx with 35 simple-icons silhouettes + 5 geometric marks (zero runtime npm dependency) ([@klepacek](https://github.com/klepacek)) ([`6934a7c`](https://github.com/klepacek/typercodes/commit/6934a7c))
- feat(generator): added packs/extended.ts, tokenizer comment rules (#, ;, (* *)), drill prefixes, GitHub source seeds, and MobileSymbolBar presets ([@klepacek](https://github.com/klepacek)) ([`6934a7c`](https://github.com/klepacek/typercodes/commit/6934a7c))
- impr(ui): extended CustomSelectOption with optional icon nodes for searchable language dropdowns ([@klepacek](https://github.com/klepacek)) ([`6934a7c`](https://github.com/klepacek/typercodes/commit/6934a7c))

## [v2.17.0] — Dec 27, 2026
*9 coding fonts, 22 themes, custom controls & tag tooltips*

### Features
- feat(fonts): added 9 switchable coding fonts (JetBrains Mono, Fira Code, IBM Plex Mono, Roboto Mono, Source Code Pro, Inconsolata, Space Mono, Ubuntu Mono, System Mono) plus ligatures toggle ([@klepacek](https://github.com/klepacek)) ([`75fe45c`](https://github.com/klepacek/typercodes/commit/75fe45c))
- feat(themes): added 8 new themes (22 total), live 8-color custom theme builder, favorite themes, and random theme shuffling ([@klepacek](https://github.com/klepacek)) ([`75fe45c`](https://github.com/klepacek/typercodes/commit/75fe45c))
- feat(settings): added typed-text effects (keep/fade/hide/dots), show all lines, canvas width presets, speed units, decimal precision, strict space, and countdown warnings ([@klepacek](https://github.com/klepacek)) ([`75fe45c`](https://github.com/klepacek/typercodes/commit/75fe45c))
- feat(settings): added 'hide elements' section (key tips, out-of-focus warning, Caps Lock pill, PB confetti) ([@klepacek](https://github.com/klepacek)) ([`75fe45c`](https://github.com/klepacek/typercodes/commit/75fe45c))
- feat(ui): added instant portal hover tooltips explaining every rank, role, champion, and streak tag ([@klepacek](https://github.com/klepacek)) ([`2d0238c`](https://github.com/klepacek/typercodes/commit/2d0238c))

### Improvements
- impr(settings): restyled the settings quick-jump navbar as a full-width rounded bar with icons ([@klepacek](https://github.com/klepacek)) ([`74bf483`](https://github.com/klepacek/typercodes/commit/74bf483))
- impr(ui): replaced all native number, range, and color inputs with CustomNumberInput, CustomSlider, and CustomColorPicker ([@klepacek](https://github.com/klepacek)) ([`5340145`](https://github.com/klepacek/typercodes/commit/5340145))

### Fixes
- fix(favicon): updated favicon to bold transparent tc monogram (?v=5) ([@klepacek](https://github.com/klepacek)) ([`b0c253e`](https://github.com/klepacek/typercodes/commit/b0c253e))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(ui): introduced describeUserTag helper in gamification.ts and portal-rendered CustomTooltip component ([@klepacek](https://github.com/klepacek)) ([`2d0238c`](https://github.com/klepacek/typercodes/commit/2d0238c))
- refactor(settings): eliminated remaining native HTML form controls across Settings, TypingTest, and AdminDashboard ([@klepacek](https://github.com/klepacek)) ([`5340145`](https://github.com/klepacek/typercodes/commit/5340145))

## [v2.16.0] — Dec 27, 2026
*Admin 2FA, Turnstile, WAF, Zero Trust & CSP nonces*

### Security
- sec(auth): added optional TOTP two-factor authentication with QR enrollment and single-use recovery codes for admin accounts ([@klepacek](https://github.com/klepacek)) ([`0c039a2`](https://github.com/klepacek/typercodes/commit/0c039a2))
- sec(edge): enabled Cloudflare Turnstile on signup, WAF custom rules, edge rate limits, and Zero Trust Access in front of /admin ([@klepacek](https://github.com/klepacek)) ([`0c039a2`](https://github.com/klepacek/typercodes/commit/0c039a2))
- sec(csp): migrated to per-request 128-bit CSP script nonces, removing 'unsafe-inline' from script-src ([@klepacek](https://github.com/klepacek)) ([`0c039a2`](https://github.com/klepacek/typercodes/commit/0c039a2))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(next): migrated src/middleware.ts to Next.js 16 src/proxy.ts convention forwarding x-nonce into RootLayout ([@klepacek](https://github.com/klepacek)) ([`0c039a2`](https://github.com/klepacek/typercodes/commit/0c039a2))
- ci(security): added .github/dependabot.yml, .github/workflows/codeql.yml, and migrations/0018_admin_totp.sql ([@klepacek](https://github.com/klepacek)) ([`0c039a2`](https://github.com/klepacek/typercodes/commit/0c039a2))

## [v2.15.2] — Dec 27, 2026
*Platform security hardening & safer integrations*

### Security
- sec(http): tightened CSRF Origin/Fetch Metadata checks, COOP/HSTS headers, and private no-store caching on sensitive endpoints ([@klepacek](https://github.com/klepacek)) ([`3e0fb1c`](https://github.com/klepacek/typercodes/commit/3e0fb1c))
- sec(auth): equalized unknown-user login timing, enforced constant-time token checks, and invalidated session cache on password resets ([@klepacek](https://github.com/klepacek)) ([`3e0fb1c`](https://github.com/klepacek/typercodes/commit/3e0fb1c))
- sec(race): hardened live race rooms with CSRF checks, HMAC-signed HttpOnly guest cookies, and participant caps ([@klepacek](https://github.com/klepacek)) ([`3e0fb1c`](https://github.com/klepacek/typercodes/commit/3e0fb1c))
- sec(github): locked down custom GitHub snippet fetching with strict path regexes, redirect blocking, and 200 KB streaming caps ([@klepacek](https://github.com/klepacek)) ([`3e0fb1c`](https://github.com/klepacek/typercodes/commit/3e0fb1c))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- sec(exports): added CSV formula-injection escaping on account exports and rate limits across Discord sync, avatars, and results ([@klepacek](https://github.com/klepacek)) ([`3e0fb1c`](https://github.com/klepacek/typercodes/commit/3e0fb1c))

## [v2.15.1] — Dec 27, 2026
*Smart IDE auto-close skip-over & backtick tracking*

### Features
- feat(typing): upgraded auto-close pairs with a delimiter stack to type through or skip closed ), }, ], and quotes with zero error penalty ([@klepacek](https://github.com/klepacek)) ([`0fe8c8f`](https://github.com/klepacek/typercodes/commit/0fe8c8f))
- feat(dna): added backtick/template-literal (${, }`) tracking and category latency summaries (braces, arrows, quotes) ([@klepacek](https://github.com/klepacek)) ([`0fe8c8f`](https://github.com/klepacek/typercodes/commit/0fe8c8f))

### Fixes
- fix(dna): capped per-keystroke latency samples at 1500ms so pauses don't skew symbol averages ([@klepacek](https://github.com/klepacek)) ([`0fe8c8f`](https://github.com/klepacek/typercodes/commit/0fe8c8f))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- impr(ui): added quick () auto-close toggle to Pill 1 modifier bar and cleaned TS/JS != drill templates ([@klepacek](https://github.com/klepacek)) ([`0fe8c8f`](https://github.com/klepacek/typercodes/commit/0fe8c8f))

## [v2.15.0] — Dec 27, 2026
*Syntax DNA slowest sequences, line-shape realism & mobile symbol row*

### Features
- feat(dna): tracks bracket clusters, multi-char operators (=>, ->, !=, </, :=, ::, &&, ?.) and shift jumps with one-click drills ([@klepacek](https://github.com/klepacek)) ([`3977894`](https://github.com/klepacek/typercodes/commit/3977894))
- feat(generator): added mixed line-shape rhythm combining short guard lines with longer compound identifiers ([@klepacek](https://github.com/klepacek)) ([`3977894`](https://github.com/klepacek/typercodes/commit/3977894))
- feat(race): added persistent 'hide opponent' toggle for ghost cursors and progress bars in duels ([@klepacek](https://github.com/klepacek)) ([`3977894`](https://github.com/klepacek/typercodes/commit/3977894))

### Improvements
- impr(github): GitHub mode now extracts complete single functions/methods normalized to 4-space indentation ([@klepacek](https://github.com/klepacek)) ([`3977894`](https://github.com/klepacek/typercodes/commit/3977894))
- impr(mobile): upgraded MobileSymbolBar with language-aware operators and next-character highlighting ([@klepacek](https://github.com/klepacek)) ([`3977894`](https://github.com/klepacek/typercodes/commit/3977894))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(dna): added getSlowestSequences and getSymbolCategoryStats helpers in src/lib/scoring.ts ([@klepacek](https://github.com/klepacek)) ([`3977894`](https://github.com/klepacek/typercodes/commit/3977894))

## [v2.14.4] — Dec 27, 2026
*Crisper 1500×300 banners & exact 5:1 crop*

### Improvements
- impr(profile): upgraded banner exports to 1500×300 WebP (~225 KB) with 10 uploads/hour rate limiting ([@klepacek](https://github.com/klepacek)) ([`2c4d3e7`](https://github.com/klepacek/typercodes/commit/2c4d3e7))

### Fixes
- fix(profile): matched profile banner header and cropper preview to exact 5:1 aspect ratio ([@klepacek](https://github.com/klepacek)) ([`2c4d3e7`](https://github.com/klepacek/typercodes/commit/2c4d3e7))
- fix(profile): clamped pan/zoom edges (including wheel zoom) so users can't crop outside image bounds ([@klepacek](https://github.com/klepacek)) ([`2c4d3e7`](https://github.com/klepacek/typercodes/commit/2c4d3e7))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- sec(api): enforced D1-backed hourly rate limit on banner uploads inside /api/profile/me ([@klepacek](https://github.com/klepacek)) ([`2c4d3e7`](https://github.com/klepacek/typercodes/commit/2c4d3e7))

## [v2.14.3] — Dec 27, 2026
*Silent background Discord role auto-sync*

### Features
- feat(discord): added silent background bulk sync keeping everyone's WPM tier, Champion, and Supporter roles up to date ([@klepacek](https://github.com/klepacek)) ([`bac63d1`](https://github.com/klepacek/typercodes/commit/bac63d1))
- feat(discord): triggered instant role sync hooks on ranked PBs, #1 overtakes, supporter edits, and admin moderation actions ([@klepacek](https://github.com/klepacek)) ([`bac63d1`](https://github.com/klepacek/typercodes/commit/bac63d1))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- ci(discord): added /api/cron/discord-roles with smart diff skipping and scheduled GitHub Action runner ([@klepacek](https://github.com/klepacek)) ([`bac63d1`](https://github.com/klepacek/typercodes/commit/bac63d1))

## [v2.14.2] — Dec 27, 2026
*Logo & test icon reset from results screen*

### Fixes
- fix(header): clicking the top-left typer.codes logo or keyboard icon from results immediately starts a fresh test ([@klepacek](https://github.com/klepacek)) ([`2fe5899`](https://github.com/klepacek/typercodes/commit/2fe5899))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(typing): dispatched typercodes:home-reset custom window event handled inside TypingTest ([@klepacek](https://github.com/klepacek)) ([`2fe5899`](https://github.com/klepacek/typercodes/commit/2fe5899))

## [v2.14.1] — Dec 27, 2026
*Button hover contrast fix & 30s default timer*

### Fixes
- fix(css): fixed invisible dark-on-dark hover text on secondary buttons (Discord, Profile, Settings, Admin) ([@klepacek](https://github.com/klepacek)) ([`a3c5a04`](https://github.com/klepacek/typercodes/commit/a3c5a04))
- fix(typing): restored default timed test duration to 30s across desktop and mobile ([@klepacek](https://github.com/klepacek)) ([`a3c5a04`](https://github.com/klepacek/typercodes/commit/a3c5a04))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(css): resolved Tailwind v4 utility override conflict on .tc-mt-btn hover backgrounds ([@klepacek](https://github.com/klepacek)) ([`a3c5a04`](https://github.com/klepacek/typercodes/commit/a3c5a04))

## [v2.14.0] — Dec 27, 2026
*Discord linking, auto role sync & cleaner footer*

### Features
- feat(discord): added Discord OAuth2 linking with automatic WPM tier (60+ to 150+), #1 Champion, Supporter, and Creator role sync ([@klepacek](https://github.com/klepacek)) ([`d96b520`](https://github.com/klepacek/typercodes/commit/d96b520))

### Improvements
- impr(footer): added Discord invite icon and trimmed redundant navigation links from footer ([@klepacek](https://github.com/klepacek)) ([`d96b520`](https://github.com/klepacek/typercodes/commit/d96b520))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- ci(discord): added discord-changelog.yml workflow and scripts/post-discord-changelog.mjs webhook poster ([@klepacek](https://github.com/klepacek)) ([`d09d64e`](https://github.com/klepacek/typercodes/commit/d09d64e))

## [v2.13.5] — Dec 27, 2026
*TikTok & Instagram social links*

### Features
- feat(ui): added monochrome @typer.codes TikTok and Instagram links to the footer and About contact grid ([@klepacek](https://github.com/klepacek)) ([`c3d0096`](https://github.com/klepacek/typercodes/commit/c3d0096))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(icons): added inline SVG SocialIcons.tsx marks avoiding external icon bundle weight ([@klepacek](https://github.com/klepacek)) ([`c3d0096`](https://github.com/klepacek/typercodes/commit/c3d0096))

## [v2.13.4] — Dec 27, 2026
*Ad-blocker-resilient analytics & TikTok tracking*

### Features
- feat(analytics): added TikTok in-app browser detection and TikTok/YouTube referrer normalization ([@klepacek](https://github.com/klepacek)) ([`fa0c3d9`](https://github.com/klepacek/typercodes/commit/fa0c3d9))

### Improvements
- impr(mobile): defaulted first-time mobile visitors to 15s time mode for quicker completions ([@klepacek](https://github.com/klepacek)) ([`fa0c3d9`](https://github.com/klepacek/typercodes/commit/fa0c3d9))

### Fixes
- fix(analytics): moved telemetry beacon to /api/pulse so content blockers stop dropping visitor and test events ([@klepacek](https://github.com/klepacek)) ([`fa0c3d9`](https://github.com/klepacek/typercodes/commit/fa0c3d9))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- chore(api): kept /api/analytics/event as a compatibility alias forwarding to /api/pulse ([@klepacek](https://github.com/klepacek)) ([`fa0c3d9`](https://github.com/klepacek/typercodes/commit/fa0c3d9))

## [v2.13.3] — Dec 26, 2026
*Transparent favicons*

### Fixes
- fix(branding): removed dark square background from SVG, PNG, and ICO favicons while keeping iOS touch icon opaque ([@klepacek](https://github.com/klepacek)) ([`9fa261d`](https://github.com/klepacek/typercodes/commit/9fa261d))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- chore(assets): added public/icon.svg and bumped cache-busting query string to ?v=4 ([@klepacek](https://github.com/klepacek)) ([`9fa261d`](https://github.com/klepacek/typercodes/commit/9fa261d))

## [v2.13.2] — Dec 26, 2026
*Exclude custom & zen modes from rank & leaderboards*

### Fixes
- fix(ranking): excluded custom and zen runs from leaderboards, #1 detection, PBs, XP, achievements, streaks, and WPM histogram ([@klepacek](https://github.com/klepacek)) ([`c347628`](https://github.com/klepacek/typercodes/commit/c347628))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(sql): added mode NOT IN ('custom', 'zen') filter across /api/results, leaderboard, profile, and About queries ([@klepacek](https://github.com/klepacek)) ([`c347628`](https://github.com/klepacek/typercodes/commit/c347628))

## [v2.13.1] — Dec 26, 2026
*Grouped admin session manager*

### Features
- feat(admin): grouped active sessions by user with avatars, role tags, parsed browser/OS/device labels, filters, and one-click revoke ([@klepacek](https://github.com/klepacek)) ([`e9ebb80`](https://github.com/klepacek/typercodes/commit/e9ebb80))

### Security
- sec(auth): invalidated edge isolate session cache immediately on session revocation ([@klepacek](https://github.com/klepacek)) ([`e9ebb80`](https://github.com/klepacek/typercodes/commit/e9ebb80))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(admin): added user-agent parser utility and timeline view toggle keeping current admin device protected ([@klepacek](https://github.com/klepacek)) ([`e9ebb80`](https://github.com/klepacek/typercodes/commit/e9ebb80))

## [v2.13.0] — Dec 26, 2026
*Upgraded trolling toolkit & 100% custom UI controls*

### Features
- feat(admin): added searchable PlayerPicker and 5 new troll effects: flashbang, bouncing DVD logo, blur pulse, rainbow chaos, and fake lag ([@klepacek](https://github.com/klepacek)) ([`873bf6b`](https://github.com/klepacek/typercodes/commit/873bf6b))
- feat(ui): replaced native selects, checkboxes, and browser prompts with themed CustomSelect, CustomCheckbox, and modal dialogs ([@klepacek](https://github.com/klepacek)) ([`873bf6b`](https://github.com/klepacek/typercodes/commit/873bf6b))

### Fixes
- fix(troll): fixed forced all_caps/nospace funbox trolls and tuned earthquake/nausea/tiny/giant/runaway intensities ([@klepacek](https://github.com/klepacek)) ([`873bf6b`](https://github.com/klepacek/typercodes/commit/873bf6b))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(ui): centralized portal positioning and keyboard navigation across CustomSelect and PlayerPicker ([@klepacek](https://github.com/klepacek)) ([`873bf6b`](https://github.com/klepacek/typercodes/commit/873bf6b))

## [v2.12.0] — Dec 26, 2026
*Instant modals, route prefetching & edge caching*

### Improvements
- perf(ui): made Updates drawer, Command Palette, Support, and Changelog modals open synchronously with zero chunk delay ([@klepacek](https://github.com/klepacek)) ([`ec37a95`](https://github.com/klepacek/typercodes/commit/ec37a95))
- perf(nav): added idle/hover prefetching and client SWR caches on Leaderboard and Profile ([@klepacek](https://github.com/klepacek)) ([`ec37a95`](https://github.com/klepacek/typercodes/commit/ec37a95))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- perf(cache): added bounded isolate caches for sessions (15s), notifications (15s), leaderboards (20s), and settings (5m) with write invalidation ([@klepacek](https://github.com/klepacek)) ([`ec37a95`](https://github.com/klepacek/typercodes/commit/ec37a95))

## [v2.11.3] — Dec 26, 2026
*Smoother animations across the app*

### Improvements
- impr(motion): tuned global easing curves across buttons, inputs, modals, accordions, and theme transitions ([@klepacek](https://github.com/klepacek)) ([`a6c6ba8`](https://github.com/klepacek/typercodes/commit/a6c6ba8))
- impr(motion): added smooth drawer exit slide, focus-mode glides, snippet cross-fades, and staggered result reveals ([@klepacek](https://github.com/klepacek)) ([`a6c6ba8`](https://github.com/klepacek/typercodes/commit/a6c6ba8))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- impr(a11y): guarded motion utilities behind prefers-reduced-motion media queries in globals.css ([@klepacek](https://github.com/klepacek)) ([`a6c6ba8`](https://github.com/klepacek/typercodes/commit/a6c6ba8))

## [v2.11.2] — Dec 26, 2026
*Exit race button & room cleanup*

### Features
- feat(race): added Exit button to live races that transfers host status to the next player and cleans up empty rooms ([@klepacek](https://github.com/klepacek)) ([`96ff02b`](https://github.com/klepacek/typercodes/commit/96ff02b))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(api): added atomic room departure and host promotion logic in /api/race/[code] ([@klepacek](https://github.com/klepacek)) ([`96ff02b`](https://github.com/klepacek/typercodes/commit/96ff02b))

## [v2.11.1] — Dec 26, 2026
*Full red flagged rows & wider site layout*

### Improvements
- impr(ui): highlighted entire flagged rows in red across profile history, admin tables, and results banner ([@klepacek](https://github.com/klepacek)) ([`09a486f`](https://github.com/klepacek/typercodes/commit/09a486f))
- impr(layout): widened global container shell to 1536px for roomier desktop proportions ([@klepacek](https://github.com/klepacek)) ([`09a486f`](https://github.com/klepacek/typercodes/commit/09a486f))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(layout): aligned max-width containers across TypingTest, duels, Leaderboard, Profile, Settings, About, and Admin ([@klepacek](https://github.com/klepacek)) ([`09a486f`](https://github.com/klepacek/typercodes/commit/09a486f))

## [v2.11.0] — Dec 26, 2026
*Personal inbox & frameless 1v1 duels*

### Features
- feat(inbox): added automatic alerts for #1 overtakes, challenge results, rank-ups, achievements, and streak milestones ([@klepacek](https://github.com/klepacek)) ([`e893b3a`](https://github.com/klepacek/typercodes/commit/e893b3a))
- feat(duels): rebuilt live races and challenges around frameless DuelTypingCanvas with live opponent ghost cursors ([@klepacek](https://github.com/klepacek)) ([`e893b3a`](https://github.com/klepacek/typercodes/commit/e893b3a))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(db): added user_notifications table and GET/PATCH/DELETE /api/notifications endpoints ([@klepacek](https://github.com/klepacek)) ([`e893b3a`](https://github.com/klepacek/typercodes/commit/e893b3a))

## [v2.10.1] — Dec 26, 2026
*Avatars & tags in player search*

### Improvements
- impr(search): added player avatars (with GitHub fallback), roles, #1 RGB champion badge, and custom tags to search results ([@klepacek](https://github.com/klepacek)) ([`9f9018a`](https://github.com/klepacek/typercodes/commit/9f9018a))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(ui): shared UserTag and inferCustomTagIcon rendering between CommandPalette and Leaderboard search ([@klepacek](https://github.com/klepacek)) ([`9f9018a`](https://github.com/klepacek/typercodes/commit/9f9018a))

## [v2.10.0] — Dec 26, 2026
*Notification tabs, player search & anti-bot signup*

### Features
- feat(ui): split updates drawer into Inbox, Announcements, and Notifications with tags and unread counters ([@klepacek](https://github.com/klepacek)) ([`adbdd67`](https://github.com/klepacek/typercodes/commit/adbdd67))
- feat(search): added live player search in header, command palette, and leaderboard sidebar respecting privacy ([@klepacek](https://github.com/klepacek)) ([`adbdd67`](https://github.com/klepacek/typercodes/commit/adbdd67))

### Security
- sec(auth): added SHA-256 Proof-of-Work challenge, honeypot, dwell check, and disposable email blocking on signup ([@klepacek](https://github.com/klepacek)) ([`adbdd67`](https://github.com/klepacek/typercodes/commit/adbdd67))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(api): added /api/players/search endpoint and replay-protected anti-bot verifier in src/lib/auth/antibot.ts ([@klepacek](https://github.com/klepacek)) ([`adbdd67`](https://github.com/klepacek/typercodes/commit/adbdd67))

## [v2.9.1] — Dec 26, 2026
*Persistent live race rooms across isolates*

### Fixes
- fix(race): fixed 'room not found' errors when friends joined newly created rooms across Worker isolates ([@klepacek](https://github.com/klepacek)) ([`0c5db3c`](https://github.com/klepacek/typercodes/commit/0c5db3c))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(db): migrated race state from in-memory Maps to D1 race_rooms and race_participants tables with adaptive polling ([@klepacek](https://github.com/klepacek)) ([`0c5db3c`](https://github.com/klepacek/typercodes/commit/0c5db3c))

## [v2.9.0] — Dec 26, 2026
*Admin supporters manager & removed collections*

### Features
- feat(admin): added Supporters list editor and configurable Donation URL wired live to /about and Support modal ([@klepacek](https://github.com/klepacek)) ([`6d543a8`](https://github.com/klepacek/typercodes/commit/6d543a8))

### Fixes
- fix(cleanup): removed snippet collections routes, nav links, and UI ([@klepacek](https://github.com/klepacek)) ([`6d543a8`](https://github.com/klepacek/typercodes/commit/6d543a8))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- chore(db): dropped snippet_collections and collection_items tables to streamline schema ([@klepacek](https://github.com/klepacek)) ([`6d543a8`](https://github.com/klepacek/typercodes/commit/6d543a8))

## [v2.8.1] — Dec 26, 2026
*Redesigned OG banner & GitHub icons*

### Improvements
- impr(og): redesigned 1200x630 Serika Dark social preview card with live coding mockup (?v=3) ([@klepacek](https://github.com/klepacek)) ([`019a094`](https://github.com/klepacek/typercodes/commit/019a094))
- impr(ui): swapped arrow icons for GitHub Octocat marks on profile links and footer ([@klepacek](https://github.com/klepacek)) ([`019a094`](https://github.com/klepacek/typercodes/commit/019a094))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- chore(assets): added standalone GithubIcon component and bumped OG image query string ([@klepacek](https://github.com/klepacek)) ([`019a094`](https://github.com/klepacek/typercodes/commit/019a094))

## [v2.8.0] — Dec 26, 2026
*Custom banners & clearer profile actions*

### Features
- feat(profile): added custom profile banner uploads with interactive cropping and auto-compression ([@klepacek](https://github.com/klepacek)) ([`88c9cc5`](https://github.com/klepacek/typercodes/commit/88c9cc5))

### Improvements
- impr(profile): underlined external links, turned Share/Card PNG/Edit into pill buttons, and sorted unlocked achievements first ([@klepacek](https://github.com/klepacek)) ([`88c9cc5`](https://github.com/klepacek/typercodes/commit/88c9cc5))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(db): stored banners in separate user_banners table to keep non-profile user queries lightweight ([@klepacek](https://github.com/klepacek)) ([`88c9cc5`](https://github.com/klepacek/typercodes/commit/88c9cc5))

## [v2.7.0] — Dec 26, 2026
*Dynamic OG cards, streaks, Syntax DNA charts & challenges*

### Features
- feat(og): added dynamic 1200x630 PNG share cards for profiles, results, and head-to-head challenges ([@klepacek](https://github.com/klepacek)) ([`561bc3c`](https://github.com/klepacek/typercodes/commit/561bc3c))
- feat(streaks): added daily typing streaks across header, leaderboards, and profiles with optional email reminders ([@klepacek](https://github.com/klepacek)) ([`561bc3c`](https://github.com/klepacek/typercodes/commit/561bc3c))
- feat(dna): added interactive per-symbol accuracy/latency trend charts and improvement deltas ([@klepacek](https://github.com/klepacek)) ([`561bc3c`](https://github.com/klepacek/typercodes/commit/561bc3c))
- feat(challenge): added shareable /challenge/[slug] links with deterministic snippet replay and ghost pace bar ([@klepacek](https://github.com/klepacek)) ([`561bc3c`](https://github.com/klepacek/typercodes/commit/561bc3c))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(og): implemented pure-TypeScript bitmap PNG renderer in src/lib/ogPng.ts (zero native/WASM image deps) ([@klepacek](https://github.com/klepacek)) ([`561bc3c`](https://github.com/klepacek/typercodes/commit/561bc3c))

## [v2.6.1] — Dec 26, 2026
*Smooth profile edit toggle*

### Fixes
- fix(profile): stopped Edit profile / Close editor button from jumping horizontally and animated drawer smoothly ([@klepacek](https://github.com/klepacek)) ([`5a74c58`](https://github.com/klepacek/typercodes/commit/5a74c58))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- impr(css): layered overlapping grid labels for stable width and used CSS grid-template-rows accordion transition ([@klepacek](https://github.com/klepacek)) ([`5a74c58`](https://github.com/klepacek/typercodes/commit/5a74c58))

## [v2.6.0] — Dec 26, 2026
*Profile customization, #1 RGB badge & quiet errors*

### Features
- feat(profile): added 6 banner presets, accent colors, 4 avatar rings, keyboard, favorite language, quote, and featured badge ([@klepacek](https://github.com/klepacek)) ([`1177266`](https://github.com/klepacek/typercodes/commit/1177266))
- feat(leaderboard): added smooth RGB cycling level badge for the #1 ranked player ([@klepacek](https://github.com/klepacek)) ([`1177266`](https://github.com/klepacek/typercodes/commit/1177266))

### Fixes
- fix(audio): turned error sounds off by default with one-time migration for existing browsers ([@klepacek](https://github.com/klepacek)) ([`1177266`](https://github.com/klepacek/typercodes/commit/1177266))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(css): added animated RGB gradient keyframe utility and live preview state inside Edit profile tabs ([@klepacek](https://github.com/klepacek)) ([`1177266`](https://github.com/klepacek/typercodes/commit/1177266))

## [v2.5.0] — Dec 26, 2026
*Profile privacy, email codes & reorganized admin*

### Features
- feat(privacy): added per-section profile visibility toggles enforced across profile API, OG metadata, and leaderboards ([@klepacek](https://github.com/klepacek)) ([`ad3be17`](https://github.com/klepacek/typercodes/commit/ad3be17))
- feat(auth): added 2-step 6-digit email verification codes via Resend during registration ([@klepacek](https://github.com/klepacek)) ([`ad3be17`](https://github.com/klepacek/typercodes/commit/ad3be17))
- feat(admin): reorganized admin panel into grouped sidebar workspace with bulk actions and prank presets ([@klepacek](https://github.com/klepacek)) ([`ad3be17`](https://github.com/klepacek/typercodes/commit/ad3be17))

### Fixes
- fix(db): removed run playback recordings and dropped test_recordings table ([@klepacek](https://github.com/klepacek)) ([`ad3be17`](https://github.com/klepacek/typercodes/commit/ad3be17))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- sec(auth): stored SHA-256 hashed verification codes with 15m TTL, attempt caps, and 45s resend cooldown ([@klepacek](https://github.com/klepacek)) ([`ad3be17`](https://github.com/klepacek/typercodes/commit/ad3be17))

## [v2.4.0] — Dec 26, 2026
*Performance overhaul & pro admin tools*

### Features
- feat(admin): added System tab with DB latency metrics, cleanup actions, Results Explorer, and JSON backups ([@klepacek](https://github.com/klepacek)) ([`4ad9d12`](https://github.com/klepacek/typercodes/commit/4ad9d12))

### Improvements
- perf(db): eliminated ~2s D1 cold-start DDL overhead and added isolate caches, edge headers, and query indexes ([@klepacek](https://github.com/klepacek)) ([`4ad9d12`](https://github.com/klepacek/typercodes/commit/4ad9d12))
- perf(typing): memoized non-active code lines and removed per-char CSS transitions for snappier typing ([@klepacek](https://github.com/klepacek)) ([`4ad9d12`](https://github.com/klepacek/typercodes/commit/4ad9d12))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- perf(bundle): lazy-loaded ResultsView and closed-by-default global modals via DeferredModals ([@klepacek](https://github.com/klepacek)) ([`4ad9d12`](https://github.com/klepacek/typercodes/commit/4ad9d12))

## [v2.3.1] — Dec 26, 2026
*Lower achievement thresholds & unslop profile*

### Improvements
- impr(ranks): rebalanced speed tier brackets (0-115+ wpm) and achievement targets for real code typing ([@klepacek](https://github.com/klepacek)) ([`a20720d`](https://github.com/klepacek/typercodes/commit/a20720d))
- impr(profile): refined 7×12 calendar activity heatmap, hairline personal bests, monospace keycaps, and progress bars ([@klepacek](https://github.com/klepacek)) ([`a20720d`](https://github.com/klepacek/typercodes/commit/a20720d))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- perf(ui): switched profile rank bar animation to GPU scaleX transform ([@klepacek](https://github.com/klepacek)) ([`a20720d`](https://github.com/klepacek/typercodes/commit/a20720d))

## [v2.3.0] — Dec 26, 2026
*Run replay recordings & strict SemVer versioning*

### Features
- feat(admin): added delta-encoded keystroke recordings and interactive Run Replay modal (retired in v2.5.0) ([@klepacek](https://github.com/klepacek)) ([`5c7e906`](https://github.com/klepacek/typercodes/commit/5c7e906))

### Improvements
- chore(version): adopted strict MAJOR.MINOR.PATCH SemVer derived from CHANGELOG_ENTRIES ([@klepacek](https://github.com/klepacek)) ([`5c7e906`](https://github.com/klepacek/typercodes/commit/5c7e906))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- chore(scripts): added scripts/bump-version.mjs with npm run version:patch|minor|major helpers ([@klepacek](https://github.com/klepacek)) ([`5c7e906`](https://github.com/klepacek/typercodes/commit/5c7e906))

## [v2.2.1] — Dec 26, 2026
*About credits/supporters & unified analytics bars*

### Improvements
- impr(about): simplified credits section and moved supporters into a flat multi-column grid ([@klepacek](https://github.com/klepacek)) ([`1b2626d`](https://github.com/klepacek/typercodes/commit/1b2626d))
- impr(admin): unified analytics bar charts and displayed full country names instead of ISO codes ([@klepacek](https://github.com/klepacek)) ([`2fb8b9e`](https://github.com/klepacek/typercodes/commit/2fb8b9e))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(admin): normalized country formatting via Intl.DisplayNames ([@klepacek](https://github.com/klepacek)) ([`2fb8b9e`](https://github.com/klepacek/typercodes/commit/2fb8b9e))

## [v2.2.0] — Dec 26, 2026
*Mobile optimization & analytics v2*

### Features
- feat(mobile): added compact responsive header, scaled font, quick symbol bar, and reachable restart button ([@klepacek](https://github.com/klepacek)) ([`1d3a6e8`](https://github.com/klepacek/typercodes/commit/1d3a6e8))
- feat(analytics): added unique daily visitors, bounce rate, conversion funnel, hourly/daily trends, filters, and CSV export ([@klepacek](https://github.com/klepacek)) ([`1d3a6e8`](https://github.com/klepacek/typercodes/commit/1d3a6e8))

### Fixes
- fix(mobile): fixed Android Gboard, iOS Safari, and Reddit WebView input handling and focus zoom ([@klepacek](https://github.com/klepacek)) ([`1d3a6e8`](https://github.com/klepacek/typercodes/commit/1d3a6e8))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- refactor(input): unified mobile IME/Unidentified keystrokes through a single textarea with smart-quote normalization ([@klepacek](https://github.com/klepacek)) ([`1d3a6e8`](https://github.com/klepacek/typercodes/commit/1d3a6e8))

## [v2.1.2] — Dec 25, 2026
*{t.c} brand mark & supporter credits*

### Features
- feat(branding): rolled out the {t.c} keyboard-frame logo across header, favicons, OG image, and PNG result cards ([@klepacek](https://github.com/klepacek)) ([`31cd692`](https://github.com/klepacek/typercodes/commit/31cd692))
- feat(about): added Pacewoven playtester credit and supporter acknowledgements ([@klepacek](https://github.com/klepacek)) ([`31cd692`](https://github.com/klepacek/typercodes/commit/31cd692))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- chore(assets): regenerated apple-touch-icon.png, icon-512.png, and og-image.png assets ([@klepacek](https://github.com/klepacek)) ([`31cd692`](https://github.com/klepacek/typercodes/commit/31cd692))

## [v2.1.1] — Dec 25, 2026
*Instant 0ms test restarts & GitHub prefetch*

### Improvements
- perf(typing): moved procedural code generation to client-side synchronous execution for instant 0ms restarts ([@klepacek](https://github.com/klepacek)) ([`689f740`](https://github.com/klepacek/typercodes/commit/689f740))
- perf(github): added background prefetching so consecutive GitHub mode tests load instantly ([@klepacek](https://github.com/klepacek)) ([`689f740`](https://github.com/klepacek/typercodes/commit/689f740))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- perf(ui): eliminated loading spinner roundtrip on procedural restart via local generateProceduralSnippet call ([@klepacek](https://github.com/klepacek)) ([`689f740`](https://github.com/klepacek/typercodes/commit/689f740))

## [v2.1.0] — Dec 25, 2026
*Live analytics, guest stats & high contrast*

### Features
- feat(analytics): added privacy-safe daily visitor, page view, test start/completion, and referrer tracking ([@klepacek](https://github.com/klepacek)) ([`74d3ef6`](https://github.com/klepacek/typercodes/commit/74d3ef6))
- feat(stats): persisted anonymous guest runs for accurate global stats while excluding them from leaderboards ([@klepacek](https://github.com/klepacek)) ([`74d3ef6`](https://github.com/klepacek/typercodes/commit/74d3ef6))
- feat(theme): added High Contrast toggle and High Contrast Dark theme for sharper untyped code ([@klepacek](https://github.com/klepacek)) ([`74d3ef6`](https://github.com/klepacek/typercodes/commit/74d3ef6))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- docs(repo): polished README, LICENSE, CONTRIBUTING, SECURITY, and GitHub templates ([@klepacek](https://github.com/klepacek)) ([`0b4780c`](https://github.com/klepacek/typercodes/commit/0b4780c))

## [v2.0.1] — Dec 25, 2026
*GitHub snippet cleaner, zen mode & modal fixes*

### Features
- feat(github): stripped license headers, block comments, docstrings, and stray leading spaces from GitHub mode ([@klepacek](https://github.com/klepacek)) ([`da84bb2`](https://github.com/klepacek/typercodes/commit/da84bb2))
- feat(changelog): added footer changelog modal and standalone /changelog route ([@klepacek](https://github.com/klepacek)) ([`9becb35`](https://github.com/klepacek/typercodes/commit/9becb35))

### Fixes
- fix(typing): fixed Shift + Enter in zen mode opening results instead of clearing typed text ([@klepacek](https://github.com/klepacek)) ([`9becb35`](https://github.com/klepacek/typercodes/commit/9becb35))
- fix(ui): fixed modal backdrops clipping inside the page container instead of filling the viewport ([@klepacek](https://github.com/klepacek)) ([`9becb35`](https://github.com/klepacek/typercodes/commit/9becb35))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- chore(domain): configured canonical www→apex redirect, custom domains, and reserved creator handle klepacek ([@klepacek](https://github.com/klepacek)) ([`d443e21`](https://github.com/klepacek/typercodes/commit/d443e21))
- chore(seo): switched share URLs to typer.codes and finalized launch metadata ([@klepacek](https://github.com/klepacek)) ([`6fdb0e1`](https://github.com/klepacek/typercodes/commit/6fdb0e1))

## [v2.0.0] — Dec 25, 2026
*Public launch on typer.codes*

### Features
- feat(branding): shipped theme-adaptive t=c mark, favicons, PWA manifest, and OpenGraph social card ([@klepacek](https://github.com/klepacek)) ([`79beb8e`](https://github.com/klepacek/typercodes/commit/79beb8e))
- feat(tags): unified solid Monkeytype-style tags for ranks, roles, and custom labels ([@klepacek](https://github.com/klepacek)) ([`79beb8e`](https://github.com/klepacek/typercodes/commit/79beb8e))
- feat(auth): added Resend forgot-password flow, single-email signup, and password visibility toggles ([@klepacek](https://github.com/klepacek)) ([`79beb8e`](https://github.com/klepacek/typercodes/commit/79beb8e))

### Security
- sec(admin): returned stealth 404 to unauthorized admin requests, added D1 rate limits, CSRF checks, and CSP/HSTS headers ([@klepacek](https://github.com/klepacek)) ([`79beb8e`](https://github.com/klepacek/typercodes/commit/79beb8e))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- fix(db): fixed stale column migration guard on HMR and added safeJson wrapper ([@klepacek](https://github.com/klepacek)) ([`d081a73`](https://github.com/klepacek/typercodes/commit/d081a73))
- fix(typing): moved liveCorrectChars useMemo above early return to satisfy Rules of Hooks ([@klepacek](https://github.com/klepacek)) ([`202d4ef`](https://github.com/klepacek/typercodes/commit/202d4ef))
- feat(domains): bound typer.codes and www.typer.codes custom domains on Cloudflare Workers ([@klepacek](https://github.com/klepacek)) ([`51644e0`](https://github.com/klepacek/typercodes/commit/51644e0))

## [v1.1.0] — Dec 25, 2026
*28 languages, profiles & Monkeytype-style polish*

### Features
- feat(languages): expanded to 28 programming languages with 185+ procedural archetypes across 20 domains ([@klepacek](https://github.com/klepacek)) ([`7a3de0a`](https://github.com/klepacek/typercodes/commit/7a3de0a))
- feat(profile): added avatar cropper/uploader, typing speed ranks, 15 achievements, and moderation filter ([@klepacek](https://github.com/klepacek)) ([`b465fc1`](https://github.com/klepacek/typercodes/commit/b465fc1))

### Improvements
- impr(ui): redesigned leaderboard, settings, About histogram, Esc command palette, and centered Support card ([@klepacek](https://github.com/klepacek)) ([`bf988ed`](https://github.com/klepacek/typercodes/commit/bf988ed))

### Fixes
- fix(typing): smoothed Tab + Enter restart crossfade and centered restart tooltip ([@klepacek](https://github.com/klepacek)) ([`c8bc9e9`](https://github.com/klepacek/typercodes/commit/c8bc9e9))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(admin): added moderation suite and vojtikk creator profile setup ([@klepacek](https://github.com/klepacek)) ([`4c8470c`](https://github.com/klepacek/typercodes/commit/4c8470c))
- fix(about): aligned WPM histogram labels on CSS grid and clarified caption ([@klepacek](https://github.com/klepacek)) ([`2ef3cc3`](https://github.com/klepacek/typercodes/commit/2ef3cc3))
- feat(ui): built centered Monkeytype-style Support overlay modal ([@klepacek](https://github.com/klepacek)) ([`95ea490`](https://github.com/klepacek/typercodes/commit/95ea490))

## [v1.0.0] — Dec 25, 2026
*Initial release*

### Features
- feat(engine): core coding typing engine with smooth caret, live GitHub mode, Syntax DNA, and weak-symbol drills ([@klepacek](https://github.com/klepacek)) ([`9b866f4`](https://github.com/klepacek/typercodes/commit/9b866f4))
- feat(multiplayer): live SSE code races, 13 themes, 16 synthesized Web Audio sound packs, and pace caret ([@klepacek](https://github.com/klepacek)) ([`f724c38`](https://github.com/klepacek/typercodes/commit/f724c38))

### Improvements
- impr(theme): matched Monkeytype Serika Dark palette, 30px code font, 3-pill modifier bar, and focus mode ([@klepacek](https://github.com/klepacek)) ([`f186f80`](https://github.com/klepacek/typercodes/commit/f186f80))

### Nerd stuff
These changes will not be visible to users, but are included for completeness and to credit contributors.

- feat(infra): deployed Next.js App Router on Cloudflare Workers + D1 via vinext with local SQLite fallback ([@klepacek](https://github.com/klepacek)) ([`78fac7b`](https://github.com/klepacek/typercodes/commit/78fac7b))
- impr(typing): added liquid caret glide, disabled ligatures, word-safe wrapping, and Tab restart highlight ([@klepacek](https://github.com/klepacek)) ([`cd0fdc9`](https://github.com/klepacek/typercodes/commit/cd0fdc9))
- fix(auth): hid unconfigured GitHub OAuth and read secrets from Workers runtime env ([@klepacek](https://github.com/klepacek)) ([`219b0d5`](https://github.com/klepacek/typercodes/commit/219b0d5))
- impr(ui): boosted typed comment contrast across all themes and layered tc-* CSS rules ([@klepacek](https://github.com/klepacek)) ([`0c522c8`](https://github.com/klepacek/typercodes/commit/0c522c8))
