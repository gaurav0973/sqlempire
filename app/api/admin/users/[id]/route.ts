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
import { adminRoute, describePeople, setAdminRole } from "@/lib/admin-server";
import { json, readBody, refuse } from "@/lib/http";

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
export const GET = adminRoute(
  "admin user",
  async (_, { params }: RouteContext<"/api/admin/users/[id]">) => {
    const { id } = await params;
    if (!USER_ID.test(id)) throw refuse(404, "not_found");
    const [detail, people] = await Promise.all([userDetail(id), describePeople([id])]);
    const person = people.get(id) ?? null;
    if (!detail && !person) throw refuse(404, "not_found");
    return json({ detail, person });
  },
);

/** Do something to one person. Every action is written to the audit log. */
export const POST = adminRoute(
  "admin user action",
  async (request, { params }: RouteContext<"/api/admin/users/[id]">, adminId) => {
    const { id } = await params;
    if (!USER_ID.test(id)) throw refuse(404, "not_found");
    const a = await readBody(request, 2_000, Action);
    if (
      (a.action === "grantBadge" || a.action === "revokeBadge") &&
      !ALL_BADGES.some((b) => b.id === a.badgeId)
    )
      throw refuse(400, "unknown_badge");
    // An admin cannot take their own access away or erase themselves, so the site is never left without one.
    if (id === adminId && (a.action === "removeAdmin" || a.action === "delete"))
      throw refuse(400, "cannot_do_to_yourself");
    if (a.action === "grantBadge" && !(await describePeople([id])).has(id))
      throw refuse(404, "not_found");
    if (a.action === "reset") await resetUser(id);
    else if (a.action === "delete") await deleteUserData(id);
    else if (a.action === "grantBadge") await grantBadge(id, a.badgeId);
    else if (a.action === "revokeBadge") await revokeBadge(id, a.badgeId);
    else await setAdminRole(id, a.action === "makeAdmin");
    await logAdmin(adminId, a.action, id, "badgeId" in a ? a.badgeId : undefined);
    return json({ ok: true });
  },
);
