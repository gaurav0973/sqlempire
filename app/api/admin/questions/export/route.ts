import { NextResponse } from "next/server";
import { asCatchFile, asTheoryFile } from "@/content/question-rules";
import { getLessonSummaries } from "@/content/loader";
import { listCatches, listTheory } from "@/db/questions";
import { requireAdmin } from "@/lib/admin-server";
import { failed, json } from "@/lib/http";

/**
 * The questions as a file, in the shape of `content/theory.json` or `content/interview.json` (numbered 1
 * to n), to keep a copy in the repo or to seed another database. `?kind=theory` or `?kind=catches`.
 */
export async function GET(request: Request) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const kind = new URL(request.url).searchParams.get("kind");
  if (kind !== "theory" && kind !== "catches") return json({ error: "invalid_kind" }, 400);
  try {
    const data =
      kind === "theory"
        ? asTheoryFile(await listTheory())
        : asCatchFile(await listCatches(getLessonSummaries().map((l) => l.slug)));
    const name = kind === "theory" ? "theory.json" : "interview.json";
    return new NextResponse(`${JSON.stringify(data, null, 2)}\n`, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    return failed(e, "admin questions export");
  }
}
