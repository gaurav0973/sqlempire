// Bundles the server's check worker (engine/check-worker.ts) with sql.js and its WASM into one file,
// engine/generated/check-worker.cjs, which engine/server-check.ts starts as a Node worker thread.
import { build } from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outfile = process.argv[2] ?? join(root, "engine/generated/check-worker.cjs");

await build({
  entryPoints: [join(root, "engine/check-worker.ts")],
  outfile,
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node20",
  tsconfig: join(root, "tsconfig.json"),
  logLevel: "warning",
  legalComments: "none",
});
console.log(`[build-check-worker] ${outfile.replace(root, "").replace(/^[\\/]/, "")}`);
