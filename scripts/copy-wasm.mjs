// Copies the sql.js WASM binary into public/ under a versioned, immutable-cacheable filename.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(root, "node_modules/sql.js/package.json"), "utf8"));
const outDir = join(root, "public/sqljs");
mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) rmSync(join(outDir, f));
const target = `sql-wasm-${pkg.version}.wasm`;
copyFileSync(join(root, "node_modules/sql.js/dist/sql-wasm-browser.wasm"), join(outDir, target));
console.log(`[copy-wasm] public/sqljs/${target}`);
