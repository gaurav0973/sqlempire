import {
  applyDelta,
  diffProgress,
  emptySnapshot,
  isEmptyDelta,
  mergeProgress,
  type Delta,
  type Snapshot,
} from "@/lib/progress-sync";
import type { ProgressState, ProgressStore } from "./types";

/** The network calls, behind an interface so tests can use a fake. */
export interface ProgressApi {
  get(): Promise<Snapshot>;
  patch(delta: Delta, opts?: { keepalive?: boolean }): Promise<void>;
  clear(): Promise<void>;
}

async function call(path: RequestInit, keepalive = false) {
  const res = await fetch("/api/progress", { ...path, keepalive, credentials: "same-origin" });
  if (!res.ok) throw new Error(`progress api ${res.status}`);
  return res;
}

export const fetchProgressApi: ProgressApi = {
  async get() {
    const res = await call({ method: "GET" });
    return (await res.json()) as Snapshot;
  },
  async patch(delta, opts) {
    await call(
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(delta),
      },
      opts?.keepalive,
    );
  },
  async clear() {
    await call({ method: "DELETE" });
  },
};

const OFFLINE =
  "Could not reach the server, so your latest progress is saved on this device and will sync later.";

/**
 * The account-backed store. The browser copy stays the one the UI reads and writes, so the site works the
 * same offline and the screens never wait on the network. Saves go to the browser at once and to the
 * server a few seconds later, as only what changed.
 */
export class SyncedProgressStore implements ProgressStore {
  readonly kind = "remote" as const;
  degradedReason?: string;
  /** What the server is known to hold. */
  private synced: Snapshot = emptySnapshot();
  private latest: ProgressState | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private chain: Promise<void> = Promise.resolve();

  constructor(
    private readonly local: ProgressStore,
    private readonly api: ProgressApi,
    private readonly delayMs = 3000,
    private readonly retryMs = 30_000,
  ) {}

  /**
   * Merge this device's progress with the account's, keep the result on both sides, and return it.
   * Throws when the server cannot be reached, so the caller can keep using the browser copy and try later.
   */
  async load(): Promise<ProgressState> {
    const [local, remote] = await Promise.all([this.local.load(), this.api.get()]);
    const merged: ProgressState = { ...local, ...mergeProgress(local, remote) };
    await this.local.save(merged);
    this.synced = remote;
    this.latest = merged;
    this.degradedReason = undefined;
    await this.push();
    return merged;
  }

  async save(state: ProgressState): Promise<void> {
    await this.local.save(state);
    this.latest = state;
    this.schedule(this.delayMs);
  }

  async clear(): Promise<void> {
    this.cancel();
    await this.local.clear();
    this.latest = null;
    this.synced = emptySnapshot();
    await this.api.clear().catch(() => undefined);
  }

  /** Send anything still waiting. `keepalive` lets the request finish while the page is closing. */
  flush(keepalive = false): Promise<void> {
    this.cancel();
    return this.push(keepalive);
  }

  private cancel() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(ms: number) {
    this.cancel();
    this.timer = setTimeout(() => void this.push(), ms);
  }

  /** Pushes run one after another, so two saves never race and each sends the difference from the last success. */
  private push(keepalive = false): Promise<void> {
    this.chain = this.chain.then(async () => {
      if (!this.latest) return;
      const delta = diffProgress(this.synced, this.latest);
      if (isEmptyDelta(delta)) return;
      try {
        await this.api.patch(delta, { keepalive });
        this.synced = applyDelta(this.synced, delta);
        this.degradedReason = undefined;
      } catch {
        this.degradedReason = OFFLINE;
        this.schedule(this.retryMs);
      }
    });
    return this.chain;
  }
}
