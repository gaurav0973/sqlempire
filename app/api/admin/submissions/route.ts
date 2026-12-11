import { deleteSubmission, listSubmissions, logAdmin } from "@/db/admin";
import { describePeople, requireAdmin } from "@/lib/admin-server";
import { failed, json } from "@/lib/http";

/** Submissions from everyone, newest first. Filters: `pass`, `slug`, `user`; `before` pages back by id. */
export async function GET(request: Request) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const sp = new URL(request.url).searchParams;
  const pass = sp.get("pass");
  try {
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
  } catch (e) {
    return failed(e, "admin submissions");
  }
}

/** Remove one saved submission (for example one that holds something it should not). */
export async function DELETE(request: Request) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id < 1) return json({ error: "invalid_id" }, 400);
  try {
    await deleteSubmission(id);
    await logAdmin(admin.adminId, "deleteSubmission", String(id));
    return json({ ok: true });
  } catch (e) {
    return failed(e, "admin delete submission");
  }
}
