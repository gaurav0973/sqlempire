import Script from "next/script";
import { SITE } from "@/lib/site";

/**
 * Optional, privacy-friendly analytics (Plausible): no cookies, no personal data.
 * Disabled unless NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set at build time.
 */
export function Analytics() {
  if (!SITE.plausibleDomain) return null;
  return (
    <Script
      src={SITE.plausibleSrc}
      data-domain={SITE.plausibleDomain}
      strategy="afterInteractive"
    />
  );
}
