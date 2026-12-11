import { describe, expect, it } from "vitest";
import { getLesson, getProblem, loadLessons, loadProblems } from "@/content/loader";
import { lessonJob, problemJob } from "@/lib/answer-check";
import { getSql } from "@/tests/helpers";
import { createChecker } from "./check-job";

describe("server answer check", () => {
  it("passes every problem's own solution and fails a wrong answer", async () => {
    const check = createChecker(await getSql());
    for (const p of loadProblems()) {
      const right = check(problemJob(p, p.solutions[0]!));
      expect(right.ok && right.verdict.pass, p.slug).toBe(true);
    }
    const p = getProblem(loadProblems()[0]!.slug)!;
    const wrong = check(problemJob(p, `SELECT 1 AS nope`));
    expect(wrong.ok && wrong.verdict.pass).toBe(false);
  });

  it("checks a lesson task against that task's solution only", async () => {
    const check = createChecker(await getSql());
    const l = loadLessons().find((x) => x.tasks.length > 1)!;
    const first = check(lessonJob(l, 0, l.tasks[0]!.solution)!);
    expect(first.ok && first.verdict.pass).toBe(true);
    expect(lessonJob(getLesson(l.slug)!, 99, "SELECT 1")).toBeNull();
  });

  it("reports a query that cannot run as an error, not a crash", async () => {
    const check = createChecker(await getSql());
    const out = check(problemJob(loadProblems()[0]!, "SELEC nonsense"));
    expect(out.ok).toBe(false);
  });
});
