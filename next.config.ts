import type { NextConfig } from "next";

/**
 * SQL Empire is a fully static site (no server in v1).
 * - `output: "export"` emits plain HTML/JS/CSS into `out/`.
 * - Cache Components / Partial Prefetching are not supported with static export, so they are off.
 * - Security headers cannot be set from here for a static export, and none are set yet
 *   (docs/deployment.md). Add them with the server runtime that auth and payments need.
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
