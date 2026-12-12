"use client";
import { useEffect, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AdminNavProvider, TABS, type Tab } from "./admin-nav";
import { AuditTab } from "./audit-tab";
import { ContentTab } from "./content-tab";
import { OverviewTab } from "./overview-tab";
import { QuestionsTab } from "./questions-tab";
import { SiteTab } from "./site-tab";
import { SubmissionsTab } from "./submissions-tab";
import { SystemTab } from "./system-tab";
import { UsersTab } from "./users-tab";

const isTab = (v: string): v is Tab => TABS.some((t) => t.id === v);

const onHash = (notify: () => void) => {
  addEventListener("hashchange", notify);
  return () => removeEventListener("hashchange", notify);
};

/**
 * The admin dashboard: everything needed to run the site in one place. A side menu on wide screens (a row
 * of chips on narrow ones), the number keys 1 to 8 to jump between sections, and the section's link in the
 * address (`#questions`) so a refresh keeps your place. Only admins ever get this page.
 */
export function AdminDashboard({ selfId, name }: { selfId: string; name: string }) {
  // The section is the address's #hash, so a refresh or a shared link keeps your place.
  const hash = useSyncExternalStore(
    onHash,
    () => location.hash.slice(1),
    () => "",
  );
  const tab: Tab = isTab(hash) ? hash : "overview";
  const still = useReducedMotion();

  const go = (t: Tab) => {
    location.hash = t;
    window.scrollTo({ top: 0 });
  };

  // Open on the section named in the address, and follow the number keys (not while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) ||
        el.isContentEditable
      )
        return;
      const t = TABS[Number(e.key) - 1];
      if (t) go(t.id);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const current = TABS.find((t) => t.id === tab)!;

  return (
    <AdminNavProvider value={go}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-8 lg:flex-row lg:gap-8">
        <aside className="lg:sticky lg:top-20 lg:h-fit lg:w-56 lg:shrink-0">
          <div className="mb-4 hidden lg:block">
            <h1 className="text-2xl font-medium">Dashboard</h1>
            <p className="text-ink-muted mt-1 text-sm">
              Welcome back, <span className="highlight">{name}</span>
            </p>
          </div>
          <nav
            aria-label="Dashboard sections"
            className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {TABS.map((t, i) => {
              const on = t.id === tab;
              return (
                <button
                  key={t.id}
                  type="button"
                  id={`admin-tab-${t.id}`}
                  aria-current={on ? "page" : undefined}
                  title={t.hint}
                  onClick={() => go(t.id)}
                  className={`group focus-visible:ring-ring/50 relative flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm whitespace-nowrap transition-colors duration-200 outline-none focus-visible:ring-[3px] ${on ? "text-foreground" : "text-ink-muted hover:text-foreground hover:bg-white/5"}`}
                >
                  {on ? (
                    <motion.span
                      layoutId="admin-active"
                      transition={
                        still ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 40 }
                      }
                      className="card-chai absolute inset-0 -z-10 !bg-white/[0.07]"
                      aria-hidden="true"
                    />
                  ) : null}
                  <t.Icon size={16} />
                  {t.label}
                  <kbd className="text-ink-muted ml-auto hidden font-mono text-[10px] opacity-0 transition-opacity group-hover:opacity-100 lg:inline">
                    {i + 1}
                  </kbd>
                </button>
              );
            })}
          </nav>
          <p className="text-ink-muted mt-4 hidden text-xs lg:block">
            Press 1 to 8 to jump between sections.
          </p>
        </aside>

        <section className="min-w-0 flex-1" aria-labelledby="admin-heading">
          <header className="mb-5">
            <h1 className="text-2xl font-medium lg:hidden">Dashboard</h1>
            <h2 id="admin-heading" className="text-xl font-medium sm:text-2xl lg:text-[28px]">
              {current.label}
            </h2>
            <p className="text-ink-muted mt-1 text-sm">{current.hint}</p>
          </header>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              role="region"
              aria-label={current.label}
              initial={still ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={still ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              {tab === "overview" ? <OverviewTab /> : null}
              {tab === "users" ? <UsersTab selfId={selfId} /> : null}
              {tab === "submissions" ? <SubmissionsTab /> : null}
              {tab === "questions" ? <QuestionsTab /> : null}
              {tab === "content" ? <ContentTab /> : null}
              {tab === "site" ? <SiteTab /> : null}
              {tab === "system" ? <SystemTab /> : null}
              {tab === "audit" ? <AuditTab /> : null}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
    </AdminNavProvider>
  );
}
