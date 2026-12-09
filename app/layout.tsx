import type { Metadata, Viewport } from "next";
import { Cinzel, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { SITE } from "@/lib/site";
import { SiteHeader } from "@/ui/site-header";
import { themeInitScript } from "@/ui/theme";
import { Analytics } from "@/ui/analytics";
import "./globals.css";

const cinzel = Cinzel({ variable: "--font-cinzel", subsets: ["latin"], weight: ["600", "700"], display: "swap" });
const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: ["400", "600"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} — Learn SQL by watching it work`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: ["learn SQL", "SQL tutorial", "SQL visualizer", "SQL for beginners", "SQLite", "interactive SQL", "SQL game"],
  openGraph: { type: "website", siteName: SITE.name, url: SITE.url, locale: "en_US" },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5eedf" },
    { media: "(prefers-color-scheme: dark)", color: "#140c0d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${cinzel.variable} ${plex.variable} ${mono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="parchment flex min-h-full flex-col">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex flex-1 flex-col">
          {children}
        </main>
        <Analytics />
      </body>
    </html>
  );
}
