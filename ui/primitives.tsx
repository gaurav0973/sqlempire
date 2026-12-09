"use client";
import Link from "next/link";
import {
  forwardRef,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button-class";
import { Chip } from "./chai/ui/chip";

type Variant = ButtonVariant;
type Size = ButtonSize;

export { buttonClass };

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }
>(function Button(
  { variant = "soft", size = "md", className = "", type = "button", ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...rest} />
  );
});

export const ButtonLink = forwardRef<
  HTMLAnchorElement,
  AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; variant?: Variant; size?: Size }
>(function ButtonLink({ href, variant = "soft", size = "md", className = "", ...rest }, ref) {
  return <Link ref={ref} href={href} className={buttonClass(variant, size, className)} {...rest} />;
});

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }
>(function IconButton({ label, active, className = "", type = "button", children, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        "inline-flex size-9 cursor-pointer items-center justify-center rounded-md transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40",
        active
          ? "bg-surface-3 text-foreground"
          : "text-ink-muted hover:bg-surface-2 hover:text-foreground",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

/** Outlined meta label. Tones are text and a thin stroke, never a fill. */
export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "success" | "danger" | "special";
  className?: string;
}) {
  return (
    <Chip tone={tone === "neutral" ? "default" : tone} className={className}>
      {children}
    </Chip>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="border-border bg-surface-2 text-ink-muted rounded border px-1.5 py-0.5 font-mono text-[11px]">
      {children}
    </kbd>
  );
}

export interface TabDef<T extends string> {
  id: T;
  label: ReactNode;
  badge?: ReactNode;
}

/** Accessible tabs (roving tabindex, arrow keys), ChaiUI "line" style. Panels are rendered by the caller with matching ids. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  idPrefix,
  label,
  className = "",
}: {
  tabs: TabDef<T>[];
  value: T;
  onChange: (v: T) => void;
  idPrefix: string;
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("flex items-center gap-1", className)}>
      {tabs.map((t, i) => {
        const selected = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            id={`${idPrefix}-tab-${t.id}`}
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => {
              let j = -1;
              if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
              if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
              if (e.key === "Home") j = 0;
              if (e.key === "End") j = tabs.length - 1;
              if (j >= 0) {
                e.preventDefault();
                onChange(tabs[j]!.id);
                document.getElementById(`${idPrefix}-tab-${tabs[j]!.id}`)?.focus();
              }
            }}
            className={cn(
              "relative inline-flex h-9 cursor-pointer items-center gap-1.5 px-2.5 text-sm font-medium transition-colors duration-200",
              "after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:transition-colors",
              selected
                ? "text-foreground after:bg-foreground"
                : "text-ink-muted hover:text-foreground after:bg-transparent",
            )}
          >
            {t.label}
            {t.badge}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({
  idPrefix,
  id,
  active,
  children,
  className = "",
}: {
  idPrefix: string;
  id: string;
  active: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="tabpanel"
      id={`${idPrefix}-panel-${id}`}
      aria-labelledby={`${idPrefix}-tab-${id}`}
      hidden={!active}
      tabIndex={0}
      className={className}
    >
      {active ? children : null}
    </div>
  );
}
