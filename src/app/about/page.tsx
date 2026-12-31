import {
  Bug,
  Code2,
  Heart,
  Info,
  Keyboard,
  LineChart,
  List,
  Mail,
  MessageSquare,
  Users,
} from "lucide-react";

function GithubIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.69-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14 0 1.54-.01 2.78-.01 3.16 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}
import { getDb, getSiteSettings } from "@/lib/db";
import { rankedResultsSql } from "@/lib/scoring";
import { LANGUAGES } from "@/lib/languages";
import { LanguageIcon } from "@/components/LanguageIcon";
import { AboutStatsChart, SupportSection, type WpmBucket } from "@/components/AboutInteractive";
import { ScrollToTop } from "@/components/ScrollToTop";
import { DiscordIcon, InstagramIcon, TikTokIcon, XIcon } from "@/components/SocialIcons";

export const dynamic = "force-dynamic";

function formatTypingTime(totalSec: number): { value: string; unit: string } {
  if (totalSec < 60) {
    return { value: String(Math.round(totalSec)), unit: totalSec === 1 ? "second" : "seconds" };
  }
  if (totalSec < 3600) {
    const mins = totalSec / 60;
    return {
      value: mins >= 100 ? Math.round(mins).toLocaleString() : mins.toFixed(1),
      unit: "minutes",
    };
  }
  if (totalSec < 86400 * 2) {
    const hrs = totalSec / 3600;
    return {
      value: hrs >= 100 ? Math.round(hrs).toLocaleString() : hrs.toFixed(1),
      unit: "hours",
    };
  }
  const days = totalSec / 86400;
  return {
    value: days >= 100 ? Math.round(days).toLocaleString() : days.toFixed(1),
    unit: "days",
  };
}

function formatBigCount(n: number): { value: string; unit: string } {
  if (n >= 1_000_000_000) return { value: (n / 1_000_000_000).toFixed(2), unit: "billion" };
  if (n >= 1_000_000) return { value: (n / 1_000_000).toFixed(2), unit: "million" };
  if (n >= 10_000) return { value: (n / 1_000).toFixed(1), unit: "thousand" };
  return { value: n.toLocaleString(), unit: n === 1 ? "test" : "tests" };
}

const ABOUT_STATS_TTL_MS = 300_000;
const globalForAbout = globalThis as typeof globalThis & {
  __typercodesAboutStatsCache?: {
    totalTests: number;
    totalSec: number;
    totalUsers: number;
    buckets: WpmBucket[];
    expiresAt: number;
  };
};

export default async function AboutPage() {
  const siteSettings = await getSiteSettings();
  const supporters = siteSettings.supporters ?? [];
  let totalTests = 0;
  let totalSec = 0;
  let totalUsers = 0;
  let buckets: WpmBucket[] = [];

  const cached = globalForAbout.__typercodesAboutStatsCache;
  if (cached && cached.expiresAt > Date.now()) {
    totalTests = cached.totalTests;
    totalSec = cached.totalSec;
    totalUsers = cached.totalUsers;
    buckets = cached.buckets;
  } else {
    const bucketCounts = new Map<number, number>();
    try {
      const db = await getDb();
      const [totalsRow, usersRow, distRows] = await Promise.all([
        db.first<{ cnt: number; total_sec: number }>(
          "SELECT COUNT(*) AS cnt, COALESCE(SUM(duration_sec), 0) AS total_sec FROM test_results WHERE is_flagged = 0"
        ),
        db.first<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM users"),
        db.all<{ bucket: number; cnt: number }>(
          `SELECT CAST(wpm / 10 AS INTEGER) AS bucket, COUNT(*) AS cnt FROM test_results WHERE ${rankedResultsSql()} GROUP BY bucket`
        ),
      ]);

      totalTests = Number(totalsRow?.cnt ?? 0);
      totalSec = Number(totalsRow?.total_sec ?? 0);
      totalUsers = Number(usersRow?.cnt ?? 0);

      for (const r of distRows) {
        const b = Math.max(0, Math.min(20, Number(r.bucket ?? 0)));
        bucketCounts.set(b, (bucketCounts.get(b) ?? 0) + Number(r.cnt ?? 0));
      }

      buckets = Array.from({ length: 21 }, (_, idx) => {
        const label = idx === 20 ? "200+" : `${idx * 10} - ${idx * 10 + 9}`;
        return { label, count: bucketCounts.get(idx) ?? 0 };
      });
      globalForAbout.__typercodesAboutStatsCache = {
        totalTests,
        totalSec,
        totalUsers,
        buckets,
        expiresAt: Date.now() + ABOUT_STATS_TTL_MS,
      };
    } catch {
      buckets = Array.from({ length: 21 }, (_, idx) => {
        const label = idx === 20 ? "200+" : `${idx * 10} - ${idx * 10 + 9}`;
        return { label, count: 0 };
      });
    }
  }

  const testsFmt = formatBigCount(totalTests);
  const timeFmt = formatTypingTime(totalSec);

  return (
    <div className="w-full max-w-[1360px] mx-auto py-8 pb-16 flex flex-col gap-12 text-sm leading-relaxed">
      {/* Top centered attribution */}
      <header className="text-center text-[0.82rem] text-[var(--sub)] leading-relaxed flex flex-col gap-1">
        <p>Created by kecap</p>
        <p>
          Inspired by{" "}
          <a
            href="https://monkeytype.com"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--text)]/80 hover:text-[var(--main)] transition-colors underline decoration-[var(--sub-alt)] underline-offset-4"
          >
            Monkeytype
          </a>{" "}
          (Miodec), built for developers
        </p>
        <p>Launched 25 December 2026</p>
      </header>

      {/* 3 big KPI counters */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-8 text-center">
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-[0.8rem] text-[var(--sub)]">total tests completed</span>
          <span className="text-[2.6rem] sm:text-[3rem] font-normal leading-tight text-[var(--text)] tabular-nums">
            {testsFmt.value}
          </span>
          <span className="text-[0.95rem] text-[var(--text)]/85">{testsFmt.unit}</span>
        </div>

        <div className="flex flex-col items-center gap-0.5">
          <span className="text-[0.8rem] text-[var(--sub)]">total typing time</span>
          <span className="text-[2.6rem] sm:text-[3rem] font-normal leading-tight text-[var(--text)] tabular-nums">
            {timeFmt.value}
          </span>
          <span className="text-[0.95rem] text-[var(--text)]/85">{timeFmt.unit}</span>
        </div>

        <div className="flex flex-col items-center gap-0.5">
          <span className="text-[0.8rem] text-[var(--sub)]">registered developers</span>
          <span className="text-[2.6rem] sm:text-[3rem] font-normal leading-tight text-[var(--text)] tabular-nums">
            {totalUsers.toLocaleString()}
          </span>
          <span className="text-[0.95rem] text-[var(--text)]/85">
            {totalUsers === 1 ? "account" : "accounts"}
          </span>
        </div>
      </section>

      {/* Yellow WPM distribution histogram */}
      <section>
        <AboutStatsChart buckets={buckets} totalResults={totalTests} />
      </section>

      {/* About */}
      <section className="flex flex-col gap-3.5">
        <div className="flex items-center gap-2.5 text-[var(--sub)]">
          <Info size={22} strokeWidth={1.75} />
          <h1 className="text-[1.9rem] font-normal tracking-tight">about</h1>
        </div>
        <p className="text-[var(--text)]/92">
          typer.codes is a minimalistic and customizable typing test built specifically for
          software developers. It is heavily inspired by{" "}
          <a
            href="https://monkeytype.com"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--main)] hover:underline"
          >
            Monkeytype
          </a>{" "}
          and its open-source community (
          <a
            href="https://github.com/monkeytypegame/monkeytype"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--text)] hover:text-[var(--main)] underline decoration-[var(--sub-alt)] underline-offset-4 transition-colors"
          >
            monkeytypegame/monkeytype
          </a>
          ), re-imagining that pure, distraction-free typing flow for real programming syntax,
          indentation, symbols, and open-source code.
        </p>
        <p className="text-[var(--text)]/92">
          It features accounts to save your history and personal bests, customizable themes,
          synthesized mechanical sounds, a smooth caret, live GitHub repo practice, funbox modes,
          and Syntax DNA tracking for your slowest brackets and operators.
        </p>
        <p className="text-[var(--text)]/92">
          Test yourself across languages, track your progress, and write code faster.
        </p>
      </section>

      {/* Code set */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2 text-[var(--sub)]">
          <Code2 size={15} strokeWidth={1.75} />
          <h2 className="text-[0.95rem] font-normal">code set</h2>
        </div>
        <p className="text-[var(--text)]/90">
          Nothing is hardcoded. Procedural mode synthesizes fresh, idiomatic code across{" "}
          {LANGUAGES.length} languages using randomized domain entities and AST emitters. Switch to{" "}
          <span className="text-[var(--main)]">github</span> mode to pull real open-source files
          dynamically, or paste any snippet or GitHub file URL in{" "}
          <span className="text-[var(--main)]">custom</span> mode.
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {LANGUAGES.map((l) => (
            <span
              key={l.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--bg-alt)] text-[0.72rem] text-[var(--text)]/85"
            >
              <LanguageIcon language={l.id} size={12} className="text-[var(--sub)] shrink-0" />
              <span>{l.name}</span>
            </span>
          ))}
        </div>
      </section>

      {/* Keybinds */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2 text-[var(--sub)]">
          <Keyboard size={15} strokeWidth={1.75} />
          <h2 className="text-[0.95rem] font-normal">keybinds</h2>
        </div>
        <p className="text-[var(--text)]/90">
          You can use <span className="tc-kbd mx-0.5">tab &gt; enter</span> to restart the typing
          test (or enable instant restart in settings). Open the command line search by pressing{" "}
          <span className="tc-kbd mx-0.5">escape</span> — there you can quickly jump to languages,
          themes, sounds, and settings without touching your mouse.
        </p>
      </section>

      {/* Stats */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2 text-[var(--sub)]">
          <List size={15} strokeWidth={1.75} />
          <h2 className="text-[0.95rem] font-normal">stats</h2>
        </div>
        <dl className="grid grid-cols-[120px_1fr] gap-y-1.5 gap-x-4 text-[0.82rem] text-[var(--text)]/90">
          <dt className="text-[var(--text)]">wpm</dt>
          <dd>- total correct characters (including spaces and newlines), divided by 5 and normalised to 60 seconds.</dd>
          <dt className="text-[var(--text)]">raw wpm</dt>
          <dd>- calculated just like wpm, but also includes incorrect characters.</dd>
          <dt className="text-[var(--text)]">acc</dt>
          <dd>- percentage of correctly pressed keys across the session.</dd>
          <dt className="text-[var(--text)]">char</dt>
          <dd>- correct / incorrect / extra / missed characters, computed when the test ends.</dd>
          <dt className="text-[var(--text)]">consistency</dt>
          <dd>- based on the variance of your raw wpm. Closer to 100% is better.</dd>
          <dt className="text-[var(--text)]">syntax dna</dt>
          <dd>- per-symbol accuracy and latency across brackets, operators, arrows, quotes, and bigrams.</dd>
        </dl>
      </section>

      {/* Results screen */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2 text-[var(--sub)]">
          <LineChart size={15} strokeWidth={1.75} />
          <h2 className="text-[0.95rem] font-normal">results screen</h2>
        </div>
        <p className="text-[var(--text)]/90">
          After completing a test you can inspect your wpm, raw wpm, accuracy, character breakdown,
          consistency, and a live chart of your speed over time. You can also toggle a mistake
          review, export a shareable PNG result card, or launch a targeted drill for your weakest
          code symbols.
        </p>
      </section>

      {/* Bug report or feature request */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2 text-[var(--sub)]">
          <Bug size={15} strokeWidth={1.75} />
          <h2 className="text-[0.95rem] font-normal">bug report or feature request</h2>
        </div>
        <p className="text-[var(--text)]/90">
          If you encounter a bug or have a feature idea — send an email to{" "}
          <a
            href="mailto:contact@typer.codes"
            className="text-[var(--main)] hover:underline"
          >
            contact@typer.codes
          </a>{" "}
          or open an issue on{" "}
          <a
            href="https://github.com/typercodes/typercodes/issues"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--main)] hover:underline"
          >
            GitHub
          </a>
          .
        </p>
      </section>

      {/* Support */}
      <SupportSection />

      {/* Contact */}
      <section id="contact" className="flex flex-col gap-4 scroll-mt-10">
        <div className="flex items-center gap-2.5 text-[var(--sub)]">
          <Mail size={20} strokeWidth={1.75} />
          <h2 className="text-[1.75rem] font-normal tracking-tight">contact</h2>
        </div>
        <p className="text-[var(--text)]/90">
          If you encounter a bug, have a feature request, or just want to say hi — here are the
          ways you can reach out directly.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <a
            href="mailto:contact@typer.codes"
            className="tc-mt-btn py-6 px-4 rounded-xl flex flex-col gap-1"
          >
            <span className="flex items-center gap-2 text-sm">
              <Mail size={16} strokeWidth={2.2} />
              <span>mail</span>
            </span>
            <span className="text-[0.68rem] opacity-70">contact@typer.codes</span>
          </a>
          <a
            href="https://github.com/typercodes/typercodes"
            target="_blank"
            rel="noreferrer"
            className="tc-mt-btn py-6 px-4 rounded-xl flex flex-col gap-1"
          >
            <span className="flex items-center gap-2 text-sm">
              <GithubIcon size={16} />
              <span>github</span>
            </span>
            <span className="text-[0.68rem] opacity-70">typercodes/typercodes</span>
          </a>
          <a
            href="https://discord.gg/tvscv9AXXz"
            target="_blank"
            rel="noreferrer"
            className="tc-mt-btn py-6 px-4 rounded-xl flex flex-col gap-1"
          >
            <span className="flex items-center gap-2 text-sm">
              <DiscordIcon size={16} />
              <span>discord</span>
            </span>
            <span className="text-[0.68rem] opacity-70">discord.gg/tvscv9AXXz</span>
          </a>
          <a
            href="https://www.tiktok.com/@typer.codes"
            target="_blank"
            rel="noreferrer"
            className="tc-mt-btn py-6 px-4 rounded-xl flex flex-col gap-1"
          >
            <span className="flex items-center gap-2 text-sm">
              <TikTokIcon size={16} />
              <span>tiktok</span>
            </span>
            <span className="text-[0.68rem] opacity-70">@typer.codes</span>
          </a>
          <a
            href="https://www.instagram.com/typer.codes/"
            target="_blank"
            rel="noreferrer"
            className="tc-mt-btn py-6 px-4 rounded-xl flex flex-col gap-1"
          >
            <span className="flex items-center gap-2 text-sm">
              <InstagramIcon size={16} />
              <span>instagram</span>
            </span>
            <span className="text-[0.68rem] opacity-70">@typer.codes</span>
          </a>
          <a
            href="https://x.com/typercodes"
            target="_blank"
            rel="noreferrer"
            className="tc-mt-btn py-6 px-4 rounded-xl flex flex-col gap-1"
          >
            <span className="flex items-center gap-2 text-sm">
              <XIcon size={15} />
              <span>x</span>
            </span>
            <span className="text-[0.68rem] opacity-70">@typercodes</span>
          </a>
          <a
            href="https://github.com/typercodes/typercodes/issues"
            target="_blank"
            rel="noreferrer"
            className="tc-mt-btn py-6 px-4 rounded-xl flex flex-col gap-1"
          >
            <span className="flex items-center gap-2 text-sm">
              <MessageSquare size={16} strokeWidth={2.2} />
              <span>issues</span>
            </span>
            <span className="text-[0.68rem] opacity-70">report bugs &amp; ideas</span>
          </a>
        </div>
      </section>

      {/* Credits */}
      <section id="credits" className="flex flex-col gap-3.5 scroll-mt-10">
        <div className="flex items-center gap-2.5 text-[var(--sub)]">
          <Users size={20} strokeWidth={1.75} />
          <h2 className="text-[1.75rem] font-normal tracking-tight">credits</h2>
        </div>
        <ul className="flex flex-col gap-2 text-[0.86rem]">
          <li>
            <span className="text-[var(--sub)]">kecap</span>{" "}
            <span className="text-[var(--text)]/90">
              creator &amp; maintainer of typer.codes
            </span>
          </li>
          <li>
            <span className="text-[var(--sub)]">Everyone</span>{" "}
            <span className="text-[var(--text)]/90">
              who provided valuable feedback on the original reddit post and playtested typer.codes
            </span>
          </li>
          <li>
            <span className="text-[var(--sub)]">Supporters</span>{" "}
            <span className="text-[var(--text)]/90">
              who supported the project and helped keep typer.codes going
            </span>
          </li>
          <li>
            <span className="text-[var(--sub)]">Monkeytype</span>{" "}
            <span className="text-[var(--text)]/90">
              inspiration by Jack (Miodec) and open source mechanical switch sound packs ({" "}
              <a
                href="https://github.com/monkeytypegame/monkeytype"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-[var(--sub-alt)] underline-offset-2 hover:text-[var(--main)] transition-colors"
              >
                GPL-3.0
              </a>
              )
            </span>
          </li>
          <li>
            <span className="text-[var(--sub)]">Contributors</span>{" "}
            <span className="text-[var(--text)]/90">
              and open-source maintainers whose work powers code practice
            </span>
          </li>
        </ul>
      </section>

      {/* Supporters */}
      <section id="supporters" className="flex flex-col gap-3.5 scroll-mt-10">
        <div className="flex items-center gap-2.5 text-[var(--sub)]">
          <Heart size={20} strokeWidth={1.75} />
          <h2 className="text-[1.75rem] font-normal tracking-tight">supporters</h2>
        </div>
        {supporters.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-x-6 gap-y-1.5 text-[0.88rem] text-[var(--text)]">
            {supporters.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--sub)]">No supporters listed yet.</p>
        )}
      </section>

      <ScrollToTop />
    </div>
  );
}
