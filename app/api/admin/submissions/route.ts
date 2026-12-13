import { deleteSubmission, listSubmissions, logAdmin } from "@/db/admin";
import { adminRoute, describePeople } from "@/lib/admin-server";
import { json, refuse } from "@/lib/http";

/** Submissions from everyone, newest first. Filters: `pass`, `slug`, `user`; `before` pages back by id. */
export const GET = adminRoute("admin submissions", async (request) => {
  const sp = new URL(request.url).searchParams;
  const pass = sp.get("pass");
  const rows = await listSubmissions({
    userId: sp.get("user") || undefined,
    slug: sp.get("slug") || undefined,
    pass: pass === "yes" ? true : pass === "no" ? false : undefined,
    before: Number(sp.get("before")) || undefined,
    limit: Math.min(100, Math.max(1, Number(sp.get("limit")) || 30)),
  });
  const people = await describePeople([...new Set(rows.map((r) => r.userId))]);
  return json({
    submissions: rows.map((r) => ({ ...r, person: people.get(r.userId) ?? null })),
  });
});

/** Remove one saved submission (for example one that holds something it should not). */
export const DELETE = adminRoute(
  "admin delete submission",
  async (request, _context: unknown, adminId) => {
    const id = Number(new URL(request.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id < 1) throw refuse(400, "invalid_id");
    await deleteSubmission(id);
    await logAdmin(adminId, "deleteSubmission", String(id));
    return json({ ok: true });
  },
);
