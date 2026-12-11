import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { getSummaries } from "@/content/loader";
import { SITE } from "@/lib/site";
import { ProgressSync } from "@/ui/progress-sync";
import { ThemeProvider, ThemeScript } from "@/ui/chai/theme-provider";
import { RouteFooter } from "@/ui/route-footer";
import { SiteHeader } from "@/ui/site-header";
import { AnnouncementBanner } from "@/ui/announcement-banner";
import { Analytics } from "@/ui/analytics";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name}: watch your SQL run, step by step`,
    template: `%s · ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [
    "SQL visualizer",
    "LeetCode SQL 50",
    "Top SQL 50",
    "learn SQL",
    "SQL practice",
    "SQLite",
    "interactive SQL",
  ],
  openGraph: { type: "website", siteName: SITE.name, url: SITE.url, locale: "en_US" },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="dark h-full" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="flex min-h-full flex-col">
        <ClerkProvider appearance={{ options: { logoImageUrl: "/icon.svg" } }}>
          <ThemeProvider>
            <a href="#main" className="skip-link">
              Skip to content
            </a>
            <AnnouncementBanner />
            <SiteHeader total={getSummaries().length} />
            <main id="main" className="flex flex-1 flex-col">
              {children}
            </main>
            <RouteFooter />
          </ThemeProvider>
          <Analytics />
          <ProgressSync />
        </ClerkProvider>
      </body>
    </html>
  );
}
