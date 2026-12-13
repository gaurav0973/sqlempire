import { useId, type ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { ArrowUpRight, ChevronRight } from "../../icons";

/** Landing sections from the ChaiUI registry (@chaiui/section-head, stat-strip, feature-bento, cta-panel). */

export function SectionHead({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <h2 id={id} className="text-2xl font-medium sm:text-[30px]">
        {title}
      </h2>
      {children ? (
        <p className="max-w-3xl text-gray-600 sm:text-lg dark:text-gray-300">{children}</p>
      ) : null}
    </div>
  );
}

/** Big numbers in a row, each with a short label. */
export function StatStrip({
  stats,
  className,
}: {
  stats: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <dl
      className={cn("sm:divide-card-edge grid grid-cols-2 gap-y-8 sm:flex sm:divide-x", className)}
    >
      {stats.map((s) => (
        <div
          key={s.label}
          className="flex flex-col-reverse gap-1 sm:flex-1 sm:px-6 sm:first:pl-0 sm:last:pr-0"
        >
          <dt className="text-sm text-gray-500 dark:text-gray-400">{s.label}</dt>
          <dd className="font-montserrat text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
            {s.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export type Feature = {
  title: string;
  description: string;
  link?: { label: string; href: string };
  tone?: "blue" | "purple" | "amber" | "grey";
};

const tones = {
  blue: "bg-[#006FEE33] text-[#005bc4] dark:text-[#66aaf9]",
  purple: "bg-[#7828c833] text-[#6020a0] dark:bg-[#9353d333] dark:text-[#ae7ede]",
  amber: "bg-[#f5a52433] text-[#c4841d] dark:text-[#f9c97c]",
  grey: "bg-[#d4d4d866] text-[#52525b] dark:bg-[#71717a33] dark:text-[#d4d4d8]",
};

/** Three cells over four, square inside with rounded outer corners. Pass seven features. */
export function FeatureBento({
  features,
  className,
}: {
  features: readonly Feature[];
  className?: string;
}) {
  const top = features.slice(0, 3);
  const bottom = features.slice(3);
  return (
    <div className={cn("mt-8", className)}>
      <div className="grid md:grid-cols-3">
        {top.map((f, i) => (
          <Cell
            key={f.title}
            feature={f}
            className={cn(
              i === 0 && "rounded-tl-lg max-md:rounded-tr-lg",
              i === top.length - 1 && "md:rounded-tr-lg",
            )}
          />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
        {bottom.map((f, i) => (
          <Cell
            key={f.title}
            feature={f}
            className={cn(
              i === 0 && "md:rounded-bl-lg",
              i === bottom.length - 1 && "rounded-br-lg max-sm:rounded-bl-lg",
            )}
          />
        ))}
      </div>
    </div>
  );
}

function Cell({ feature, className }: { feature: Feature; className?: string }) {
  return (
    <div
      className={cn(
        "border-border hover:border-accent-foreground/30 dark:hover:bg-accent/20 flex flex-col gap-6 border bg-white/70 px-8 py-10 backdrop-blur-2xl transition-colors duration-300 hover:bg-white md:py-12 dark:bg-black/10",
        className,
      )}
    >
      <span
        className={cn(
          "font-montserrat w-fit rounded-sm px-2 py-0.5 text-lg font-medium",
          tones[feature.tone ?? "grey"],
        )}
      >
        {feature.title}
      </span>
      <p className="flex-1 text-lg font-medium">{feature.description}</p>
      {feature.link ? (
        <Link
          href={feature.link.href}
          className="text-muted-foreground hover:text-foreground flex w-fit items-center text-xs font-medium transition-all duration-300 hover:gap-0.5"
        >
          {feature.link.label}
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}

/** The closing call to action: a panel in the opposite colour of the page. One per page. */
export function CtaPanel({
  heading,
  tagline,
  action,
}: {
  heading: ReactNode;
  tagline?: ReactNode;
  action: { label: string; href: string };
}) {
  const id = useId();
  return (
    <section className="relative w-full" aria-labelledby={`${id}-h`}>
      <div className="relative overflow-hidden rounded-2xl bg-[#111] px-5 sm:rounded-3xl sm:px-6 dark:bg-white">
        <svg
          className="pointer-events-none absolute inset-0 size-full [mask-image:radial-gradient(#fff,transparent_75%)] opacity-10 dark:invert"
          aria-hidden="true"
        >
          <filter id={id}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.9"
              numOctaves="3"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter={`url(#${id})`} />
        </svg>
        <div className="relative py-10 sm:px-6 sm:py-20 lg:px-[4.5rem]">
          <h2
            id={`${id}-h`}
            className="mx-auto text-2xl font-medium tracking-[-0.015em] text-balance text-white sm:text-3xl md:text-center md:text-5xl dark:text-black"
          >
            {heading}
          </h2>
          {tagline ? (
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-neutral-200 sm:mt-4 sm:text-base md:text-center dark:text-neutral-500">
              {tagline}
            </p>
          ) : null}
          <div className="relative z-10 mx-auto mt-5 flex sm:mt-6 md:justify-center">
            <Link
              href={action.href}
              className="btn-asym inline-flex h-10 w-full items-center justify-center gap-2 bg-white px-6 text-sm font-medium text-black transition-colors duration-200 outline-none hover:bg-neutral-200 focus-visible:ring-[3px] focus-visible:ring-white/50 sm:w-auto dark:bg-neutral-900 dark:text-white dark:hover:bg-black"
            >
              {action.label}
              <ArrowUpRight size={16} className="-ml-1" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
