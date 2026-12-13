import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

/** Analytics: no cookies, no personal data, and it only records when the site runs on Vercel. */
export function Analytics() {
  return (
    <>
      {/* Page views and visitors, shown in the Vercel project's Analytics tab. */}
      <VercelAnalytics />
      {/* How fast pages feel to real visitors (Core Web Vitals), in the Speed Insights tab. */}
      <SpeedInsights />
    </>
  );
}
