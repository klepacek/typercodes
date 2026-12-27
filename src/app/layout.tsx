import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { JetBrains_Mono, Lexend_Deca } from "next/font/google";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth/session";
import { getActiveAnnouncements, getGlobalTroll, getSiteSettings } from "@/lib/db";
import { getUserNotifications } from "@/lib/notifications";
import { getThemeCssVars } from "@/lib/themes";
import { AppProvider } from "@/components/AppContext";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { TrollOverlay } from "@/components/TrollOverlay";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { DeferredModals } from "@/components/DeferredModals";
import { CookieNotice } from "@/components/CookieNotice";
import { PageTransition } from "@/components/PageTransition";

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const lexendDeca = Lexend_Deca({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-lexend-deca",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "https://typer.codes"),
  title: {
    default: "typer.codes | minimalist typing test for developers",
    template: "%s · typer.codes",
  },
  description:
    "Practice real procedural and live GitHub code across 40 programming languages with Syntax DNA tracking, developer ranks, and multiplayer code races.",
  keywords: [
    "coding typing test",
    "developer typing speed",
    "programming typing practice",
    "wpm code test",
    "typer.codes",
    "monkeytype for developers",
  ],
  icons: {
    icon: [
      { url: "/icon.svg?v=5", type: "image/svg+xml" },
      { url: "/favicon-32x32.png?v=5", sizes: "32x32", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png?v=5",
    shortcut: "/favicon.ico?v=5",
  },
  openGraph: {
    title: "typer.codes | minimalist typing test for developers",
    description:
      "Practice real procedural and live GitHub code across 40 programming languages with Syntax DNA tracking, developer ranks, and multiplayer code races.",
    type: "website",
    siteName: "typer.codes",
    images: [
      {
        url: "/og-image.png?v=3",
        width: 1200,
        height: 630,
        alt: "typer.codes | minimalist typing test for developers",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "typer.codes | minimalist typing test for developers",
    description:
      "Practice real procedural and open-source GitHub code across 40 programming languages.",
    images: ["/og-image.png?v=3"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#323437",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, settings, announcements, globalTroll, headerStore] = await Promise.all([
    getCurrentUser(),
    getSiteSettings(),
    getActiveAnnouncements(),
    getGlobalTroll(),
    headers(),
  ]);
  const nonce = headerStore.get("x-nonce") || undefined;
  const initialUserNotifications = user
    ? await getUserNotifications(user.id, 40).catch(() => [])
    : [];

  const initialThemeId = user?.preferences?.theme || settings.defaultTheme || "serika-dark";
  const cssVars = getThemeCssVars(initialThemeId);

  return (
    <html
      lang="en"
      className={`${jetbrainsMono.variable} ${lexendDeca.variable}`}
      style={cssVars as React.CSSProperties}
      suppressHydrationWarning
    >
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var raw = localStorage.getItem("typercodes:prefs");
                  if (!raw) return;
                  var p = JSON.parse(raw);
                  var themes = {
                    "high-contrast-dark": ["#111214","#1a1c20","#f5c518","#ffffff","#9ea3ae","#2e323a","#ff5c6c","#6e1f29"],
                    "carbon-dark": ["#111215","#191b20","#e5b920","#e6e8ed","#5e6573","#262a33","#e05260","#5c1f27"],
                    "serika-dark": ["#323437","#2c2e31","#e2b714","#d1d0c5","#646669","#45474a","#ca4754","#7e2a33"],
                    "tokyo-night": ["#1a1b26","#16161e","#7aa2f7","#c0caf5","#565f89","#292e42","#f7768e","#914c54"],
                    "gruvbox-dark": ["#282828","#212121","#d79921","#ebdbb2","#7c6f64","#3c3836","#fb4934","#9d0006"],
                    "catppuccin-mocha": ["#1e1e2e","#181825","#cba6f7","#cdd6f4","#6c7086","#313244","#f38ba8","#a64d68"],
                    "nord": ["#2e3440","#272c36","#88c0d0","#d8dee9","#616e88","#3b4252","#bf616a","#7c3f45"],
                    "dracula": ["#282a36","#21222c","#bd93f9","#f8f8f2","#6272a4","#343746","#ff5555","#9c3030"],
                    "monokai-pro": ["#2d2a2e","#221f22","#ffd866","#fcfcfa","#727072","#403e41","#ff6188","#9e3a53"],
                    "github-dark": ["#0d1117","#161b22","#58a6ff","#c9d1d9","#6e7681","#21262d","#f85149","#8e2d29"],
                    "rose-pine": ["#191724","#1f1d2e","#ebbcba","#e0def4","#6e6a86","#26233a","#eb6f92","#8a3e54"],
                    "solarized-dark": ["#002b36","#073642","#b58900","#eee8d5","#586e75","#0e4352","#dc322f","#7c1d1b"],
                    "vesper": ["#101010","#181818","#ffc799","#eaeaea","#5c5c5c","#232323","#ff8080","#8c3c3c"],
                    "paper-light": ["#f2f0ec","#e6e2da","#b87a00","#2c2b29","#8a857b","#d8d3c8","#c23b42","#e5a6aa"]
                  };
                  var t = themes[p.theme];
                  if (!t) return;
                  var r = document.documentElement.style;
                  r.setProperty("--bg", t[0]);
                  r.setProperty("--bg-alt", t[1]);
                  r.setProperty("--main", t[2]);
                  r.setProperty("--caret", t[2]);
                  r.setProperty("--text", t[3]);
                  r.setProperty("--sub", t[4]);
                  r.setProperty("--sub-alt", t[5]);
                  r.setProperty("--error", t[6]);
                  r.setProperty("--error-extra", t[7]);
                } catch(e) {}
              })();
            `,
          }}
        />
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: "typer.codes",
              url: process.env.SITE_URL || "https://typer.codes",
              description:
                "Minimalist typing test for developers across 40 programming languages with procedural AST snippets, live GitHub code, Syntax DNA tracking, and live code races.",
              applicationCategory: "DeveloperApplication",
              operatingSystem: "Any",
              offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: "USD",
              },
            }),
          }}
        />
      </head>
      <body className="min-h-dvh flex flex-col bg-[var(--bg)] text-[var(--text)] overflow-x-clip">
        <AppProvider
          initialUser={user}
          initialSettings={settings}
          initialAnnouncements={announcements}
          initialUserNotifications={initialUserNotifications}
          initialGlobalTroll={globalTroll}
        >
          <TrollOverlay />
          <AnnouncementBanner />
          <div className="flex-1 flex flex-col w-full max-w-[1536px] mx-auto px-4 sm:px-10 lg:px-14">
            <Header />
            <main className="flex-1 flex flex-col justify-center">
              <PageTransition>{children}</PageTransition>
            </main>
            <Footer />
          </div>
          <DeferredModals />
          <CookieNotice />
        </AppProvider>
      </body>
    </html>
  );
}
