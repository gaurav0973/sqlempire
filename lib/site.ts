export const SITE = {
  name: "SQL Empire",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://sqlempire.mauryai.ai").replace(/\/$/, ""),
  description:
    "The LeetCode Top SQL 50, visualised. Write a query and watch it run step by step, from FROM to the final result. Free to use. Sign in to save your progress. Queries run in your browser.",
  plausibleDomain: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? "",
  plausibleSrc: process.env.NEXT_PUBLIC_PLAUSIBLE_SRC ?? "https://plausible.io/js/script.js",
} as const;
