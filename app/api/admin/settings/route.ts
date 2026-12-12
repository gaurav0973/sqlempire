import { revalidateTag } from "next/cache";
import { z } from "zod";
import { getAnnouncement, logAdmin, setAnnouncement } from "@/db/admin";
import { requireAdmin } from "@/lib/admin-server";
import { failed, json, readJson } from "@/lib/http";

const Body = z.object({ text: z.string().trim().max(280), enabled: z.boolean() });

export async function GET() {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  try {
    return json({ announcement: await getAnnouncement() });
  } catch (e) {
    return failed(e, "admin settings");
  }
}

/** Set the message shown at the top of every page. Switched on with an empty message is refused. */
export async function PUT(request: Request) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const read = await readJson(request, 2_000);
  if ("response" in read) return read.response;
  const parsed = Body.safeParse(read.body);
  if (!parsed.success || (parsed.data.enabled && !parsed.data.text))
    return json({ error: "invalid_body" }, 400);
  try {
    await setAnnouncement(parsed.data, admin.adminId);
    revalidateTag("announcement", { expire: 0 });
    await logAdmin(
      admin.adminId,
      parsed.data.enabled ? "announcementOn" : "announcementOff",
      undefined,
      parsed.data.text,
    );
    return json({ announcement: parsed.data });
  } catch (e) {
    return failed(e, "admin settings save");
  }
}
