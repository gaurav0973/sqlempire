"use client";
import Link from "next/link";
import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "gold" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover shadow-sm",
  secondary: "bg-surface text-ink border border-line-strong hover:bg-surface-2",
  ghost: "text-ink hover:bg-surface-2",
  gold: "bg-gold text-[#24140f] hover:brightness-105 shadow-sm",
  danger: "bg-danger text-on-primary hover:brightness-110",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-base gap-2",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", extra = "") {
  return `inline-flex items-center justify-center rounded-lg font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none select-none ${variants[variant]} ${sizes[size]} ${extra}`;
}

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }>(
  function Button({ variant = "secondary", size = "md", className = "", type = "button", ...rest }, ref) {
    return <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...rest} />;
  },
);

export const ButtonLink = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; variant?: Variant; size?: Size }>(
  function ButtonLink({ href, variant = "secondary", size = "md", className = "", ...rest }, ref) {
    return <Link ref={ref} href={href} className={buttonClass(variant, size, className)} {...rest} />;
  },
);

export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }>(
  function IconButton({ label, active, className = "", type = "button", children, ...rest }, ref) {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={label}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors disabled:opacity-40 disabled:pointer-events-none ${active ? "bg-primary text-on-primary" : "text-ink hover:bg-surface-2"} ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

export function Badge({ children, tone = "neutral", className = "" }: { children: ReactNode; tone?: "neutral" | "gold" | "primary" | "success" | "danger" | "info"; className?: string }) {
  const tones = {
    neutral: "bg-surface-2 text-ink-muted border-line",
    gold: "bg-gold-soft text-gold-ink border-gold/40",
    primary: "bg-primary/10 text-primary border-primary/30",
    success: "bg-success-soft text-success border-success/30",
    danger: "bg-danger-soft text-danger border-danger/30",
    info: "bg-info-soft text-info border-info/30",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}>{children}</span>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line-strong bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">{children}</kbd>;
}

export interface TabDef<T extends string> {
  id: T;
  label: ReactNode;
  badge?: ReactNode;
}

/** Accessible tabs (roving tabindex, arrow keys). Panels are rendered by the caller with matching ids. */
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
    <div role="tablist" aria-label={label} className={`flex items-center gap-1 ${className}`}>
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
            className={`relative inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors ${selected ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-ink-muted hover:text-ink"}`}
          >
            {t.label}
            {t.badge}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ idPrefix, id, active, children, className = "" }: { idPrefix: string; id: string; active: boolean; children: ReactNode; className?: string }) {
  return (
    <div role="tabpanel" id={`${idPrefix}-panel-${id}`} aria-labelledby={`${idPrefix}-tab-${id}`} hidden={!active} tabIndex={0} className={className}>
      {active ? children : null}
    </div>
  );
}
