import { describe, expect, it } from "vitest";
import { lessonSink, problemSink, type ProgressActions } from "./sinks";
import type { ProblemProgress } from "./types";

/** A fake progress module that records what the sinks ask of it. */
function fake(solved = false) {
  const calls: string[] = [];
  const problems: Record<string, ProblemProgress> = solved
    ? { p: { solved: true, attempts: 0, hintsUsed: 0 } }
    : {};
  const progress: ProgressActions = {
    problem: (slug) => problems[slug],
    saveQuery: (slug, q) => void calls.push(`save ${slug} ${q}`),
    recordAttempt: (slug, q) => void calls.push(`attempt ${slug} ${q}`),
    solve: (slug) => {
      calls.push(`solve ${slug}`);
      return !solved;
    },
    completeTask: (lesson, task) => void calls.push(`task ${lesson} ${task}`),
  };
  return { calls, progress: () => progress };
}

describe("problemSink", () => {
  it("counts a wrong answer as an attempt and does not solve", () => {
    const f = fake();
    const sink = problemSink("p", () => "SELECT 1", f.progress);
    expect(sink.submitted({ error: false, pass: false })).toBeNull();
    expect(f.calls).toEqual(["attempt p SELECT 1"]);
  });
  it("counts an error as an attempt", () => {
    const f = fake();
    const sink = problemSink("p", () => "oops", f.progress);
    expect(sink.submitted({ error: true, pass: false })).toBeNull();
    expect(f.calls).toEqual(["attempt p oops"]);
  });
  it("records the attempt, then solves, and reports the first solve", () => {
    const f = fake();
    const sink = problemSink("p", () => "SELECT 1", f.progress);
    expect(sink.submitted({ error: false, pass: true })).toEqual({ first: true });
    expect(f.calls).toEqual(["attempt p SELECT 1", "solve p"]);
  });
  it("does not count another attempt once the problem is solved, and is not the first solve", () => {
    const f = fake(true);
    const sink = problemSink("p", () => "SELECT 1", f.progress);
    expect(sink.submitted({ error: false, pass: true })).toEqual({ first: false });
    expect(f.calls).toEqual(["solve p"]);
  });
  it("saves the editor text under the problem", () => {
    const f = fake();
    problemSink("p", () => "", f.progress).saveQuery?.("SELECT 2");
    expect(f.calls).toEqual(["save p SELECT 2"]);
  });
});

describe("lessonSink", () => {
  it("passes the task on a correct answer and has nothing to celebrate", () => {
    const f = fake();
    const sink = lessonSink("select", 2, f.progress);
    expect(sink.submitted({ error: false, pass: true })).toBeNull();
    expect(f.calls).toEqual(["task select 2"]);
  });
  it("does nothing on a wrong answer or an error, and saves no query", () => {
    const f = fake();
    const sink = lessonSink("select", 2, f.progress);
    sink.submitted({ error: false, pass: false });
    sink.submitted({ error: true, pass: false });
    expect(f.calls).toEqual([]);
    expect(sink.saveQuery).toBeUndefined();
  });
});
