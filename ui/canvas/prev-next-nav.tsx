import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "../icons";

interface Item {
  slug: string;
  title: string;
}

/** Neighbours of the current item in a sequence, for prev and next links. */
export interface Neighbours<T extends Item = Item> {
  prev?: T;
  next?: T;
}

const linkClass =
  "text-ink-muted hover:text-foreground inline-flex min-w-0 items-center gap-1 transition-colors";

/**
 * The strip under a left panel with links to the previous and next item. `basePath` is the route the
 * slugs live under; `noun` names the items for screen readers; `start` replaces a missing previous link.
 */
export function PrevNextNav({
  nav,
  basePath,
  noun,
  start,
}: {
  nav: Neighbours;
  basePath: string;
  noun: string;
  start?: ReactNode;
}) {
  return (
    <nav
      aria-label={`${noun[0]!.toUpperCase()}${noun.slice(1)} navigation`}
      className="border-border flex items-center justify-between gap-2 border-t px-3 py-2 text-xs"
    >
      {nav.prev ? (
        <Link href={`${basePath}/${nav.prev.slug}`} className={linkClass}>
          <ChevronLeft size={14} className="shrink-0" />
          <span className="sr-only">Previous {noun}: </span>
          <span className="truncate">{nav.prev.title}</span>
        </Link>
      ) : (
        (start ?? <span />)
      )}
      {nav.next ? (
        <Link href={`${basePath}/${nav.next.slug}`} className={`${linkClass} text-right`}>
          <span className="sr-only">Next {noun}: </span>
          <span className="truncate">{nav.next.title}</span>
          <ChevronRight size={14} className="shrink-0" />
        </Link>
      ) : null}
    </nav>
  );
}
