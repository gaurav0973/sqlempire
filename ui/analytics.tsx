import Script from "next/script";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { SITE } from "@/lib/site";

/**
 * Analytics. Vercel Web Analytics is always on (no cookies, no personal data) and only records when the
 * site runs on Vercel. Plausible is optional: off unless NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set at build time.
 */
export function Analytics() {
  return (
    <>
      {/* Vercel Web Analytics: page views and visitors, shown in the Vercel project's Analytics tab. */}
      <VercelAnalytics />
      {/* Vercel Speed Insights: how fast pages feel to real visitors (Core Web Vitals), in the Speed Insights tab. */}
      <SpeedInsights />
      {SITE.plausibleDomain ? (
        <Script
          src={SITE.plausibleSrc}
          data-domain={SITE.plausibleDomain}
          strategy="afterInteractive"
        />
      ) : null}
    </>
  );
}
