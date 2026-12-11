"use client";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/ui/primitives";

/** Route-level error boundary: the header and navigation stay usable. */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <h1 className="text-2xl font-medium sm:text-3xl">Something went wrong</h1>
      <p className="text-ink-muted">
        This page hit an unexpected error. Your progress is saved to your account and in this
        browser, so it is safe.
      </p>
      <div className="flex gap-2">
        <Button variant="solid" onClick={reset}>
          Try again
        </Button>
        <ButtonLink href="/problems" variant="outline">
          All problems
        </ButtonLink>
      </div>
    </div>
  );
}
