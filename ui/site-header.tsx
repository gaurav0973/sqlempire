import Link from "next/link";
import { PlayerStatus } from "./player-status";
import { ThemeToggle } from "./theme-toggle";
import { MapIcon } from "./icons";
import { Logo } from "./logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur supports-[backdrop-filter]:bg-bg/75">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-3 sm:px-5">
        <Link href="/" className="flex items-center gap-2 rounded-md" aria-label="SQL Empire home">
          <Logo className="h-7 w-7" />
          <span className="font-display text-lg font-bold tracking-wide text-primary max-[380px]:hidden">SQL Empire</span>
        </Link>
        <nav aria-label="Main" className="ml-1 hidden sm:block">
          <Link href="/learn" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-ink-muted hover:bg-surface-2 hover:text-ink">
            <MapIcon size={16} /> Campaign map
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link href="/learn" aria-label="Campaign map" className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-surface-2 sm:hidden">
            <MapIcon />
          </Link>
          <PlayerStatus />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
