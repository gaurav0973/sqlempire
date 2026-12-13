import { revalidateTag } from "next/cache";
import { z } from "zod";
import { logAdmin } from "@/db/admin";
import { ANNOUNCEMENT_TAG, getAnnouncement, setAnnouncement } from "@/db/announcement";
import { adminRoute } from "@/lib/admin-server";
import { json, readBody, refuse } from "@/lib/http";

const Body = z.object({ text: z.string().trim().max(280), enabled: z.boolean() });

export const GET = adminRoute("admin settings", async () => {
  return json({ announcement: await getAnnouncement() });
});

/** Set the message shown at the top of every page. Switched on with an empty message is refused. */
export const PUT = adminRoute(
  "admin settings save",
  async (request, _context: unknown, adminId) => {
    const parsed = await readBody(request, 2_000, Body);
    if (parsed.enabled && !parsed.text) throw refuse(400, "invalid_body");
    await setAnnouncement(parsed, adminId);
    revalidateTag(ANNOUNCEMENT_TAG, { expire: 0 });
    await logAdmin(
      adminId,
      parsed.enabled ? "announcementOn" : "announcementOff",
      undefined,
      parsed.text,
    );
    return json({ announcement: parsed });
  },
);
