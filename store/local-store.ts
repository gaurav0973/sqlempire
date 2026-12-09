import { migrate } from "./migrations";
import { emptyProgress, type ProgressState, type ProgressStore } from "./types";

export const STORAGE_KEY = "sqlempire:progress";

/** In-memory store: used when localStorage is unavailable, and in tests. */
export class MemoryProgressStore implements ProgressStore {
  readonly kind = "memory" as const;
  private data: ProgressState = emptyProgress();
  constructor(readonly degradedReason?: string) {}
  async load() {
    return structuredClone(this.data);
  }
  async save(state: ProgressState) {
    this.data = structuredClone(state);
  }
  async clear() {
    this.data = emptyProgress();
  }
}

/**
 * localStorage-backed store. If storage throws (private mode, quota, disabled), it transparently
 * falls back to memory and reports `degradedReason` so the UI can show a notice.
 */
export class LocalProgressStore implements ProgressStore {
  private fallback: MemoryProgressStore | null = null;
  constructor(
    private readonly storage: Storage | undefined = typeof window !== "undefined"
      ? window.localStorage
      : undefined,
  ) {
    try {
      if (!this.storage) throw new Error("no storage");
      const probe = `${STORAGE_KEY}:probe`;
      this.storage.setItem(probe, "1");
      this.storage.removeItem(probe);
    } catch {
      this.fallback = new MemoryProgressStore(
        "Your browser is blocking local storage, so progress will be lost when you close this tab.",
      );
    }
  }
  get kind() {
    return this.fallback ? ("memory" as const) : ("local" as const);
  }
  get degradedReason() {
    return this.fallback?.degradedReason;
  }
  async load(): Promise<ProgressState> {
    if (this.fallback) return this.fallback.load();
    try {
      const raw = this.storage!.getItem(STORAGE_KEY);
      if (!raw) return emptyProgress();
      return migrate(JSON.parse(raw));
    } catch {
      // Corrupt JSON: start fresh but keep the bad blob for debugging.
      try {
        const raw = this.storage!.getItem(STORAGE_KEY);
        if (raw) this.storage!.setItem(`${STORAGE_KEY}:corrupt`, raw);
      } catch {
        /* ignore */
      }
      return emptyProgress();
    }
  }
  async save(state: ProgressState) {
    if (this.fallback) return this.fallback.save(state);
    try {
      this.storage!.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      const quota = e instanceof DOMException && (e.name === "QuotaExceededError" || e.code === 22);
      this.fallback = new MemoryProgressStore(
        quota
          ? "Browser storage is full, so new progress is only kept until you close this tab."
          : "Saving progress failed, so it is only kept until you close this tab.",
      );
      await this.fallback.save(state);
    }
  }
  async clear() {
    if (this.fallback) return this.fallback.clear();
    try {
      this.storage!.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
}
