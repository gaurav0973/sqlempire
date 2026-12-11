"use client";
import { useState } from "react";
import { TabPanel, Tabs } from "../primitives";
import { AuditTab } from "./audit-tab";
import { ContentTab } from "./content-tab";
import { OverviewTab } from "./overview-tab";
import { QuestionsTab } from "./questions-tab";
import { SiteTab } from "./site-tab";
import { SubmissionsTab } from "./submissions-tab";
import { SystemTab } from "./system-tab";
import { UsersTab } from "./users-tab";

type Tab =
  "overview" | "users" | "submissions" | "questions" | "content" | "site" | "system" | "audit";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "users", label: "People" },
  { id: "submissions", label: "Submissions" },
  { id: "questions", label: "Questions" },
  { id: "content", label: "Content" },
  { id: "site", label: "Site" },
  { id: "system", label: "System" },
  { id: "audit", label: "Log" },
];

/** The admin dashboard: everything needed to run the site, in one place. Only admins ever get this page. */
export function AdminDashboard({ selfId }: { selfId: string }) {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-4 sm:p-8">
      <header>
        <h1 className="text-2xl font-medium sm:text-3xl">Dashboard</h1>
        <p className="text-ink-muted mt-1 text-sm">
          Run SQL Empire: people, submissions, content health, the site message and the system.
        </p>
      </header>
      <div className="border-border overflow-x-auto overflow-y-hidden border-b pb-px">
        <Tabs
          idPrefix="admin"
          label="Dashboard sections"
          value={tab}
          onChange={setTab}
          tabs={TABS}
        />
      </div>
      {TABS.map((t) => (
        <TabPanel
          key={t.id}
          idPrefix="admin"
          id={t.id}
          active={tab === t.id}
          className="outline-none"
        >
          {t.id === "overview" ? <OverviewTab /> : null}
          {t.id === "users" ? <UsersTab selfId={selfId} /> : null}
          {t.id === "submissions" ? <SubmissionsTab /> : null}
          {t.id === "questions" ? <QuestionsTab /> : null}
          {t.id === "content" ? <ContentTab /> : null}
          {t.id === "site" ? <SiteTab /> : null}
          {t.id === "system" ? <SystemTab /> : null}
          {t.id === "audit" ? <AuditTab /> : null}
        </TabPanel>
      ))}
    </div>
  );
}
