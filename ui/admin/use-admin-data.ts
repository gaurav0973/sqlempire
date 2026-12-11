"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * Load JSON from an admin API route. `reload()` fetches again (after a change). `url` of null waits.
 * A failed request keeps the last good data and sets `error`.
 */
export function useAdminData<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!url) return;
    const ctrl = new AbortController();
    fetch(url, { signal: ctrl.signal, credentials: "same-origin", cache: "no-store" })
      .then(async (r) => {
        if (!r.ok)
          throw new Error(
            ((await r.json().catch(() => null)) as { error?: string })?.error ?? `HTTP ${r.status}`,
          );
        return r.json() as Promise<T>;
      })
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(e instanceof Error ? e.message : "failed");
      });
    return () => ctrl.abort();
  }, [url, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading: !!url && !data && !error, reload };
}

/** Send a change to an admin route; resolves to an error message or null when it worked. */
export async function sendAdmin(
  url: string,
  method: "POST" | "PUT" | "DELETE",
  body?: unknown,
): Promise<string | null> {
  try {
    const r = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.ok) return null;
    return ((await r.json().catch(() => null)) as { error?: string })?.error ?? `HTTP ${r.status}`;
  } catch {
    return "network_error";
  }
}

/** Like sendAdmin, but keeps the list of problems an admin route found with what was sent. */
export async function sendAdminForm(
  url: string,
  method: "POST" | "PUT" | "PATCH",
  body: unknown,
): Promise<{ ok: true } | { ok: false; problems: string[] }> {
  try {
    const r = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (r.ok) return { ok: true };
    const b = (await r.json().catch(() => null)) as { error?: string; problems?: string[] } | null;
    return {
      ok: false,
      problems: b?.problems ?? [`Did not work (${b?.error ?? `HTTP ${r.status}`}).`],
    };
  } catch {
    return { ok: false, problems: ["Could not reach the server."] };
  }
}
