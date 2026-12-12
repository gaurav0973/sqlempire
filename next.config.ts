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
  // The answer checker runs in a worker thread from a file bundled before the build
  // (scripts/build-check-worker.mjs). Nothing imports it, so it is listed for the routes that start it.
  outputFileTracingIncludes: {
    "/api/problems/*/check": ["./engine/generated/check-worker.cjs"],
    "/api/lessons/*/tasks/*/check": ["./engine/generated/check-worker.cjs"],
  },
  reactStrictMode: true,
  // Cheap protections that need no allow-list: no guessing file types, no framing of the site by another
  // page, a short referrer, and no camera, microphone or location. (A Content-Security-Policy is still to
  // do: docs/deployment.md.)
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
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
