"use client";
import { useEffect, useState } from "react";

/**
 * The text of the hints a learner has revealed, fetched from the server (POST /api/problems/[slug]/hints,
 * which also saves the count). `revealed` comes from progress; the texts arrive a moment later. `failed`
 * is set when the server could not be reached.
 */
export function useHints(slug: string, revealed: number) {
  const [state, setState] = useState<{ slug: string; hints: string[]; failed: boolean }>({
    slug,
    hints: [],
    failed: false,
  });
  const have = state.slug === slug ? state.hints.length : 0;
  useEffect(() => {
    if (revealed <= have) return;
    const ctrl = new AbortController();
    fetch(`/api/problems/${encodeURIComponent(slug)}/hints`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ count: revealed }),
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<{ hints: string[] }>) : Promise.reject()))
      .then((b) => setState({ slug, hints: b.hints, failed: false }))
      .catch(() => {
        if (!ctrl.signal.aborted) setState((s) => ({ ...s, slug, failed: true }));
      });
    return () => ctrl.abort();
  }, [slug, revealed, have]);
  return state.slug === slug ? state : { slug, hints: [], failed: false };
}
