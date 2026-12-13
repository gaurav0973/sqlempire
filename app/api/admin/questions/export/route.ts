import { NextResponse } from "next/server";
import { asCatchFile, asTheoryFile } from "@/content/question-rules";
import { getLessonSummaries } from "@/content/loader";
import { listCatches, listTheory } from "@/db/questions";
import { adminRoute } from "@/lib/admin-server";
import { refuse } from "@/lib/http";

/**
 * The questions as a file, in the shape of `content/theory.json` or `content/interview.json` (numbered 1
 * to n), to keep a copy in the repo or to seed another database. `?kind=theory` or `?kind=catches`.
 */
export const GET = adminRoute("admin questions export", async (request) => {
  const kind = new URL(request.url).searchParams.get("kind");
  if (kind !== "theory" && kind !== "catches") throw refuse(400, "invalid_kind");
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
});
