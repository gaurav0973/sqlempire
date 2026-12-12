import { listUsers } from "@/db/admin";
import { describePeople, requireAdmin, searchPeople } from "@/lib/admin-server";
import { failed, json } from "@/lib/http";

const PAGE = 20;

/** People who have saved something, newest activity first. `q` searches Clerk by name, email or id. */
export async function GET(request: Request) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const sp = new URL(request.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 100);
  const page = Math.max(0, Number(sp.get("page")) || 0);
  try {
    const ids = q ? await searchPeople(q) : undefined;
    const { rows, total } = await listUsers({ limit: PAGE, offset: page * PAGE, ids });
    const people = await describePeople(rows.map((r) => r.id));
    return json({
      total,
      page,
      pageSize: PAGE,
      users: rows.map((r) => ({
        ...r,
        seenToday: Date.now() - Date.parse(r.lastSeenAt) < 24 * 60 * 60 * 1000,
        person: people.get(r.id) ?? null,
      })),
    });
  } catch (e) {
    return failed(e, "admin users");
  }
}
