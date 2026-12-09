import { ButtonLink } from "@/ui/primitives";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <p className="font-montserrat text-ink-muted text-6xl font-semibold tracking-tight">404</p>
      <h1 className="text-2xl font-medium sm:text-3xl">Page not found</h1>
      <p className="text-ink-muted">
        There&apos;s nothing at this address. The 50 problems are all on one list.
      </p>
      <ButtonLink href="/problems" variant="solid">
        See all problems
      </ButtonLink>
    </div>
  );
}
