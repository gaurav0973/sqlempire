"use client";
import { useEffect, useState } from "react";
import type { Badge } from "@/lib/gamify";

/**
 * The badges the server has saved for this learner, by id, with when each was earned (GET /api/profile,
 * which also saves any newly earned ones). Empty until it answers, or if it cannot be reached; the page
 * then shows the badges worked out from this browser's progress alone.
 */
export function useSavedBadges(today: string | null, synced: boolean): ReadonlyMap<string, string> {
  const [saved, setSaved] = useState<ReadonlyMap<string, string>>(() => new Map());
  useEffect(() => {
    // Wait until this browser's progress has been merged with the account's, so the server counts it.
    if (!today || !synced) return;
    const ctrl = new AbortController();
    fetch(`/api/profile?today=${today}`, { signal: ctrl.signal, credentials: "same-origin" })
      .then((r) => (r.ok ? (r.json() as Promise<{ badges: Badge[] }>) : null))
      .then((body) => {
        if (body)
          setSaved(new Map(body.badges.filter((b) => b.earnedAt).map((b) => [b.id, b.earnedAt!])));
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [today, synced]);
  return saved;
}
