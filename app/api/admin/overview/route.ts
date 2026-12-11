import { getSummaries } from "@/content/loader";
import { overview } from "@/db/admin";
import { countAccounts, requireAdmin } from "@/lib/admin-server";
import { failed, json } from "@/lib/http";

/** Numbers for the dashboard's first screen. */
export async function GET() {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  try {
    const [o, accounts] = await Promise.all([overview(), countAccounts().catch(() => null)]);
    const title = new Map(getSummaries().map((p) => [p.slug, `${p.id}. ${p.title}`]));
    const named = <T extends { slug: string }>(rows: T[]) =>
      rows.map((r) => ({ ...r, title: title.get(r.slug) ?? r.slug }));
    return json({ ...o, mostTried: named(o.mostTried), hardest: named(o.hardest), accounts });
  } catch (e) {
    return failed(e, "admin overview");
  }
}
