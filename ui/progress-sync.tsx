"use client";
import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { LocalProgressStore } from "@/store/local-store";
import { fetchProgressApi, SyncedProgressStore } from "@/store/synced-store";
import { useProgress } from "@/store/use-progress";

/** Which account this browser's saved progress belongs to, so a second person never inherits it. */
const OWNER_KEY = "sqlempire:owner";

const owner = {
  get: () => {
    try {
      return localStorage.getItem(OWNER_KEY);
    } catch {
      return null;
    }
  },
  set: (id: string | null) => {
    try {
      if (id) localStorage.setItem(OWNER_KEY, id);
      else localStorage.removeItem(OWNER_KEY);
    } catch {
      // Storage blocked: progress is already memory-only.
    }
  },
};

/**
 * Connects the progress store to the signed-in account. Renders nothing. Signed out, the site keeps using
 * the browser alone. On sign-in the browser's progress is merged into the account once; after that every
 * change is saved to both. If the server is unreachable it keeps working on the browser copy and retries.
 */
export function ProgressSync() {
  const { isLoaded, isSignedIn, userId } = useAuth();

  useEffect(() => {
    if (!isLoaded) return;
    const progress = useProgress.getState();

    if (!isSignedIn || !userId) {
      // Signed out after being signed in: do not leave this learner's progress on the screen.
      if (progress.backend instanceof SyncedProgressStore) {
        owner.set(null);
        void progress.detach();
      }
      return;
    }

    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let store: SyncedProgressStore | null = null;

    const connect = async (attempt = 0) => {
      await useProgress.getState().hydrate();
      if (cancelled) return;
      // Progress left by someone else on this browser is not theirs to give this account.
      const previous = owner.get();
      if (previous && previous !== userId) await useProgress.getState().detach();
      if (cancelled) return;
      store = new SyncedProgressStore(new LocalProgressStore(), fetchProgressApi);
      try {
        await useProgress.getState().attach(store);
        owner.set(userId);
      } catch {
        store = null;
        if (!cancelled)
          retry = setTimeout(
            () => void connect(attempt + 1),
            Math.min(60_000, 2000 * 2 ** attempt),
          );
      }
    };
    void connect();

    const online = () => {
      if (!store) void connect();
    };
    // Send anything pending while the tab is being closed or hidden.
    const leave = () => {
      if (document.visibilityState === "hidden") void store?.flush(true);
    };
    addEventListener("online", online);
    document.addEventListener("visibilitychange", leave);
    return () => {
      cancelled = true;
      clearTimeout(retry);
      removeEventListener("online", online);
      document.removeEventListener("visibilitychange", leave);
    };
  }, [isLoaded, isSignedIn, userId]);

  return null;
}
