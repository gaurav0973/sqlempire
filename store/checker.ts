import type { CheckResponse } from "@/lib/answer-check";
import { localDay } from "@/lib/streak";
import type { FriendlyError } from "@/engine/types";

/**
 * Checking an answer happens on the server, which holds the reference solutions. A checker sends the
 * query there: `submit` false is the quiet check after Run (nothing saved), true a real submission.
 * `unchecked` means the server could not be asked, so nothing was decided and nothing should be counted.
 */
export type CheckResult = CheckResponse | { ok: false; error: FriendlyError; unchecked: true };
export type Checker = (sql: string, submit: boolean) => Promise<CheckResult>;

const unreachable = (status?: number): CheckResult => ({
  ok: false,
  unchecked: true,
  error: {
    kind: "internal",
    title:
      status === 401
        ? "You are signed out"
        : status === 503
          ? "The checker is busy"
          : "Could not check your answer",
    explanation:
      status === 401
        ? "Sign in again to check answers. Your query is still in the editor."
        : "The server could not be reached or did not answer, so nothing was counted. Your query is still in the editor.",
    suggestion: status === 401 ? undefined : "Try again in a moment.",
  },
});

async function post(url: string, sql: string, submit: boolean): Promise<CheckResult> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ sql, submit, day: localDay() }),
    });
  } catch {
    return unreachable();
  }
  if (!res.ok) return unreachable(res.status);
  return (await res.json()) as CheckResponse;
}

export const problemChecker =
  (slug: string): Checker =>
  (sql, submit) =>
    post(`/api/problems/${encodeURIComponent(slug)}/check`, sql, submit);

/** `task` is 0-based. */
export const lessonChecker =
  (slug: string, task: number): Checker =>
  (sql, submit) =>
    post(`/api/lessons/${encodeURIComponent(slug)}/tasks/${task}/check`, sql, submit);
