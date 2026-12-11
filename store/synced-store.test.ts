import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Delta, Snapshot } from "@/lib/progress-sync";
import { MemoryProgressStore } from "./local-store";
import { SyncedProgressStore, type ProgressApi } from "./synced-store";
import { emptyProgress, type ProgressState } from "./types";

/** A pretend server that keeps a snapshot and can be switched off. */
function fakeApi(initial: Snapshot = { problems: {}, activity: {}, lessons: {} }) {
  const state = { server: initial, down: false, patches: [] as Delta[], cleared: 0 };
  const api: ProgressApi = {
    async get() {
      if (state.down) throw new Error("down");
      return structuredClone(state.server);
    },
    async patch(delta) {
      if (state.down) throw new Error("down");
      state.patches.push(delta);
      state.server = {
        problems: { ...state.server.problems, ...delta.problems },
        activity: {},
        lessons: {
          ...state.server.lessons,
          ...Object.fromEntries(
            delta.lessons.map((l) => [
              l.lesson,
              [...(state.server.lessons[l.lesson] ?? []), l.task],
            ]),
          ),
        },
      };
    },
    async clear() {
      state.cleared++;
      state.server = { problems: {}, activity: {}, lessons: {} };
    },
  };
  return { api, state };
}

const withProblem = (s: ProgressState, slug: string, over = {}): ProgressState => ({
  ...s,
  problems: { ...s.problems, [slug]: { solved: false, attempts: 0, hintsUsed: 0, ...over } },
});

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("SyncedProgressStore", () => {
  it("merges this device with the account on load and sends what the account lacks", async () => {
    const local = new MemoryProgressStore();
    await local.save(withProblem(emptyProgress(), "a", { solved: true }));
    const { api, state } = fakeApi({
      problems: { b: { solved: true, attempts: 1, hintsUsed: 0 } },
      activity: {},
      lessons: {},
    });
    const store = new SyncedProgressStore(local, api);

    const merged = await store.load();

    expect(Object.keys(merged.problems).sort()).toEqual(["a", "b"]);
    expect(Object.keys((await local.load()).problems).sort()).toEqual(["a", "b"]);
    expect(Object.keys(state.server.problems).sort()).toEqual(["a", "b"]);
    expect(state.patches).toHaveLength(1);
    expect(Object.keys(state.patches[0]!.problems)).toEqual(["a"]);
  });

  it("saves to the browser at once and to the server after the delay, as only what changed", async () => {
    const local = new MemoryProgressStore();
    const { api, state } = fakeApi();
    const store = new SyncedProgressStore(local, api, 3000);
    const loaded = await store.load();

    await store.save(withProblem(loaded, "a", { attempts: 1 }));
    expect((await local.load()).problems.a!.attempts).toBe(1);
    expect(state.patches).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(3000);
    expect(state.patches).toHaveLength(1);
    expect(Object.keys(state.patches[0]!.problems)).toEqual(["a"]);
  });

  it("sends one request for several quick changes", async () => {
    const { api, state } = fakeApi();
    const store = new SyncedProgressStore(new MemoryProgressStore(), api, 3000);
    let s = await store.load();
    for (const q of ["S", "SE", "SEL"]) {
      s = withProblem(s, "a", { lastQuery: q });
      await store.save(s);
      await vi.advanceTimersByTimeAsync(500);
    }
    await vi.advanceTimersByTimeAsync(3000);
    expect(state.patches).toHaveLength(1);
    expect(state.patches[0]!.problems.a!.lastQuery).toBe("SEL");
  });

  it("keeps working offline, reports it, and catches up when the server returns", async () => {
    const { api, state } = fakeApi();
    const store = new SyncedProgressStore(new MemoryProgressStore(), api, 1000, 5000);
    const loaded = await store.load();

    state.down = true;
    await store.save(withProblem(loaded, "a", { solved: true }));
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.degradedReason).toMatch(/saved on this device/);
    expect(state.patches).toHaveLength(0);

    state.down = false;
    await vi.advanceTimersByTimeAsync(5000);
    expect(store.degradedReason).toBeUndefined();
    expect(state.server.problems.a!.solved).toBe(true);
  });

  it("throws on load when the server is unreachable, so the caller can keep the browser copy", async () => {
    const { api, state } = fakeApi();
    state.down = true;
    await expect(new SyncedProgressStore(new MemoryProgressStore(), api).load()).rejects.toThrow();
  });

  it("flush sends pending changes immediately", async () => {
    const { api, state } = fakeApi();
    const store = new SyncedProgressStore(new MemoryProgressStore(), api, 3000);
    const loaded = await store.load();
    await store.save(withProblem(loaded, "a", { solved: true }));
    await store.flush(true);
    expect(state.server.problems.a!.solved).toBe(true);
  });

  it("clear empties the browser and the account", async () => {
    const local = new MemoryProgressStore();
    await local.save(withProblem(emptyProgress(), "a", { solved: true }));
    const { api, state } = fakeApi();
    const store = new SyncedProgressStore(local, api);
    await store.load();
    await store.clear();
    expect(Object.keys((await local.load()).problems)).toHaveLength(0);
    expect(state.cleared).toBe(1);
  });
});
