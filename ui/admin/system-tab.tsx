"use client";
import { Card, Notice, Stat, TD, TH, fmtDate } from "./admin-ui";
import { useAdminData } from "./use-admin-data";

interface Data {
  tables: { name: string; rows: number }[];
  databaseBytes: number;
  migrations: number;
  lastMigrationAt: string | null;
  serverTime: string;
  env: Record<string, boolean>;
  runtime: { node: string; environment: string; uptimeSeconds: number; memoryMb: number };
}

const ENV: Record<string, string> = {
  database: "Database connection",
  clerkPublishableKey: "Clerk publishable key",
  clerkSecretKey: "Clerk secret key",
  clerkWebhookSecret: "Clerk webhook secret",
};

const mb = (b: number) => `${(b / 1048576).toFixed(1)} MB`;
const uptime = (s: number) =>
  s >= 3600
    ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`
    : `${Math.floor(s / 60)} min`;

export function SystemTab() {
  const { data, error, loading } = useAdminData<Data>("/api/admin/system");
  if (error) return <Notice tone="error">Could not load system details ({error}).</Notice>;
  if (loading || !data) return <Notice>Loading…</Notice>;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Database size" value={mb(data.databaseBytes)} />
        <Stat
          label="Migrations applied"
          value={data.migrations}
          note={data.lastMigrationAt ? fmtDate(data.lastMigrationAt) : undefined}
        />
        <Stat
          label="Server uptime"
          value={uptime(data.runtime.uptimeSeconds)}
          note={`${data.runtime.memoryMb} MB memory`}
        />
        <Stat label="Runtime" value={data.runtime.node} note={data.runtime.environment} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Configured (yes or no, never the value)">
          <ul className="flex flex-col gap-2 text-sm">
            {Object.entries(ENV).map(([k, label]) => (
              <li key={k} className="flex items-center justify-between">
                <span>{label}</span>
                <span className={data.env[k] ? "text-success" : "text-red-400"}>
                  {data.env[k] ? "Set" : "Missing"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Database tables">
          <table className="w-full">
            <thead>
              <tr className="border-border border-b">
                <th className={TH}>Table</th>
                <th className={`${TH} text-right`}>Rows</th>
              </tr>
            </thead>
            <tbody>
              {data.tables.map((t) => (
                <tr key={t.name} className="border-border border-b last:border-0">
                  <td className={`${TD} font-mono text-xs`}>{t.name}</td>
                  <td className={`${TD} text-right tabular-nums`}>{t.rows}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
      <p className="text-ink-muted text-xs">Server time {fmtDate(data.serverTime)}.</p>
    </div>
  );
}
