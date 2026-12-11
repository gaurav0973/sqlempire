import { revalidateTag } from "next/cache";
import { z } from "zod";
import { QUESTIONS_TAG } from "@/content/questions";
import { getLessonSummaries } from "@/content/loader";
import { CatchInput, TheoryInput, problems } from "@/content/question-rules";
import { THEORY_TOPICS } from "@/content/schema";
import {
  createCatch,
  createTheory,
  deleteCatch,
  deleteTheory,
  listCatches,
  listTheory,
  moveQuestion,
  updateCatch,
  updateTheory,
  type Kind,
} from "@/db/questions";
import { logAdmin } from "@/db/admin";
import { isDuplicate } from "@/db/raw";
import { requireAdmin } from "@/lib/admin-server";
import { failed, json, readJson } from "@/lib/http";

/**
 * The theory questions and the catches, for the dashboard's Questions tab. `kind` is `theory` or `catches`.
 * GET lists them (straight from the database, never the cache), POST adds one, PUT changes one, PATCH moves
 * one up or down inside its topic or lesson, DELETE removes one. Every change is logged and the pages that
 * show the questions are refreshed.
 */
const isKind = (k: string): k is Kind => k === "theory" || k === "catches";
const lessonOrder = () => getLessonSummaries().map((l) => l.slug);

const Id = z.coerce.number().int().min(1);

async function changed(adminId: string, action: string, kind: Kind, id: number, detail?: string) {
  await logAdmin(adminId, action, `${kind}:${id}`, detail);
  revalidateTag(QUESTIONS_TAG, { expire: 0 });
}

function parseInput(kind: Kind, body: unknown) {
  if (kind === "theory") return TheoryInput.safeParse(body);
  const r = CatchInput.safeParse(body);
  if (r.success && !lessonOrder().includes(r.data.lesson))
    return {
      success: false as const,
      error: new z.ZodError([
        {
          code: "custom",
          path: ["lesson"],
          message: "There is no such lesson.",
          input: r.data.lesson,
        },
      ]),
    };
  return r;
}

export async function GET(_: Request, { params }: RouteContext<"/api/admin/questions/[kind]">) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const { kind } = await params;
  if (!isKind(kind)) return json({ error: "not_found" }, 404);
  try {
    if (kind === "theory")
      return json({
        kind,
        questions: await listTheory(),
        groups: THEORY_TOPICS.map((t) => ({ id: t.slug, title: t.title })),
      });
    return json({
      kind,
      questions: await listCatches(lessonOrder()),
      groups: getLessonSummaries().map((l) => ({ id: l.slug, title: `${l.id}. ${l.title}` })),
    });
  } catch (e) {
    return failed(e, "admin questions");
  }
}

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/admin/questions/[kind]">,
) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const { kind } = await params;
  if (!isKind(kind)) return json({ error: "not_found" }, 404);
  const read = await readJson(request, 10_000);
  if ("response" in read) return read.response;
  const parsed = parseInput(kind, read.body);
  if (!parsed.success) return json({ error: "invalid", problems: problems(parsed.error) }, 400);
  try {
    const id =
      kind === "theory"
        ? await createTheory(parsed.data as TheoryInput)
        : await createCatch(parsed.data as CatchInput);
    await changed(admin.adminId, "addQuestion", kind, id, parsed.data.question);
    return json({ id });
  } catch (e) {
    if (isDuplicate(e))
      return json({ error: "invalid", problems: ["This question is already on the list."] }, 409);
    return failed(e, "admin question add");
  }
}

export async function PUT(
  request: Request,
  { params }: RouteContext<"/api/admin/questions/[kind]">,
) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const { kind } = await params;
  if (!isKind(kind)) return json({ error: "not_found" }, 404);
  const read = await readJson(request, 10_000);
  if ("response" in read) return read.response;
  const id = Id.safeParse((read.body as { id?: unknown } | null)?.id);
  if (!id.success) return json({ error: "invalid_id" }, 400);
  const parsed = parseInput(kind, read.body);
  if (!parsed.success) return json({ error: "invalid", problems: problems(parsed.error) }, 400);
  try {
    const ok =
      kind === "theory"
        ? await updateTheory(id.data, parsed.data as TheoryInput)
        : await updateCatch(id.data, parsed.data as CatchInput);
    if (!ok) return json({ error: "not_found" }, 404);
    await changed(admin.adminId, "editQuestion", kind, id.data, parsed.data.question);
    return json({ ok: true });
  } catch (e) {
    if (isDuplicate(e))
      return json({ error: "invalid", problems: ["This question is already on the list."] }, 409);
    return failed(e, "admin question edit");
  }
}

export async function PATCH(
  request: Request,
  { params }: RouteContext<"/api/admin/questions/[kind]">,
) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const { kind } = await params;
  if (!isKind(kind)) return json({ error: "not_found" }, 404);
  const read = await readJson(request, 1_000);
  if ("response" in read) return read.response;
  const body = z.object({ id: Id, dir: z.enum(["up", "down"]) }).safeParse(read.body);
  if (!body.success) return json({ error: "invalid_body" }, 400);
  try {
    const moved = await moveQuestion(kind, body.data.id, body.data.dir);
    if (moved) await changed(admin.adminId, "moveQuestion", kind, body.data.id, body.data.dir);
    return json({ ok: moved });
  } catch (e) {
    return failed(e, "admin question move");
  }
}

export async function DELETE(
  request: Request,
  { params }: RouteContext<"/api/admin/questions/[kind]">,
) {
  const admin = await requireAdmin();
  if ("response" in admin) return admin.response;
  const { kind } = await params;
  if (!isKind(kind)) return json({ error: "not_found" }, 404);
  const id = Id.safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return json({ error: "invalid_id" }, 400);
  try {
    const ok = kind === "theory" ? await deleteTheory(id.data) : await deleteCatch(id.data);
    if (!ok) return json({ error: "not_found" }, 404);
    await changed(admin.adminId, "deleteQuestion", kind, id.data);
    return json({ ok: true });
  } catch (e) {
    return failed(e, "admin question delete");
  }
}
