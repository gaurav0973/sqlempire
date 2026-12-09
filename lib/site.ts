export const SITE = {
  name: "SQL Empire",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://sqlempire.mauryai.ai").replace(/\/$/, ""),
  description:
    "Learn SQL from zero by watching your queries come alive. 50 hands-on levels with a step-by-step visual simulator — free, no sign-up, runs in your browser.",
  plausibleDomain: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? "",
  plausibleSrc: process.env.NEXT_PUBLIC_PLAUSIBLE_SRC ?? "https://plausible.io/js/script.js",
} as const;
