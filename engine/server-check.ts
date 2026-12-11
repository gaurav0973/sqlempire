import "server-only";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import type { CheckJob } from "./check-job";
import { timeoutError } from "./errors";
import type { CheckOutcome } from "./types";

/**
 * Runs answer checks on the server, in one long-lived worker thread (engine/check-worker.ts, bundled to
 * engine/generated/check-worker.cjs by `npm run build` and `npm run dev`). Checks run one at a time; a
 * check that overruns its time is stopped by terminating the worker, which the next check restarts.
 */
export const WORKER_FILE = join(process.cwd(), "engine", "generated", "check-worker.cjs");

/** How long one check may run, and how many may wait behind it before new ones are turned away. */
export const CHECK_TIMEOUT_MS = 5000;
const MAX_WAITING = 20;

/** Thrown when too many checks are waiting; the route answers 503 so the browser can try again. */
export class CheckerBusy extends Error {}

type Reply = { id: number; outcome?: CheckOutcome; failure?: string };

export class CheckPool {
  private worker: Worker | null = null;
  private seq = 0;
  private waiting = 0;
  private chain: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly file = WORKER_FILE,
    private readonly timeoutMs = CHECK_TIMEOUT_MS,
  ) {}

  run(job: CheckJob): Promise<CheckOutcome> {
    if (this.waiting >= MAX_WAITING) return Promise.reject(new CheckerBusy("checker busy"));
    this.waiting++;
    const next = this.chain.then(() => this.once(job)).finally(() => this.waiting--);
    this.chain = next.catch(() => undefined);
    return next;
  }

  /** Stop the worker (tests, or a server shutting down). */
  async close() {
    await this.worker?.terminate();
    this.worker = null;
  }

  private spawn(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker(/* turbopackIgnore: true */ this.file);
    w.unref();
    w.on("exit", () => {
      if (this.worker === w) this.worker = null;
    });
    this.worker = w;
    return w;
  }

  private once(job: CheckJob): Promise<CheckOutcome> {
    const w = this.spawn();
    const id = ++this.seq;
    return new Promise<CheckOutcome>((resolve, reject) => {
      const done = () => {
        clearTimeout(timer);
        w.off("message", onMessage);
        w.off("error", onError);
      };
      const onMessage = (m: Reply) => {
        if (m.id !== id) return;
        done();
        if (m.outcome) resolve(m.outcome);
        else reject(new Error(m.failure ?? "check failed"));
      };
      const onError = (e: Error) => {
        done();
        this.worker = null;
        reject(e);
      };
      const timer = setTimeout(() => {
        done();
        this.worker = null;
        void w.terminate();
        resolve({ ok: false, error: timeoutError(this.timeoutMs) });
      }, this.timeoutMs);
      w.on("message", onMessage);
      w.on("error", onError);
      w.postMessage({ id, job });
    });
  }
}

let shared: CheckPool | null = null;

/** Check one answer on the server's shared worker. */
export function runCheck(job: CheckJob): Promise<CheckOutcome> {
  shared ??= new CheckPool();
  return shared.run(job);
}
