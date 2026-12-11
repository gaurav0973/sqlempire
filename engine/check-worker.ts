/**
 * The server's SQL sandbox: a Node worker thread that checks answers with sql.js. It is bundled on its
 * own (scripts/build-check-worker.mjs, with the WASM inlined) and started by engine/server-check.ts,
 * which terminates it when a query runs too long, so a runaway query can never block the server.
 */
import { parentPort } from "node:worker_threads";
import initSqlJs from "sql.js/dist/sql-wasm-inline.js";
import { createChecker, type CheckJob } from "./check-job";

const ready = initSqlJs().then(createChecker);

parentPort!.on("message", async ({ id, job }: { id: number; job: CheckJob }) => {
  try {
    const check = await ready;
    parentPort!.postMessage({ id, outcome: check(job) });
  } catch (e) {
    parentPort!.postMessage({ id, failure: e instanceof Error ? e.message : String(e) });
  }
});
