"use client";
import { useEffect, useState } from "react";

const KEY = "sqlempire:announcement-closed";

/** The message an admin set on the dashboard, if any. Closing it hides that exact message on this device. */
export function AnnouncementBanner() {
  const [text, setText] = useState<string | null>(null);
  const [closed, setClosed] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/announcement", { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ text: string | null }>) : null))
      .then((b) => {
        if (!b) return;
        setClosed(localStorage.getItem(KEY));
        setText(b.text);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  if (!text || text === closed) return null;
  return (
    <div
      role="status"
      className="border-border bg-surface-1 flex items-center justify-center gap-3 border-b px-4 py-2 text-center text-sm"
    >
      <span>{text}</span>
      <button
        type="button"
        aria-label="Close this message"
        onClick={() => {
          localStorage.setItem(KEY, text);
          setClosed(text);
        }}
        className="text-ink-muted hover:text-foreground cursor-pointer text-lg leading-none"
      >
        ×
      </button>
    </div>
  );
}
