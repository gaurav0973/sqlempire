"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeSwitcher } from "./chai/theme-switcher";
import { ProgressStatus } from "./progress-status";

const LINKS = [
  { href: "/learn", label: "Learn" },
  { href: "/problems", label: "Practice" },
  { href: "/interview", label: "Interview" },
  { href: "/theory", label: "Theory" },
];

/** Sticky and transparent; it blurs only once the page has scrolled. */
export function SiteHeader({ total }: { total: number }) {
  const [scrolled, setScrolled] = useState(false);
  const path = usePathname();
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 0);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  return (
    <header
      className={`sticky top-0 z-50 transition-[backdrop-filter,background] duration-300 ${scrolled ? "bg-background/60 backdrop-blur-md" : "bg-transparent"}`}
    >
      <nav
        aria-label="Main"
        className="mx-auto flex h-14 max-w-[1680px] items-center gap-5 px-4 sm:px-6"
      >
        <Link
          href="/"
          className="font-onest text-xl font-medium tracking-tight"
          aria-label="SQL Empire home"
        >
          SQL Empire
        </Link>
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={path === l.href ? "page" : undefined}
            className={`hover:text-brand text-sm transition-colors duration-200 ${path?.startsWith(l.href) ? "text-foreground" : "text-ink-muted"}`}
          >
            {l.label}
          </Link>
        ))}
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ProgressStatus total={total} />
          <ThemeSwitcher />
        </div>
      </nav>
    </header>
  );
}
