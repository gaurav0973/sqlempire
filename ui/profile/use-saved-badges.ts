"use client";
import { useMemo } from "react";
import type { Badge } from "@/lib/gamify";
import { useJson } from "../use-json";

/**
 * The badges the server has saved for this learner, by id, with when each was earned (GET /api/profile,
 * which also saves any newly earned ones). Empty until it answers, or if it cannot be reached; the page
 * then shows the badges worked out from this browser's progress alone.
 */
export function useSavedBadges(today: string | null, synced: boolean): ReadonlyMap<string, string> {
  // Wait until this browser's progress has been merged with the account's, so the server counts it.
  const { data } = useJson<{ badges: Badge[] }>(
    today && synced ? `/api/profile?today=${today}` : null,
  );
  return useMemo(
    () => new Map(data?.badges.filter((b) => b.earnedAt).map((b) => [b.id, b.earnedAt!])),
    [data],
  );
}
