import { listAudit } from "@/db/admin";
import { describePeople, requireAdmin } from "@/lib/admin-server";
import { failed, json } from "@/lib/http";

/** The latest things admins did. */
export async function GET() {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  try {
    const entries = await listAudit(100);
    const people = await describePeople([...new Set(entries.map((e) => e.adminId))]);
    return json({
      entries: entries.map((e) => ({ ...e, admin: people.get(e.adminId) ?? null })),
    });
  } catch (e) {
    return failed(e, "admin audit");
  }
}
