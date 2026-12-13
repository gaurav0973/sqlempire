import { getSummaries } from "@/content/loader";
import { overview } from "@/db/admin";
import { adminRoute, countAccounts } from "@/lib/admin-server";
import { json } from "@/lib/http";

/** Numbers for the dashboard's first screen. */
export const GET = adminRoute("admin overview", async () => {
  const [o, accounts] = await Promise.all([overview(), countAccounts().catch(() => null)]);
  const title = new Map(getSummaries().map((p) => [p.slug, `${p.id}. ${p.title}`]));
  const named = <T extends { slug: string }>(rows: T[]) =>
    rows.map((r) => ({ ...r, title: title.get(r.slug) ?? r.slug }));
  return json({ ...o, mostTried: named(o.mostTried), hardest: named(o.hardest), accounts });
});
