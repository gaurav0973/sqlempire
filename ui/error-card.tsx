import type { FriendlyError } from "@/engine/types";
import { Alert } from "./icons";

export function ErrorCard({ error }: { error: FriendlyError }) {
  return (
    <div
      role="alert"
      className="border-danger/40 rounded-xl border p-4 text-sm"
      data-testid="error-card"
    >
      <p className="text-danger flex items-center gap-2 font-semibold">
        <Alert size={16} /> {error.title}
      </p>
      <p className="text-ink mt-1.5">{error.explanation}</p>
      {error.suggestion ? (
        <p className="text-ink mt-2">
          <span className="font-semibold">Try this: </span>
          {error.suggestion}
        </p>
      ) : null}
      {error.raw ? (
        <details className="text-ink-muted mt-2 text-xs">
          <summary className="cursor-pointer">Technical details</summary>
          <code className="mt-1 block font-mono">{error.raw}</code>
        </details>
      ) : null}
    </div>
  );
}
