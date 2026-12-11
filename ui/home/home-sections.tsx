import { FAQ, FEATURES, STEPS } from "@/content/home";
import { FeatureBento, SectionHead } from "../chai/blocks/landing";
import { ChevronDown } from "../icons";

/** Homepage sections below the demo. Each renders one part of the page; the copy is in content/home.ts. */

export function HowItWorks() {
  return (
    <section aria-labelledby="how">
      <SectionHead id="how" title="How it works">
        Every problem is three panels: the task, the canvas and the editor.{" "}
        <span className="highlight">The canvas is the point</span>.
      </SectionHead>
      <ol className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="card-chai flex flex-col gap-3 p-6">
            <span className="font-montserrat text-ink-muted text-sm font-medium tabular-nums">
              0{i + 1}
            </span>
            <h3 className="font-montserrat text-lg font-semibold">{s.title}</h3>
            <p className="text-sm leading-relaxed text-gray-600 dark:text-gray-400">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function WhatsInside() {
  return (
    <section aria-labelledby="inside">
      <SectionHead id="inside" title="What's inside">
        Built around <span className="highlight">seeing the query</span>, with nothing in the way:
        no paywall, no clutter.
      </SectionHead>
      <FeatureBento features={FEATURES} />
    </section>
  );
}

export function Faq() {
  return (
    <section aria-labelledby="faq">
      <SectionHead id="faq" title="Questions" />
      <div className="card-chai divide-border mt-8 divide-y overflow-hidden">
        {FAQ.map((f) => (
          <details key={f.q} className="group">
            <summary className="hover:bg-surface-2/60 flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-medium transition-colors sm:text-base [&::-webkit-details-marker]:hidden">
              {f.q}
              <ChevronDown
                size={16}
                className="text-ink-muted shrink-0 transition-transform duration-200 group-open:rotate-180"
              />
            </summary>
            <p className="px-5 pb-4 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
              {f.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
