import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { JetBrains_Mono, Lexend_Deca, Roboto_Mono } from "next/font/google";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth/session";
import { getActiveAnnouncements, getGlobalTroll, getPublishedPartnerThemes, getSiteSettings } from "@/lib/db";
import { getUserNotifications } from "@/lib/notifications";
import { partnerThemeToDefinition } from "@/lib/partnerThemes";
import { getThemeCssVars, getVisibleThemes, resolveAccessibleThemeId } from "@/lib/themes";
import { AppProvider } from "@/components/AppContext";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { CustomBackgroundLayer } from "@/components/CustomBackgroundLayer";
import { SeasonalOverlay } from "@/components/SeasonalOverlay";
import { TrollOverlay } from "@/components/TrollOverlay";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { DeferredModals } from "@/components/DeferredModals";
import { CookieNotice } from "@/components/CookieNotice";
import { ContrastSafetyBar } from "@/components/ContrastSafetyBar";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { PageTransition } from "@/components/PageTransition";

const robotoMono = Roboto_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-roboto-mono",
  display: "swap",
});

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
  alternates: {
    canonical: "/",
  },
  title: {
    default: "typer.codes | minimalist typing test for developers",
    template: "%s · typer.codes",
  },
  description:
    "Free minimalist typing test for developers across 40 programming languages. Practice compositional procedural & live GitHub code, Syntax DNA drills, 90+ themes, ranks, and live 1v1 races.",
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
      { url: "/favicon-48x48.png?v=9", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png?v=9", sizes: "96x96", type: "image/png" },
      { url: "/favicon-192x192.png?v=9", sizes: "192x192", type: "image/png" },
      { url: "/favicon-32x32.png?v=9", sizes: "32x32", type: "image/png" },
      { url: "/icon.svg?v=9", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png?v=9",
    shortcut: "/favicon.ico?v=9",
  },
  openGraph: {
    title: "typer.codes | minimalist typing test for developers",
    description:
      "Free minimalist typing test for developers across 40 programming languages. Practice compositional procedural & live GitHub code, Syntax DNA drills, 90+ themes, ranks, and live 1v1 races.",
    type: "website",
    siteName: "typer.codes",
    images: [
      {
        url: "/og-image.png?v=9",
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
      "Free typing test across 40 programming languages with procedural & live GitHub code, Syntax DNA drills, 90+ themes, and live 1v1 races.",
    images: ["/og-image.png?v=9"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#22242a",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, settings, announcements, globalTroll, partnerThemes, headerStore] = await Promise.all([
    getCurrentUser(),
    getSiteSettings(),
    getActiveAnnouncements(),
    getGlobalTroll(),
    getPublishedPartnerThemes(),
    headers(),
  ]);
  const nonce = headerStore.get("x-nonce") || undefined;
  const initialUserNotifications = user
    ? await getUserNotifications(user.id, 40).catch(() => [])
    : [];

  const partnerThemeDefs = partnerThemes.map(partnerThemeToDefinition);
  const initialThemeId = resolveAccessibleThemeId(
    user?.preferences?.theme || settings.defaultTheme || "typer-dark",
    settings.seasonal,
    settings.defaultTheme || "typer-dark",
    partnerThemeDefs
  );
  const cssVars = getThemeCssVars(initialThemeId, partnerThemeDefs);
  const preHydrationThemes = Object.fromEntries(
    getVisibleThemes(settings.seasonal, partnerThemeDefs).map((t) => [
      t.id,
      [t.bg, t.bgAlt, t.main, t.text, t.sub, t.subAlt, t.error, t.errorExtra],
    ])
  );
  const preHydrationThemesJson = JSON.stringify(preHydrationThemes).replace(/</g, "\\u003c");

  return (
    <html
      lang="en"
      className={`${robotoMono.variable} ${jetbrainsMono.variable} ${lexendDeca.variable}`}
      style={cssVars as React.CSSProperties}
      suppressHydrationWarning
    >
      <head>
        <script src="/chunk-load-recovery.js?v=2.33.1" nonce={nonce} />
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var raw = localStorage.getItem("typercodes:prefs");
                  if (!raw) return;
                  var p = JSON.parse(raw);
                  var r = document.documentElement.style;
                  if (p.fontWeight === 400 || p.fontWeight === 500 || p.fontWeight === 600) {
                    r.setProperty("--font-weight", String(p.fontWeight));
                  }
                  if (p.themeMode === "custom" && p.customTheme && p.customTheme.bg) {
                    var c = p.customTheme;
                    r.setProperty("--bg", c.bg);
                    r.setProperty("--bg-alt", c.bgAlt || c.bg);
                    r.setProperty("--main", c.main);
                    r.setProperty("--caret", c.caret || c.main);
                    r.setProperty("--text", c.text);
                    r.setProperty("--sub", c.sub);
                    r.setProperty("--sub-alt", c.subAlt);
                    r.setProperty("--error", c.error);
                    r.setProperty("--error-extra", c.errorExtra || c.error);
                    r.setProperty("--error-colorful", c.colorfulError || c.error);
                    r.setProperty("--error-extra-colorful", c.colorfulErrorExtra || c.errorExtra || c.error);
                    return;
                  }
                  var themes = ${preHydrationThemesJson};
                  var t = themes[p.theme];
                  if (!t) return;
                  r.setProperty("--bg", t[0]);
                  r.setProperty("--bg-alt", t[1]);
                  r.setProperty("--main", t[2]);
                  r.setProperty("--caret", t[2]);
                  r.setProperty("--text", t[3]);
                  r.setProperty("--sub", t[4]);
                  r.setProperty("--sub-alt", t[5]);
                  r.setProperty("--error", t[6]);
                  r.setProperty("--error-extra", t[7]);
                  r.setProperty("--error-colorful", t[6]);
                  r.setProperty("--error-extra-colorful", t[7]);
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
                "Free minimalist typing test for developers across 40 programming languages with compositional procedural code, live GitHub files, Syntax DNA drills, 22 themes, and live 1v1 code races.",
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
          initialPartnerThemes={partnerThemes}
        >
          <MaintenanceGate
            pageContent={<PageTransition>{children}</PageTransition>}
            shell={
              <>
                <CustomBackgroundLayer />
                <SeasonalOverlay />
                <TrollOverlay />
                <AnnouncementBanner />
                <div className="relative z-10 flex-1 flex flex-col w-full max-w-[1380px] mx-auto px-5 sm:px-10">
                  <Header />
                  <main className="flex-1 flex flex-col justify-center">
                    <PageTransition>{children}</PageTransition>
                  </main>
                  <Footer />
                </div>
                <DeferredModals />
                <CookieNotice />
                <ContrastSafetyBar />
              </>
            }
          />
        </AppProvider>
      </body>
    </html>
  );
}
