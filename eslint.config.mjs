import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // The content loader reads files with node:fs, so only server code may import it.
  {
    files: ["ui/**/*.{ts,tsx}", "store/**/*.{ts,tsx}", "visualizer/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/content/loader", "**/content/loader"],
              message:
                "The content loader is server-only (node:fs). Take the data as props from a page.",
            },
            {
              group: ["@/db/*", "@/engine/server-check", "@/lib/http"],
              message:
                "Server-only: the browser reaches the database and the answer checker through app/api.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The bundled answer-check worker (scripts/build-check-worker.mjs).
    "engine/generated/**",
  ]),
]);

export default eslintConfig;
