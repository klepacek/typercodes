export interface ChangelogChange {
  kind: "feat" | "fix" | "security";
  text: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  changes: ChangelogChange[];
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: "v2.19.2",
    date: "Dec 27, 2026",
    title: "result id in url on test completion",
    changes: [
      {
        kind: "feat",
        text: "Finishing a saved, unflagged test now updates the address bar to /r/<resultId> automatically (and cleanly restores / when restarting or returning home).",
      },
      {
        kind: "fix",
        text: "Private-profile owners can now refresh and view their own /r/<resultId> URL while keeping it hidden from public viewers and OG crawlers, and added language icons to shared result pages.",
      },
    ],
  },
  {
    version: "v2.19.1",
    date: "Dec 27, 2026",
    title: "google search favicons, refreshed og card, metadata & docs sync",
    changes: [
      {
        kind: "fix",
        text: "Generated crisp transparent multi-size favicons (32×32, 48×48, 96×96, 180×180, 192×192, 512×512) and a proper 3-size favicon.ico (16/32/48) to meet Google Search favicon guidelines.",
      },
      {
        kind: "fix",
        text: "Refreshed the 1200×630 OpenGraph preview card (40 languages · procedural & GitHub code · live 1v1 races), updated SEO/JSON-LD/manifest descriptions, added canonical URL metadata, and synced README.md and CHANGELOG.md.",
      },
      {
        kind: "fix",
        text: "Added all 8 v2.17 themes (One Dark, Kanagawa, Ayu Dark, Everforest, Matrix, Stealth, Nord Light, Catppuccin Latte) to the inline pre-hydration script to prevent any flash on reload.",
      },
    ],
  },
  {
    version: "v2.19.0",
    date: "Dec 27, 2026",
    title: "compositional code generator, working modifiers & clearer tooltips",
    changes: [
      {
        kind: "feat",
        text: "Added a compositional procedural code synthesizer (30 languages, 8 dynamic shapes, crypto-seeded PRNG, expanded parameter/threshold entropy, and randomized body blocks) so consecutive tests stay genuinely varied.",
      },
      {
        kind: "fix",
        text: "Made @ comments, # types, and {} symbols strictly functional across generated code via both compositional synthesis and a string-aware modifier post-processor (comments stripped cleanly when off, types omitted/simplified when off, denser operators/ternaries/bitwise syntax when symbols is on).",
      },
      {
        kind: "feat",
        text: "Expanded anti-repeat memory (last 10 archetypes, 14 domains persisted across language switches and refreshes via sessionStorage, and 16 snippet fingerprints with automatic re-rolling).",
      },
      {
        kind: "feat",
        text: "Added instant custom tooltips to @ comments, # types, {} symbols, and () auto-close so every modifier toggle clearly explains what it changes.",
      },
    ],
  },
  {
    version: "v2.18.0",
    date: "Dec 27, 2026",
    title: "official monochrome language icons & 40 languages",
    changes: [
      {
        kind: "feat",
        text: "Replaced generic </> and globe language indicators with crisp monochrome official language SVG icons across profiles, personal bests, test history, typing canvas, command palette, settings, leaderboard, race lobby, and about page.",
      },
      {
        kind: "feat",
        text: "Expanded from 28 to 40 programming and config languages: added R, Julia, OCaml, F#, Clojure, Perl, Groovy, Solidity, Dockerfile, Terraform (HCL), TOML, and PowerShell with multi-archetype procedural generators, syntax highlighting, comment rules, mobile symbol presets, and curated GitHub source seeds.",
      },
    ],
  },
  {
    version: "v2.17.0",
    date: "Dec 27, 2026",
    title: "fonts, custom theme builder, 22 themes & deep customization settings",
    changes: [
      {
        kind: "feat",
        text: "Added 9 switchable coding font families (JetBrains Mono, Fira Code, IBM Plex Mono, Roboto Mono, Source Code Pro, Inconsolata, Space Mono, Ubuntu Mono, System Mono) plus a code ligatures toggle.",
      },
      {
        kind: "feat",
        text: "Added 8 new developer themes (One Dark, Kanagawa, Ayu Dark, Everforest, Matrix, Stealth, Nord Light, Catppuccin Latte), a live 8-color custom theme builder, favorite themes, and random theme shuffling.",
      },
      {
        kind: "feat",
        text: "Added typed effect modes (keep, fade, hide, dots), show all lines, canvas width presets, speed units (wpm/cpm/wps/cps), decimal precision, graph Y-axis zoom, strict space, code unindent toggle, and timed countdown audio warnings.",
      },
      {
        kind: "feat",
        text: "Added a new 'hide elements' section for key tips, out-of-focus blur warning, Caps Lock warning pill, and subtle theme-matched PB confetti.",
      },
    ],
  },
  {
    version: "v2.16.0",
    date: "Dec 27, 2026",
    title: "admin 2fa, turnstile, waf, zero trust & csp nonces",
    changes: [
      {
        kind: "security",
        text: "Added optional TOTP two-factor authentication (QR enrollment + single-use recovery codes) for admin accounts in Admin → Settings.",
      },
      {
        kind: "security",
        text: "Enabled Cloudflare Turnstile managed bot protection on registration alongside Cloudflare WAF custom rules, edge rate limiting, and Zero Trust Access on admin routes.",
      },
      {
        kind: "security",
        text: "Migrated to Next.js 16 proxy.ts convention with per-request CSP script nonces, removing 'unsafe-inline' from script-src.",
      },
      {
        kind: "security",
        text: "Enabled automated repository security with Dependabot, CodeQL scanning, secret scanning with push protection, and main branch protection.",
      },
    ],
  },
  {
    version: "v2.15.2",
    date: "Dec 27, 2026",
    title: "platform security hardening & safer integrations",
    changes: [
      {
        kind: "security",
        text: "Tightened CSRF origin validation, HTTP security headers (CSP, COOP, HSTS behind proxy), and private no-store caching across sensitive account and API routes.",
      },
      {
        kind: "security",
        text: "Hardened authentication, password reset, and OAuth flows with constant-time token and login verification, immediate session cache invalidation, verified-email checks, and safe redirect handling.",
      },
      {
        kind: "security",
        text: "Protected live code race rooms with origin checks, signed guest session cookies, participant caps, and stricter input and rate-limit enforcement.",
      },
      {
        kind: "security",
        text: "Hardened external GitHub snippet fetching with strict path validation, response size caps, redirect blocking, and unauthenticated custom URL lookups.",
      },
      {
        kind: "security",
        text: "Added CSV formula-injection protection on data exports, stricter theme/URL/profile validation, and additional rate limits across account, Discord sync, and result submission endpoints.",
      },
    ],
  },
  {
    version: "v2.15.1",
    date: "Dec 27, 2026",
    title: "smart ide auto-close skip-over, backtick tracking & category latency summary",
    changes: [
      {
        kind: "feat",
        text: "Upgraded IDE auto-close pairs with a delimiter stack so you can either type through or skip past editor-closed ), }, ], and quotes (including pressing Enter) with zero error or Syntax DNA hesitation penalty, plus a quick '() auto-close' toggle in the top modifier bar.",
      },
      {
        kind: "feat",
        text: "Added backtick and template-literal (${, }`) sequence tracking, a category latency summary (braces, arrows, quotes & backticks) inside Syntax DNA, and highlighted slow-but-accurate symbols.",
      },
      {
        kind: "fix",
        text: "Capped per-keystroke latency samples at 1500ms so pauses don't skew symbol averages, and polished the TS/JS != and backtick drill templates.",
      },
    ],
  },
  {
    version: "v2.15.0",
    date: "Dec 27, 2026",
    title: "syntax dna slowest sequences, line-shape realism, 4-space github functions & mobile symbol row",
    changes: [
      {
        kind: "feat",
        text: "Syntax DNA now tracks bracket clusters, operators (=>, ->, !=, </, :=, ::, &&, ?.) and shift jumps separately from plain letters, displaying your top 10 slowest sequences with a one-click targeted drill generator.",
      },
      {
        kind: "feat",
        text: "Added realistic line-shape rhythm across TypeScript, JavaScript, Python, Rust, Go, C++, and HTML generators — mixing crisp short guard/return lines with longer compound identifiers and punctuation bursts.",
      },
      {
        kind: "feat",
        text: "GitHub mode now extracts one complete function or method at a time and normalizes indentation cleanly to 4 spaces (including on cached snippets).",
      },
      {
        kind: "feat",
        text: "Added a persistent 'hide opponent' toggle to 1v1 races and challenges so you can hide live opponent ghost cursors and progress bars until you finish.",
      },
      {
        kind: "feat",
        text: "Upgraded the mobile compact symbol bar with language-aware operators, next-character highlighting, and non-blurring touch handling.",
      },
    ],
  },
  {
    version: "v2.14.4",
    date: "Dec 27, 2026",
    title: "crisper 1500×300 banners, exact 5:1 crop & edge clamping",
    changes: [
      {
        kind: "fix",
        text: "Matched the profile banner header and cropper preview to the exact same 5:1 aspect ratio so what you crop is pixel-accurate to what displays.",
      },
      {
        kind: "fix",
        text: "Added strict pan/zoom edge clamping (including scroll-wheel zoom) so you can no longer crop outside the image bounds.",
      },
      {
        kind: "feat",
        text: "Upgraded custom banner exports to crisp 1500×300 high-quality WebP (up to ~225 KB) with a persistent 10 uploads/hour per-user rate limit to protect D1 storage.",
      },
    ],
  },
  {
    version: "v2.14.3",
    date: "Dec 27, 2026",
    title: "silent background discord role auto-sync for everyone",
    changes: [
      {
        kind: "feat",
        text: "Added a silent background bulk sync job (/api/cron/discord-roles) that keeps every linked member's Creator, #1 Champion, Supporter, and WPM tier roles automatically up to date every 30 minutes with smart diff skipping.",
      },
      {
        kind: "feat",
        text: "Added silent instant role sync hooks on ranked PBs, #1 overtakes, supporter list updates, and admin moderation actions (role changes, bans, score wipes).",
      },
    ],
  },
  {
    version: "v2.14.2",
    date: "Dec 27, 2026",
    title: "logo & test icon reset from results screen",
    changes: [
      {
        kind: "fix",
        text: "Fixed clicking the top-left typer.codes logo or keyboard nav icon while on the Results screen (or mid-test) so it immediately starts a fresh typing test.",
      },
    ],
  },
  {
    version: "v2.14.1",
    date: "Dec 27, 2026",
    title: "fixed button hover contrast & restored 30s default timer",
    changes: [
      {
        kind: "fix",
        text: "Fixed invisible dark-on-dark hover text on secondary buttons (Discord Sync/Join, Profile upload, Settings export, and Admin actions) where custom background utilities overrode the hover state.",
      },
      {
        kind: "fix",
        text: "Restored the default timed test duration to 30s across all devices (desktop and mobile).",
      },
    ],
  },
  {
    version: "v2.14.0",
    date: "Dec 27, 2026",
    title: "discord account linking, automatic role sync & cleaner footer",
    changes: [
      {
        kind: "feat",
        text: "Added Discord OAuth2 account linking on profiles with automatic role syncing for WPM tiers (60+ through 150+), #1 Champion, Supporter, and Creator roles.",
      },
      {
        kind: "feat",
        text: "Added the official typer.codes Discord invite to the footer and About page contact grid, and decluttered redundant footer nav links.",
      },
      {
        kind: "feat",
        text: "Upgraded the Discord server with emoji┃channel formatting, Community Onboarding language/ping roles, and live GitHub push/release updates.",
      },
    ],
  },
  {
    version: "v2.13.5",
    date: "Dec 27, 2026",
    title: "added tiktok & instagram social links",
    changes: [
      {
        kind: "feat",
        text: "Added monochrome TikTok and Instagram (@typer.codes) links to the footer and the About page contact section.",
      },
    ],
  },
  {
    version: "v2.13.4",
    date: "Dec 27, 2026",
    title: "ad-blocker-resilient analytics, tiktok tracking & mobile 15s default",
    changes: [
      {
        kind: "fix",
        text: "Moved the privacy-safe telemetry beacon from /api/analytics/event to /api/pulse (keeping the old route as a compatibility alias) so ad blockers stop dropping visitor and test events.",
      },
      {
        kind: "feat",
        text: "Added TikTok in-app browser detection and TikTok/YouTube referrer normalization to Admin Analytics.",
      },
      {
        kind: "feat",
        text: "Defaulted first-time mobile visitors to 15s time mode for faster mobile completions without affecting desktop or returning users.",
      },
    ],
  },
  {
    version: "v2.13.3",
    date: "Dec 26, 2026",
    title: "transparent favicon across svg, png & ico",
    changes: [
      {
        kind: "fix",
        text: "Removed the dark square background from icon.svg, favicon-32x32.png, icon-512.png, and favicon.ico, added public/icon.svg, and bumped icon cache-busting to ?v=4 (keeping apple-touch-icon.png opaque for iOS).",
      },
    ],
  },
  {
    version: "v2.13.2",
    date: "Dec 26, 2026",
    title: "exclude custom and zen modes from rank & leaderboards",
    changes: [
      {
        kind: "fix",
        text: "Excluded custom and zen runs from leaderboards, #1 champion detection, personal bests, rank level-ups, achievements, streak milestones, player search WPM, profile OG cards, and the About WPM histogram. Unranked runs are clearly labeled in Results and Profile history.",
      },
    ],
  },
  {
    version: "v2.13.1",
    date: "Dec 26, 2026",
    title: "grouped session manager with device parsing & per-user revoke",
    changes: [
      {
        kind: "feat",
        text: "Rebuilt the Admin Session Manager to group active sessions by user with avatars, role tags, parsed browser/OS/device labels, relative login/expiry times, search & role/device filters, collapsible user groups, a timeline toggle, and one-click per-user revoke (keeping your current device safe).",
      },
      {
        kind: "security",
        text: "Session revocations now immediately invalidate the edge isolate session cache so kicked devices lose access without delay.",
      },
    ],
  },
  {
    version: "v2.13.0",
    date: "Dec 26, 2026",
    title: "upgraded trolling toolkit & 100% custom UI controls",
    changes: [
      {
        kind: "feat",
        text: "Rebuilt the Admin Trolling & Pranks panel with a searchable PlayerPicker (avatars, role tags, active troll dots), custom theme-swatched selectors, instant session-cache invalidation, and 5 new high-impact effects: flashbang, bouncing DVD logo, blur pulse, rainbow chaos, and fake lag (260ms).",
      },
      {
        kind: "fix",
        text: "Fixed forced all_caps/nospace funbox trolls in TypingTest, cranked earthquake/nausea/tiny (9px)/giant (64px)/runaway restart intensity, and upgraded key swap to a 60% vowel scramble.",
      },
      {
        kind: "feat",
        text: "Replaced every native browser prompt, <select> dropdown, and checkbox across the entire app (Settings, Leaderboard, Race, Profile, Login, and Admin) with custom theme-native CustomSelect, CustomCheckbox, PlayerPicker, and modal components.",
      },
    ],
  },
  {
    version: "v2.12.0",
    date: "Dec 26, 2026",
    title: "instant modals & drawer, prefetching & edge caching",
    changes: [
      {
        kind: "feat",
        text: "Made the Updates drawer, Command Palette, Support, and Changelog modals open synchronously with zero chunk-load delay, removed the heavy full-screen backdrop blur, and tightened transition timings for instant feel.",
      },
      {
        kind: "feat",
        text: "Added idle/hover route prefetching for core tabs and client stale-while-revalidate caches on Leaderboard and Profile so tab switching renders immediately without loading flashes.",
      },
      {
        kind: "feat",
        text: "Added bounded server-side isolate caching for sessions (15s), user notifications (15s), leaderboards (20s), and site settings/announcements (5m) with automatic invalidation on edits to cut latency and D1 reads.",
      },
    ],
  },
  {
    version: "v2.11.3",
    date: "Dec 26, 2026",
    title: "smoother motion system, drawer exit & staggered reveals",
    changes: [
      {
        kind: "feat",
        text: "Refined global easing curves and transitions across buttons, inputs, modals, accordions, and theme switching, with full reduced-motion support.",
      },
      {
        kind: "feat",
        text: "Added smooth exit slide animation to the Updates drawer, gentle vertical glides for focus-mode header/footer/mode pills, zero-jump snippet cross-fades, staggered results reveals, and smooth leaderboard filter transitions.",
      },
    ],
  },
  {
    version: "v2.11.2",
    date: "Dec 26, 2026",
    title: "exit race action with host transfer & room cleanup",
    changes: [
      {
        kind: "feat",
        text: "Added an Exit button to live races (/race/[code]) that cleanly removes you from the room, promotes the next player to host if you were hosting, finishes stuck races automatically, and deletes empty rooms from D1.",
      },
    ],
  },
  {
    version: "v2.11.1",
    date: "Dec 26, 2026",
    title: "full red flagged rows & wider site layout",
    changes: [
      {
        kind: "feat",
        text: "Highlighted flagged runs across entire rows in profile history, admin overview/explorer tables, and as a tinted callout bar on the results screen.",
      },
      {
        kind: "feat",
        text: "Widened the global layout shell and core pages (typing test, duels, results, leaderboard, profile, settings, about, and admin) for cleaner Monkeytype-like widescreen proportions.",
      },
    ],
  },
  {
    version: "v2.11.0",
    date: "Dec 26, 2026",
    title: "automatic personal inbox/notifications & frameless 1v1 typing UI",
    changes: [
      {
        kind: "feat",
        text: "Added a personal user_notifications system (GET/PATCH/DELETE /api/notifications) with automatic triggers for #1 overall and per-language overtaken alerts (Inbox), head-to-head challenge beaten/attempted notices, rank tier unlocks, newly unlocked achievements, and streak milestones — while keeping global Announcements admin-authored.",
      },
      {
        kind: "feat",
        text: "Rebuilt live races (/race/[code]) and head-to-head challenges (/challenge/[slug]) around a frameless DuelTypingCanvas matching the main typing UI: syntax highlighting, smooth GPU caret, minimal horizontal top progress bars, and live opponent ghost cursor(s) with floating name tags.",
      },
    ],
  },
  {
    version: "v2.10.1",
    date: "Dec 26, 2026",
    title: "player avatars & tags in search results",
    changes: [
      {
        kind: "feat",
        text: "Added player avatars (with GitHub avatar fallback) and Creator/Admin, typing rank (with #1 RGB champion badge), and custom tags to both Command Palette and Leaderboard player search results.",
      },
    ],
  },
  {
    version: "v2.10.0",
    date: "Dec 26, 2026",
    title: "announcement categories & tags, player search & anti-bot signup",
    changes: [
      {
        kind: "feat",
        text: "Added announcement categories (Inbox, Announcements, Notifications) and optional tags with quick presets in Admin Panel, plus a redesigned 3-section notification drawer with unread counters and banner tag pills.",
      },
      {
        kind: "feat",
        text: "Added live player search (/api/players/search) accessible from the header search icon, command palette (Esc), and the leaderboard sidebar, respecting profile privacy settings.",
      },
      {
        kind: "security",
        text: "Added anti-bot verification on account registration with signed SHA-256 Proof-of-Work challenges, silent honeypot, minimum dwell time, replay protection, disposable email blocking, and optional Cloudflare Turnstile support.",
      },
    ],
  },
  {
    version: "v2.9.1",
    date: "Dec 26, 2026",
    title: "fix live race rooms across worker isolates",
    changes: [
      {
        kind: "fix",
        text: "Moved live race rooms and participants from per-isolate memory into Cloudflare D1 (race_rooms & race_participants) so newly created rooms are always found immediately when friends join, with adaptive polling and server-clock countdown sync.",
      },
    ],
  },
  {
    version: "v2.9.0",
    date: "Dec 26, 2026",
    title: "admin supporters editor, donation url & removed collections",
    changes: [
      {
        kind: "feat",
        text: "Added Supporters list management (add, reorder, remove) and a configurable Donation URL directly in Admin Panel -> Site Settings, wired live to /about and the Support modal.",
      },
      {
        kind: "fix",
        text: "Removed snippet collections routes, UI, navigation links, and dropped the snippet_collections and collection_items database tables.",
      },
    ],
  },
  {
    version: "v2.8.1",
    date: "Dec 26, 2026",
    title: "redesigned og banner & github icons",
    changes: [
      {
        kind: "fix",
        text: "Redesigned the 1200x630 OpenGraph preview banner with a crisp live coding preview, Serika Dark palette, mode bar, and cache-busting query string (?v=3).",
      },
      {
        kind: "fix",
        text: "Replaced the trailing arrow icons on profile links and the code icon in the footer with the GitHub Octocat icon.",
      },
    ],
  },
  {
    version: "v2.8.0",
    date: "Dec 26, 2026",
    title: "custom banners, clearer profile actions & cleaner achievements",
    changes: [
      {
        kind: "feat",
        text: "Added custom profile banner uploads (cropped to 960x240, auto-compressed under ~100 KB) stored in a dedicated user_banners table so non-profile routes stay fast and lightweight.",
      },
      {
        kind: "fix",
        text: "Made clickable links and buttons unmistakable on profiles: external links now show underlines and external arrows, while Share, Card PNG, and Edit profile / Close editor render as compact pill buttons with icons.",
      },
      {
        kind: "fix",
        text: "Removed the All/Unlocked/Locked achievement filter bar (completed achievements always sit at the top, followed by highest-progress locked ones) and removed the Syntax DNA & progress section from profiles.",
      },
    ],
  },
  {
    version: "v2.7.0",
    date: "Dec 26, 2026",
    title: "og cards, streaks, syntax dna charts, challenges & collections",
    changes: [
      {
        kind: "feat",
        text: "Added pure-TypeScript dynamic 1200x630 OpenGraph PNG cards for profiles (/api/og/profile/[username]), shared results (/r/[id] & /api/og/result/[id]), and challenges (/api/og/challenge/[slug]), plus a Card PNG download link on profiles.",
      },
      {
        kind: "feat",
        text: "Added daily typing streak tracking in the header, leaderboards, and profile stats, plus optional Resend streak reminder emails (profile toggle and POST /api/cron/streak-reminders).",
      },
      {
        kind: "feat",
        text: "Upgraded Syntax DNA into an interactive progress tracker with per-symbol accuracy/latency trend charts, hover tooltips, and improvement deltas.",
      },
      {
        kind: "feat",
        text: "Added head-to-head challenge links (/challenge/[slug]) from finished test results with deterministic snippet replay, ghost pace bar, side-by-side comparison, and challenge leaderboards.",
      },
      {
        kind: "feat",
        text: "Added custom snippet collections & playlists (/collections) with 3 featured starter packs (TypeScript generics, Rust borrow checker, Python async idioms), playlist builder, and sequential runner.",
      },
    ],
  },
  {
    version: "v2.6.1",
    date: "Dec 26, 2026",
    title: "smooth profile edit toggle",
    changes: [
      {
        kind: "fix",
        text: "Fixed the Edit profile / Close settings layout jump by moving Share and Edit profile onto a dedicated non-wrapping row with fixed overlapping labels, and animated the edit drawer smoothly with a CSS grid accordion.",
      },
    ],
  },
  {
    version: "v2.6.0",
    date: "Dec 26, 2026",
    title: "profile customization, #1 rgb level tag & quiet errors",
    changes: [
      {
        kind: "feat",
        text: "Added rich profile customization with 6 banner presets, curated accent colors, 4 avatar ring styles, keyboard setup, favorite language, website/X links, pinned status quote, and a featured unlocked achievement badge inside a tabbed Edit profile panel with live preview.",
      },
      {
        kind: "feat",
        text: "Added a smooth RGB cycling level tag for the #1 ranked player on leaderboards (including weekly XP) and their profile page.",
      },
      {
        kind: "fix",
        text: "Turned off error sounds by default (with a one-time local migration for existing browsers so you can still re-enable them manually in settings).",
      },
    ],
  },
  {
    version: "v2.5.0",
    date: "Dec 26, 2026",
    title: "profile privacy, email verification codes & reorganized admin",
    changes: [
      {
        kind: "feat",
        text: "Added per-section profile privacy settings (private profile, hide stats/PBs, activity/runs, achievements, GitHub handle, and leaderboard opt-out), enforced across profile API, OpenGraph metadata, and leaderboards.",
      },
      {
        kind: "feat",
        text: "Added 2-step 6-digit email verification codes via Resend when registering a new account, with hashed storage, 15-minute expiry, attempt limits, and 45s resend cooldown.",
      },
      {
        kind: "feat",
        text: "Reorganized the admin panel into a grouped sidebar workspace (Analytics, People, Content, Moderation, System) with quick controls, + Create User, bulk user actions, and a Trolling & Fun suite (presets, upside down, comic sans, runaway restart, key swap, forced theme/funbox, banners, popups).",
      },
      {
        kind: "fix",
        text: "Removed run playback recordings and dropped the test_recordings table to keep the database minimal and lean.",
      },
    ],
  },
  {
    version: "v2.4.0",
    date: "Dec 26, 2026",
    title: "performance overhaul & pro admin tools",
    changes: [
      {
        kind: "feat",
        text: "Eliminated ~2s Cloudflare D1 cold-start DDL overhead, added 60s isolate caches for settings/announcements and 30s for /about stats, added edge cache headers on /api/leaderboard, and added DB indexes for results and sessions.",
      },
      {
        kind: "feat",
        text: "Made typing snappier by fixing snippet tokenization memoization so non-active lines skip re-rendering, removing per-character CSS color transitions, and lazy-loading ResultsView and closed-by-default global modals.",
      },
      {
        kind: "feat",
        text: "Added a Tools & System tab in the admin panel with DB latency/table stats, cleanup actions (expired sessions, rate limits, reset tokens, analytics/guest run pruning, cache flush), full Results Explorer, Active Sessions manager, and sanitized JSON backups.",
      },
    ],
  },
  {
    version: "v2.3.1",
    date: "Dec 26, 2026",
    title: "lower achievement thresholds & unslop profile",
    changes: [
      {
        kind: "fix",
        text: "Lowered coding speed tier brackets (0–115+ wpm instead of 0–170+ wpm) and achievement targets (tests: 5/25/50, speed: 40/60/80/100 wpm, accuracy: 97%, languages: 5, time: 15m) so milestones match real code typing.",
      },
      {
        kind: "fix",
        text: "Refined the profile page with a single lead accent tag, true 7×12 calendar activity heatmap, hairline personal bests list, monospace weak-symbol keycaps, achievement status filters, and GPU scaleX progress bars.",
      },
    ],
  },
  {
    version: "v2.3.0",
    date: "Dec 26, 2026",
    title: "run replay recordings & strict semver versioning",
    changes: [
      {
        kind: "feat",
        text: "Added compact run recording capture (delta-encoded keystrokes in a dedicated test_recordings table, excluding custom and zen modes) with hard per-row byte caps, 30-day retention, and automatic 500-recording pruning.",
      },
      {
        kind: "feat",
        text: "Added a Recordings tab and interactive Run Replay modal in the admin panel with play/pause, speed controls (0.5x–4x), timeline scrubber, live WPM/accuracy, last-key telemetry, and keystroke rhythm sparkline.",
      },
      {
        kind: "feat",
        text: "Normalized version history to strict SemVer (MAJOR.MINOR.PATCH), derived APP_VERSION from CHANGELOG_ENTRIES as a single source of truth, and added npm run version:patch|minor|major scripts.",
      },
    ],
  },
  {
    version: "v2.2.1",
    date: "Dec 26, 2026",
    title: "about credits/supporters & unified analytics bars",
    changes: [
      {
        kind: "fix",
        text: "Simplified the about page credits and moved supporters into a clean multi-column text grid.",
      },
      {
        kind: "fix",
        text: "Unified admin analytics bar charts and displayed full country names instead of two-letter codes.",
      },
    ],
  },
  {
    version: "v2.2.0",
    date: "Dec 26, 2026",
    title: "mobile optimization & analytics v2",
    changes: [
      {
        kind: "fix",
        text: "Fixed mobile typing on Android Gboard, iOS Safari, and in-app WebViews (including Reddit) by handling IME/Unidentified keystrokes via a unified textarea input, normalizing smart quotes, and preventing iOS focus zoom.",
      },
      {
        kind: "feat",
        text: "Optimized layout for mobile with a compact responsive header, scaled code font, quick-access code symbol bar, always-accessible restart button, and cleaner leaderboard/settings/results views.",
      },
      {
        kind: "feat",
        text: "Upgraded analytics with cross-day unique visitors, ephemeral tab sessions, bounce & engagement rates, conversion funnel, hourly/daily trends, top pages, in-app browser detection, and referrer normalization.",
      },
      {
        kind: "feat",
        text: "Added interactive Admin Overview filters (time range, device, country, language, player type, hide admin traffic) and CSV export.",
      },
    ],
  },
  {
    version: "v2.1.2",
    date: "Dec 25, 2026",
    title: "{t.c} brand mark & supporter credits",
    changes: [
      {
        kind: "feat",
        text: "Replaced the site logo, favicons, app icons, OpenGraph image, and PNG result card mark with the {t.c} keyboard-frame logo.",
      },
      {
        kind: "feat",
        text: "Added early supporter and playtester acknowledgements on the about page.",
      },
    ],
  },
  {
    version: "v2.1.1",
    date: "Dec 25, 2026",
    title: "instant 0ms test restarts & github prefetch",
    changes: [
      {
        kind: "fix",
        text: "Moved procedural code generation to run synchronously on the client for instant 0ms restarts and added background prefetching for GitHub mode.",
      },
    ],
  },
  {
    version: "v2.1.0",
    date: "Dec 25, 2026",
    title: "live analytics, guest run tracking & high contrast",
    changes: [
      {
        kind: "feat",
        text: "Added privacy-friendly analytics tracking unique daily visitors, page views, tests started vs completed, referrers, countries, devices, and browsers without cookies or stored IPs.",
      },
      {
        kind: "feat",
        text: "Guest completed runs are now persisted anonymously for accurate global stats and admin analytics (excluded from ranked leaderboards).",
      },
      {
        kind: "feat",
        text: "Expanded the Admin overview with a 14-day trend switcher, traffic breakdowns, modes/sources breakdown, average WPM/accuracy, and a live recent runs feed.",
      },
      {
        kind: "feat",
        text: "Added a High Contrast toggle (Settings → Appearance or Esc command palette) and a new High Contrast Dark theme for sharper untyped code readability.",
      },
    ],
  },
  {
    version: "v2.0.1",
    date: "Dec 25, 2026",
    title: "snippet cleaner, zen mode & modal fixes",
    changes: [
      {
        kind: "feat",
        text: "GitHub mode now strips license headers, block comments, triple-quoted docstrings, and multi-line comment runs, collapses extra blank lines, and respects the @ comments toggle.",
      },
      {
        kind: "feat",
        text: "Added Changelog modal (click the version number in the footer) and standalone /changelog page.",
      },
      {
        kind: "fix",
        text: "Fixed GitHub snippets starting with stray leading spaces on line 1 by enforcing a flush-left line invariant.",
      },
      {
        kind: "fix",
        text: "Fixed Shift + Enter in zen mode clearing typed text instead of opening the results screen.",
      },
      {
        kind: "fix",
        text: "Fixed modal dark backdrops getting clipped to the page container instead of covering the full viewport.",
      },
    ],
  },
  {
    version: "v2.0.0",
    date: "Dec 25, 2026",
    title: "public launch on typer.codes",
    changes: [
      {
        kind: "feat",
        text: "New theme-adaptive t=c logo, favicons, PWA icon, and OpenGraph social card.",
      },
      {
        kind: "feat",
        text: "Unified solid Monkeytype-style user tags for ranks, roles, and custom labels across leaderboards, profiles, and admin.",
      },
      {
        kind: "feat",
        text: "Added forgot-password flow with Resend email delivery, single-email registration, password visibility toggles, results shortcuts, and shareable profile links.",
      },
      {
        kind: "security",
        text: "Hardened admin routes to return 404 to unauthorized users, added optional ADMIN_ALLOWED_USERNAMES allowlisting, persistent D1 rate limiting, stricter CSRF checks, CSP/HSTS headers, and hashed single-use reset tokens.",
      },
      {
        kind: "fix",
        text: "Fixed stale DB column migration guard during dev reloads and added safe JSON response parsing across client fetches.",
      },
    ],
  },
  {
    version: "v1.1.0",
    date: "Dec 25, 2026",
    title: "28 languages, profiles & monkeytype-style polish",
    changes: [
      {
        kind: "feat",
        text: "Expanded to 28 programming languages with 185+ procedural snippet archetypes across 20 domains and anti-repeat tracking.",
      },
      {
        kind: "feat",
        text: "Added interactive profile picture cropper/uploader, typing speed ranks, 15 achievements, and username/bio moderation filter.",
      },
      {
        kind: "feat",
        text: "Redesigned leaderboard, settings, about stats histogram, Esc command palette, and centered support modal.",
      },
      {
        kind: "fix",
        text: "Fixed Tab + Enter quick restart tooltip animation and Rules of Hooks render issue.",
      },
    ],
  },
  {
    version: "v1.0.0",
    date: "Dec 25, 2026",
    title: "initial release",
    changes: [
      {
        kind: "feat",
        text: "Core coding typing engine with smooth caret, live GitHub mode, Syntax DNA symbol tracking, and weak-symbol drills.",
      },
      {
        kind: "feat",
        text: "Live SSE multiplayer code races, 13 themes, 16 Web Audio sound packs, and Cloudflare Workers + D1 backend.",
      },
    ],
  },
];

export const APP_VERSION = CHANGELOG_ENTRIES[0]!.version;
