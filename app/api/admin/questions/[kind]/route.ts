import { revalidateTag } from "next/cache";
import { z } from "zod";
import { QUESTIONS_TAG } from "@/content/questions";
import { getLessonSummaries } from "@/content/loader";
import { isKind, parseQuestion, type Kind } from "@/content/question-rules";
import { THEORY_TOPICS } from "@/content/schema";
import {
  createQuestion,
  deleteQuestion,
  listCatches,
  listTheory,
  moveQuestion,
  updateQuestion,
} from "@/db/questions";
import { logAdmin } from "@/db/admin";
import { isDuplicate } from "@/db/raw";
import { adminRoute } from "@/lib/admin-server";
import { json, readBody, refuse } from "@/lib/http";

/**
 * The theory questions and the catches, for the dashboard's Questions tab. `kind` is `theory` or `catches`.
 * GET lists them (straight from the database, never the cache), POST adds one, PUT changes one, PATCH moves
 * one up or down inside its topic or lesson, DELETE removes one. Every change is logged and the pages that
 * show the questions are refreshed.
 */
type Context = RouteContext<"/api/admin/questions/[kind]">;

const lessonOrder = () => getLessonSummaries().map((l) => l.slug);

const Id = z.coerce.number().int().min(1);
const Move = z.object({ id: Id, dir: z.enum(["up", "down"]) });

async function kindOf({ params }: Context): Promise<Kind> {
  const { kind } = await params;
  if (!isKind(kind)) throw refuse(404, "not_found");
  return kind;
}

function idOf(value: unknown): number {
  const id = Id.safeParse(value);
  if (!id.success) throw refuse(400, "invalid_id");
  return id.data;
}

function inputOf(kind: Kind, body: unknown) {
  const parsed = parseQuestion(kind, body, lessonOrder());
  if (!parsed.ok) throw refuse(400, "invalid", { problems: parsed.problems });
  return parsed.data;
}

/** Saving a question that is already on the list is a 409 with a readable reason. */
async function unlessDuplicate<T>(save: Promise<T>): Promise<T> {
  try {
    return await save;
  } catch (e) {
    if (!isDuplicate(e)) throw e;
    throw refuse(409, "invalid", { problems: ["This question is already on the list."] });
  }
}

async function changed(adminId: string, action: string, kind: Kind, id: number, detail?: string) {
  await logAdmin(adminId, action, `${kind}:${id}`, detail);
  revalidateTag(QUESTIONS_TAG, { expire: 0 });
}

export const GET = adminRoute("admin questions", async (_, context: Context) => {
  const kind = await kindOf(context);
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
});

export const POST = adminRoute("admin question add", async (request, context: Context, adminId) => {
  const kind = await kindOf(context);
  const input = inputOf(kind, await readBody(request, 10_000, z.unknown()));
  const id = await unlessDuplicate(createQuestion(kind, input));
  await changed(adminId, "addQuestion", kind, id, input.question);
  return json({ id });
});

export const PUT = adminRoute("admin question edit", async (request, context: Context, adminId) => {
  const kind = await kindOf(context);
  const body = await readBody(request, 10_000, z.unknown());
  const id = idOf((body as { id?: unknown } | null)?.id);
  const input = inputOf(kind, body);
  if (!(await unlessDuplicate(updateQuestion(kind, id, input)))) throw refuse(404, "not_found");
  await changed(adminId, "editQuestion", kind, id, input.question);
  return json({ ok: true });
});

export const PATCH = adminRoute(
  "admin question move",
  async (request, context: Context, adminId) => {
    const kind = await kindOf(context);
    const { id, dir } = await readBody(request, 1_000, Move);
    const moved = await moveQuestion(kind, id, dir);
    if (moved) await changed(adminId, "moveQuestion", kind, id, dir);
    return json({ ok: moved });
  },
);

export const DELETE = adminRoute(
  "admin question delete",
  async (request, context: Context, adminId) => {
    const kind = await kindOf(context);
    const id = idOf(new URL(request.url).searchParams.get("id"));
    if (!(await deleteQuestion(kind, id))) throw refuse(404, "not_found");
    await changed(adminId, "deleteQuestion", kind, id);
    return json({ ok: true });
  },
);
