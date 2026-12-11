"use client";
import { useState, type ReactNode } from "react";
import { Button } from "../primitives";

/** Small building blocks shared by the dashboard tabs. */

export const fmtDate = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "never";

export const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short" });

export const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "none yet");

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="card-chai flex flex-col gap-1 p-4">
      <p className="text-ink-muted text-xs">{label}</p>
      <p className="font-montserrat text-2xl font-medium tabular-nums">{value}</p>
      {note ? <p className="text-ink-muted text-xs">{note}</p> : null}
    </div>
  );
}

export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card-chai flex flex-col gap-3 p-4 ${className}`}>
      {title || action ? (
        <header className="flex items-center justify-between gap-3">
          {title ? <h2 className="text-sm font-medium">{title}</h2> : <span />}
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Notice({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "muted" | "error";
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`text-sm ${tone === "error" ? "text-red-400" : "text-ink-muted"}`}
    >
      {children}
    </p>
  );
}

/** A person: photo, name and email when Clerk knows them, else the id. */
export function PersonCell({
  id,
  person,
}: {
  id: string;
  person: { name: string; email: string | null; imageUrl: string; admin?: boolean } | null;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {person ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small Clerk avatar; no need for the image optimiser
        <img src={person.imageUrl} alt="" width={24} height={24} className="size-6 rounded-full" />
      ) : (
        <span className="bg-surface-2 size-6 shrink-0 rounded-full" aria-hidden="true" />
      )}
      <span className="min-w-0">
        <span className="block truncate text-sm">{person?.name ?? "Unknown account"}</span>
        <span className="text-ink-muted block truncate text-xs">{person?.email ?? id}</span>
      </span>
    </span>
  );
}

/** A button that asks once more, in words, before it does something that cannot be undone. */
export function ConfirmButton({
  label,
  question,
  yes,
  onConfirm,
  disabled,
}: {
  label: string;
  question: string;
  yes: string;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <Button
        size="sm"
        variant="outline"
        className="self-start"
        disabled={disabled}
        onClick={() => setAsking(true)}
      >
        {label}
      </Button>
    );
  return (
    <span role="group" aria-label={label} className="flex flex-wrap items-center gap-2 text-sm">
      <span>{question}</span>
      <Button
        size="sm"
        variant="outline"
        className="border-red-400/40 text-red-400"
        onClick={async () => {
          setAsking(false);
          await onConfirm();
        }}
      >
        {yes}
      </Button>
      <Button size="sm" variant="soft" autoFocus onClick={() => setAsking(false)}>
        Cancel
      </Button>
    </span>
  );
}

export const TH = "text-ink-muted px-3 py-2 text-left text-xs font-normal whitespace-nowrap";
export const TD = "px-3 py-2.5 align-middle text-sm";
