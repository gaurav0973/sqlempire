"use client";
import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import { buttonClass } from "../button-class";
import { ArrowUpRight } from "../icons";

/** One row of the sidebar: a label and its number. */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-ink-muted">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </li>
  );
}

/**
 * The left column, like a LeetCode profile card: photo, name, the main button, a few numbers, and how far
 * the learner is in each section.
 */
export function ProfileSidebar({
  status,
  next,
  rows,
  sections,
}: {
  /** What to say under the name: loading, syncing or saved. */
  status: string;
  next: { href: string; label: string };
  rows: { label: string; value: string }[];
  sections: { id: string; name: string; done: number; total: number }[];
}) {
  const { user } = useUser();
  const { openUserProfile } = useClerk();
  const name = user?.fullName ?? user?.username ?? user?.primaryEmailAddress?.emailAddress ?? "You";
  return (
    <aside className="card-chai flex flex-col p-5 lg:sticky lg:top-20 lg:self-start">
      <div className="flex items-center gap-4 lg:flex-col lg:items-start">
        {user?.hasImage ? (
          // Clerk serves the photo from its own host; a plain img avoids allow-listing it for next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.imageUrl}
            alt=""
            width={96}
            height={96}
            className="border-card-edge size-20 shrink-0 rounded-xl border object-cover lg:size-24"
          />
        ) : (
          <span
            aria-hidden="true"
            className="font-montserrat border-card-edge flex size-20 shrink-0 items-center justify-center rounded-xl border text-3xl font-medium lg:size-24"
          >
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-xl font-medium sm:text-2xl">{name}</h1>
          <p className="text-ink-muted text-xs" aria-live="polite">
            {status}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2">
        <Link href={next.href} className={`${buttonClass("solid")} justify-center`}>
          <span className="truncate">{next.label}</span>{" "}
          <ArrowUpRight size={16} className="-ml-1 shrink-0" />
        </Link>
        <button
          type="button"
          onClick={() => openUserProfile()}
          className={`${buttonClass("outline")} justify-center`}
        >
          Manage account
        </button>
      </div>

      <ul className="border-border mt-5 flex flex-col gap-2 border-t pt-4">
        {rows.map((r) => (
          <Row key={r.label} {...r} />
        ))}
      </ul>

      <div className="border-border mt-5 border-t pt-4">
        <h2 className="text-sm font-medium">Sections</h2>
        <ul className="mt-3 flex flex-col gap-2.5">
          {sections.map((s) => (
            <li key={s.id} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="min-w-0 truncate">{s.name}</span>
                <span className="text-ink-muted tabular-nums">
                  {s.done}/{s.total}
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/10">
                <div
                  className="bg-highlight h-full rounded-full"
                  style={{ width: `${s.total ? (s.done / s.total) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
