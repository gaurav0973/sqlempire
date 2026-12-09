import type { NextConfig } from "next";

/**
 * SQL Empire is a fully static site (no server in v1).
 * - `output: "export"` emits plain HTML/JS/CSS into `out/`.
 * - Cache Components / Partial Prefetching are not supported with static export, so they are off.
 * - Security headers cannot be set from here for static exports; they live in `vercel.json`
 *   and `public/_headers` (Cloudflare Pages), and a per-page hash-based CSP <meta> is injected
 *   after the build by `scripts/postbuild-csp.ts`.
 */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: false,
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  experimental: {
    agentFeedback: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
