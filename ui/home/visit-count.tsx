"use client";
import { useEffect, useState } from "react";

const KEY = "sqlempire:visit-counted";

/** "1,204 visits" for the footer. The first page of a browser session adds one; the rest only read the total. */
export function VisitCount() {
  const [visits, setVisits] = useState<number | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    let counted = false;
    try {
      counted = sessionStorage.getItem(KEY) === "1";
      sessionStorage.setItem(KEY, "1");
    } catch {
      // Storage is blocked: just read the total.
      counted = true;
    }
    fetch("/api/visit", { method: counted ? "GET" : "POST", signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ visits: number | null }>) : null))
      .then((b) => {
        if (b && typeof b.visits === "number" && b.visits > 0) setVisits(b.visits);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  if (visits === null) return null;
  return (
    <span className="tabular-nums" title="Visits to this site">
      {visits.toLocaleString("en-US")} {visits === 1 ? "visit" : "visits"}
    </span>
  );
}
