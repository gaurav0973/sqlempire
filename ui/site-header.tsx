"use client";
import { useEffect, useState } from "react";
import { Show, SignInButton, UserButton, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isAdminMetadata } from "@/lib/admin-role";
import { Logo } from "./logo";
import { ThemeSwitcher } from "./chai/theme-switcher";
import { ProgressStatus } from "./progress-status";

const LINKS = [
  { href: "/learn", label: "Learn" },
  { href: "/problems", label: "Practice" },
  { href: "/theory", label: "Theory" },
  { href: "/interview", label: "Catches" },
];

/** Sticky and transparent; it blurs only once the page has scrolled. */
export function SiteHeader({ total }: { total: number }) {
  const [scrolled, setScrolled] = useState(false);
  const path = usePathname();
  // Only admins see the link; the page and the API check again on the server.
  const { user } = useUser();
  const admin = isAdminMetadata(user?.publicMetadata);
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
        className="mx-auto flex h-14 max-w-[1680px] items-center gap-2.5 px-3 sm:gap-5 sm:px-6"
      >
        <Link
          href="/"
          className="font-onest flex shrink-0 items-center gap-2 text-base font-medium tracking-tight whitespace-nowrap sm:text-xl"
          aria-label="SQL Empire home"
        >
          <Logo className="size-6 shrink-0 sm:size-7" />
          SQL Empire
        </Link>
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={path === l.href ? "page" : undefined}
            className={`hover:text-brand text-[13px] transition-colors duration-200 sm:text-sm ${path?.startsWith(l.href) ? "text-foreground" : "text-ink-muted"}`}
          >
            {l.label}
          </Link>
        ))}
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ProgressStatus total={total} />
          <Show when="signed-out">
            <SignInButton>
              <button
                type="button"
                className="text-ink-muted hover:text-foreground cursor-pointer rounded-md px-2 py-1 text-[13px] transition-colors duration-200 sm:text-sm"
              >
                Sign in
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            {admin ? (
              <Link
                href="/dashboard"
                aria-current={path === "/dashboard" ? "page" : undefined}
                className={`hover:text-brand px-2 py-1 text-[13px] transition-colors duration-200 sm:text-sm ${path === "/dashboard" ? "text-foreground" : "text-ink-muted"}`}
              >
                Dashboard
              </Link>
            ) : null}
            <Link
              href="/profile"
              aria-current={path === "/profile" ? "page" : undefined}
              className={`hover:text-brand px-2 py-1 text-[13px] transition-colors duration-200 sm:text-sm ${path === "/profile" ? "text-foreground" : "text-ink-muted"}`}
            >
              Profile
            </Link>
            <UserButton />
          </Show>
          <ThemeSwitcher className="size-8 sm:size-9" />
        </div>
      </nav>
    </header>
  );
}
