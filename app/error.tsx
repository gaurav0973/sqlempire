"use client";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/ui/primitives";

/** Route-level error boundary: the header and navigation stay usable. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="font-display text-2xl font-bold text-primary">A messenger fell off his horse</h1>
      <p className="text-ink-muted">Something went wrong while showing this page. Your progress is saved in your browser and is safe.</p>
      <div className="flex gap-2">
        <Button variant="primary" onClick={reset}>
          Try again
        </Button>
        <ButtonLink href="/learn">Back to the map</ButtonLink>
      </div>
    </div>
  );
}
