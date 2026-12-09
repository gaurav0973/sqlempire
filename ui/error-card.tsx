import type { FriendlyError } from "@/engine/types";
import { Alert } from "./icons";

export function ErrorCard({ error }: { error: FriendlyError }) {
  return (
    <div role="alert" className="rounded-lg border border-danger/40 bg-danger-soft p-4 text-sm" data-testid="error-card">
      <p className="flex items-center gap-2 font-semibold text-danger">
        <Alert size={16} /> {error.title}
      </p>
      <p className="mt-1.5 text-ink">{error.explanation}</p>
      {error.suggestion ? (
        <p className="mt-2 text-ink">
          <span className="font-semibold">Try this: </span>
          {error.suggestion}
        </p>
      ) : null}
      {error.raw ? (
        <details className="mt-2 text-xs text-ink-muted">
          <summary className="cursor-pointer">Technical details</summary>
          <code className="mt-1 block font-mono">{error.raw}</code>
        </details>
      ) : null}
    </div>
  );
}
