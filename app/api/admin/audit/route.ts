import { listAudit } from "@/db/admin";
import { adminRoute, describePeople } from "@/lib/admin-server";
import { json } from "@/lib/http";

/** The latest things admins did. */
export const GET = adminRoute("admin audit", async () => {
  const entries = await listAudit(100);
  const people = await describePeople([...new Set(entries.map((e) => e.adminId))]);
  return json({
    entries: entries.map((e) => ({ ...e, admin: people.get(e.adminId) ?? null })),
  });
});
