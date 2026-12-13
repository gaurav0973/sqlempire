"use client";
import { useCallback, useEffect, useState } from "react";

const reason = async (r: Response) =>
  (await r.json().catch(() => null)) as { error?: string; problems?: string[] } | null;

/**
 * Load JSON from one of this site's API routes. `url` of null waits. It loads again when `url` or `again`
 * changes, or on `reload()`. A failed request keeps the last good data and sets `error`.
 */
export function useJson<T>(url: string | null, again?: unknown) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!url) return;
    const ctrl = new AbortController();
    fetch(url, { signal: ctrl.signal, credentials: "same-origin", cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error((await reason(r))?.error ?? `HTTP ${r.status}`);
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
  }, [url, again, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading: !!url && !data && !error, reload };
}

/** How a change went: `problems` are readable lines about what was sent. */
export type Sent = { ok: true } | { ok: false; error: string; problems: string[] };

/** Send a change to one of this site's API routes. */
export async function sendJson(
  url: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<Sent> {
  const failed = (error: string, problems = [`Did not work (${error}).`]): Sent => ({
    ok: false,
    error,
    problems,
  });
  try {
    const r = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.ok) return { ok: true };
    const b = await reason(r);
    return failed(b?.error ?? `HTTP ${r.status}`, b?.problems);
  } catch {
    return failed("network_error", ["Could not reach the server."]);
  }
}
