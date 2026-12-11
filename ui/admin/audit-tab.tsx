"use client";
import { Card, Notice, PersonCell, TD, TH, fmtDate } from "./admin-ui";
import type { PersonInfo } from "./users-tab";
import { useAdminData } from "./use-admin-data";

interface Entry {
  id: number;
  adminId: string;
  action: string;
  target: string | null;
  detail: string | null;
  createdAt: string;
  admin: PersonInfo | null;
}

const WORDS: Record<string, string> = {
  reset: "Reset progress",
  delete: "Deleted data",
  makeAdmin: "Made admin",
  removeAdmin: "Removed admin",
  grantBadge: "Gave a badge",
  revokeBadge: "Took a badge away",
  deleteSubmission: "Deleted a submission",
  addQuestion: "Added a question",
  editQuestion: "Edited a question",
  moveQuestion: "Moved a question",
  deleteQuestion: "Deleted a question",
  announcementOn: "Switched the banner on",
  announcementOff: "Switched the banner off",
};

/** What the admins have done, newest first. */
export function AuditTab() {
  const { data, error, loading } = useAdminData<{ entries: Entry[] }>("/api/admin/audit");
  if (error) return <Notice tone="error">Could not load the log ({error}).</Notice>;
  if (loading || !data) return <Notice>Loading…</Notice>;
  return (
    <Card title="Admin log (latest 100)">
      {data.entries.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="border-border border-b">
                <th className={TH}>When</th>
                <th className={TH}>Admin</th>
                <th className={TH}>Did</th>
                <th className={TH}>To</th>
                <th className={TH}>Detail</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((e) => (
                <tr key={e.id} className="border-border border-b last:border-0">
                  <td className={`${TD} text-ink-muted whitespace-nowrap`}>
                    {fmtDate(e.createdAt)}
                  </td>
                  <td className={TD}>
                    <PersonCell id={e.adminId} person={e.admin} />
                  </td>
                  <td className={TD}>{WORDS[e.action] ?? e.action}</td>
                  <td className={`${TD} text-ink-muted max-w-40 truncate font-mono text-xs`}>
                    {e.target ?? ""}
                  </td>
                  <td className={`${TD} text-ink-muted max-w-56 truncate`}>{e.detail ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Notice>Nothing yet. Every change made here is recorded.</Notice>
      )}
    </Card>
  );
}
