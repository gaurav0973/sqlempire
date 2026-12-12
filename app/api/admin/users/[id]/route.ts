import { z } from "zod";
import {
  deleteUserData,
  grantBadge,
  logAdmin,
  resetUser,
  revokeBadge,
  userDetail,
} from "@/db/admin";
import { ALL_BADGES } from "@/lib/admin-badges";
import { describePeople, requireAdmin, setAdminRole } from "@/lib/admin-server";
import { failed, json, readJson } from "@/lib/http";

/** A Clerk user id: `user_` and letters or digits. Anything else is refused before Clerk is asked. */
const USER_ID = /^user_[A-Za-z0-9]{10,60}$/;

const Action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reset") }),
  z.object({ action: z.literal("delete") }),
  z.object({ action: z.literal("makeAdmin") }),
  z.object({ action: z.literal("removeAdmin") }),
  z.object({ action: z.literal("grantBadge"), badgeId: z.string() }),
  z.object({ action: z.literal("revokeBadge"), badgeId: z.string() }),
]);

/** One person: their Clerk profile, progress, activity, badges and latest submissions. */
export async function GET(_: Request, { params }: RouteContext<"/api/admin/users/[id]">) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const { id } = await params;
  if (!USER_ID.test(id)) return json({ error: "not_found" }, 404);
  try {
    const [detail, people] = await Promise.all([userDetail(id), describePeople([id])]);
    const person = people.get(id) ?? null;
    if (!detail && !person) return json({ error: "not_found" }, 404);
    return json({ detail, person });
  } catch (e) {
    return failed(e, "admin user");
  }
}

/** Do something to one person. Every action is written to the audit log. */
export async function POST(request: Request, { params }: RouteContext<"/api/admin/users/[id]">) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const { id } = await params;
  if (!USER_ID.test(id)) return json({ error: "not_found" }, 404);
  const read = await readJson(request, 2_000);
  if ("response" in read) return read.response;
  const parsed = Action.safeParse(read.body);
  if (!parsed.success) return json({ error: "invalid_body" }, 400);
  const a = parsed.data;
  if (
    (a.action === "grantBadge" || a.action === "revokeBadge") &&
    !ALL_BADGES.some((b) => b.id === a.badgeId)
  )
    return json({ error: "unknown_badge" }, 400);
  // An admin cannot take their own access away or erase themselves, so the site is never left without one.
  if (id === admin.adminId && (a.action === "removeAdmin" || a.action === "delete"))
    return json({ error: "cannot_do_to_yourself" }, 400);
  try {
    if (a.action === "grantBadge" && !(await describePeople([id])).has(id))
      return json({ error: "not_found" }, 404);
    if (a.action === "reset") await resetUser(id);
    else if (a.action === "delete") await deleteUserData(id);
    else if (a.action === "grantBadge") await grantBadge(id, a.badgeId);
    else if (a.action === "revokeBadge") await revokeBadge(id, a.badgeId);
    else await setAdminRole(id, a.action === "makeAdmin");
    await logAdmin(admin.adminId, a.action, id, "badgeId" in a ? a.badgeId : undefined);
    return json({ ok: true });
  } catch (e) {
    return failed(e, "admin user action");
  }
}
