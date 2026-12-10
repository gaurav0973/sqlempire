import type { Metadata } from "next";
import { ButtonLink } from "@/ui/primitives";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <p className="font-montserrat text-ink-muted text-6xl font-semibold tracking-tight">404</p>
      <h1 className="text-2xl font-medium sm:text-3xl">Page not found</h1>
      <p className="text-ink-muted">
        There&apos;s nothing at this address. Start from the lessons, or pick a problem.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <ButtonLink href="/learn" variant="solid">
          Go to Learn
        </ButtonLink>
        <ButtonLink href="/problems" variant="outline">
          See all problems
        </ButtonLink>
      </div>
    </div>
  );
}
