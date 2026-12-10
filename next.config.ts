import type { NextConfig } from "next";

/**
 * SQL Empire runs on the Next.js server runtime, because Clerk's middleware (proxy.ts) and sign-in
 * routes cannot be part of a static export. Pages that need no request data are still prerendered.
 * Security headers can now be set here (docs/deployment.md).
 */
const nextConfig: NextConfig = {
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
