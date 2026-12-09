"use client";
/**
 * Main-thread facade over the SQL worker: lazy start, per-call watchdog timeouts (terminate and
 * respawn on overrun), crash recovery, and automatic re-seeding of the current problem after restart.
 */
import * as Comlink from "comlink";
import type { Table } from "@/content/schema";
import type { VizOutcome } from "@/visualizer/types";
import { timeoutError } from "./errors";
import type { CheckSpec, SessionMode } from "./session";
import type { WorkerApi } from "./sql.worker";
import { LIMITS, type CheckOutcome, type FriendlyError, type RunOutcome } from "./types";

class TimeoutErr extends Error {}
class CrashErr extends Error {}

const crashError = (detail?: string): FriendlyError => ({
  kind: "internal",
  title: "The SQL engine stopped unexpectedly",
  explanation: "It has been restarted automatically. Your query and progress are safe.",
  suggestion: "Try running the query again.",
  raw: detail,
});

export class SqlEngine {
  private worker: Worker | null = null;
  private api: Comlink.Remote<WorkerApi> | null = null;
  private loadedKey: string | null = null;
  private level: { key: string; tables: Table[]; mode?: SessionMode } | null = null;
  private crash: { promise: Promise<never>; reject: (e: Error) => void } | null = null;
  /** Number of restarts, exposed for diagnostics/tests. */
  restarts = 0;

  private spawn() {
    const worker = new Worker(new URL("./sql.worker.ts", import.meta.url), {
      type: "module",
      name: "sql-engine",
    });
    let reject!: (e: Error) => void;
    const promise = new Promise<never>((_, r) => (reject = r));
    promise.catch(() => {});
    this.crash = { promise, reject };
    const onFail = (msg: string) => {
      reject(new CrashErr(msg));
      this.kill();
    };
    worker.addEventListener("error", (e) => onFail(e.message || "worker error"));
    worker.addEventListener("messageerror", () => onFail("message error"));
    this.worker = worker;
    this.api = Comlink.wrap<WorkerApi>(worker);
    this.loadedKey = null;
  }

  private kill() {
    if (this.worker) {
      this.worker.terminate();
      this.restarts++;
    }
    this.api?.[Comlink.releaseProxy]?.();
    this.worker = null;
    this.api = null;
    this.loadedKey = null;
  }

  private race<T>(p: Promise<T>, ms: number): Promise<T> {
    let timer: ReturnType<typeof setTimeout>;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new TimeoutErr()), ms);
    });
    return Promise.race([p, timeout, this.crash!.promise]).finally(() => clearTimeout(timer));
  }

  /** Make sure the worker exists and has the current problem loaded. */
  private async ready(): Promise<Comlink.Remote<WorkerApi>> {
    if (!this.level) throw new Error("No problem selected");
    if (!this.api) this.spawn();
    if (this.loadedKey !== this.level.key) {
      const { key, tables, mode } = this.level;
      try {
        // First load also downloads + compiles the WASM: allow more time.
        await this.race(this.api!.load(key, tables, mode), 30_000);
      } catch (e) {
        this.kill();
        throw e;
      }
      this.loadedKey = key;
    }
    return this.api!;
  }

  setLevel(key: string, tables: Table[], mode?: SessionMode) {
    this.level = { key, tables, mode };
  }

  /** Start the worker + WASM download early (e.g. when the editor mounts). */
  async warmUp(): Promise<void> {
    try {
      await this.ready();
    } catch {
      /* surfaced on first real call */
    }
  }

  /** Outcomes are unions with an `{ ok: false, error }` branch, so failures map onto the same type. */
  private async call<T extends { ok: boolean }>(
    fn: (api: Comlink.Remote<WorkerApi>) => unknown,
    ms: number,
  ): Promise<T> {
    const fail = (error: FriendlyError) => ({ ok: false, error }) as unknown as T;
    try {
      const api = await this.ready();
      return await this.race(fn(api) as Promise<T>, ms);
    } catch (e) {
      if (e instanceof TimeoutErr) {
        this.kill();
        return fail(timeoutError(ms));
      }
      if (e instanceof CrashErr) return fail(crashError(e.message));
      this.kill();
      return fail(crashError(e instanceof Error ? e.message : String(e)));
    }
  }

  run(sql: string): Promise<RunOutcome> {
    return this.call<RunOutcome>((a) => a.run(sql), LIMITS.runTimeoutMs);
  }
  check(sql: string, spec: CheckSpec): Promise<CheckOutcome> {
    return this.call<CheckOutcome>((a) => a.check(sql, spec), LIMITS.runTimeoutMs * 2);
  }
  visualize(sql: string): Promise<VizOutcome> {
    return this.call<VizOutcome>((a) => a.visualize(sql), LIMITS.vizTimeoutMs);
  }
  dispose() {
    this.kill();
  }
}

let shared: SqlEngine | null = null;
export function getEngine(): SqlEngine {
  shared ??= new SqlEngine();
  return shared;
}
