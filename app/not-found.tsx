import { ButtonLink } from "@/ui/primitives";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <p className="font-display text-6xl font-bold text-gold">404</p>
      <h1 className="font-display text-2xl font-bold">No such territory</h1>
      <p className="text-ink-muted">This page isn&apos;t on any map of the Empire.</p>
      <ButtonLink href="/learn" variant="primary">
        Open the campaign map
      </ButtonLink>
    </div>
  );
}
