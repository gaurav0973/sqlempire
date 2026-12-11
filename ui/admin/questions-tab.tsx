"use client";
import { useMemo, useState } from "react";
import { Button } from "../primitives";
import { Card, ConfirmButton, Notice } from "./admin-ui";
import { sendAdmin, sendAdminForm, useAdminData } from "./use-admin-data";

type Kind = "theory" | "catches";
interface Q {
  id: number;
  topic?: string;
  lesson?: string;
  kind?: string;
  question: string;
  answer: string;
  example?: string;
}
interface Data {
  kind: Kind;
  questions: Q[];
  groups: { id: string; title: string }[];
}

const KINDS = ["concept", "query", "trap"] as const;
const KIND_HELP: Record<string, string> = {
  concept: "explain it",
  query: "write it",
  trap: "spot the bug",
};
const FIELD =
  "border-border bg-surface-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus-visible:border-white/40";

/** Add, change, reorder and delete the theory questions and the catches. They are in the database. */
export function QuestionsTab() {
  const [kind, setKind] = useState<Kind>("theory");
  const [group, setGroup] = useState("all");
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const { data, error, loading, reload } = useAdminData<Data>(`/api/admin/questions/${kind}`);

  const groupOf = (q: Q) => (kind === "theory" ? q.topic : q.lesson) ?? "";
  const shown = useMemo(
    () => (data?.questions ?? []).filter((q) => group === "all" || groupOf(q) === group),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, group],
  );
  const title = (id: string) => data?.groups.find((g) => g.id === id)?.title ?? id;

  const switchKind = (k: Kind) => {
    setKind(k);
    setGroup("all");
    setEditing(null);
    setMsg(null);
  };

  const move = async (id: number, dir: "up" | "down") => {
    const r = await sendAdminForm(`/api/admin/questions/${kind}`, "PATCH", { id, dir });
    setMsg(r.ok ? null : r.problems.join(" "));
    reload();
  };

  const remove = async (id: number) => {
    const err = await sendAdmin(`/api/admin/questions/${kind}?id=${id}`, "DELETE");
    setMsg(err ? `Did not work (${err}).` : "Deleted. The site updates within moments.");
    if (!err) reload();
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-ink-muted text-sm">
        These questions are in the database. What you save here is what visitors read on the Theory
        and Catches pages, and what each lesson lists. Keep a copy with Download, which gives the
        same file format as the repo.
      </p>
      <Card
        title={
          data
            ? `${data.questions.length} ${kind === "theory" ? "theory questions" : "catches"}`
            : "Questions"
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Which questions" className="flex gap-1">
              {(["theory", "catches"] as const).map((k) => (
                <Button
                  key={k}
                  size="sm"
                  variant={kind === k ? "soft" : "outline"}
                  aria-pressed={kind === k}
                  onClick={() => switchKind(k)}
                >
                  {k === "theory" ? "Theory" : "Catches"}
                </Button>
              ))}
            </div>
            <select
              value={group}
              onChange={(e) => setGroup(e.target.value)}
              aria-label={kind === "theory" ? "Topic" : "Lesson"}
              className="border-border bg-surface-1 max-w-48 rounded-lg border px-2 py-1.5 text-sm"
            >
              <option value="all">{kind === "theory" ? "All topics" : "All lessons"}</option>
              {data?.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
            <a
              href={`/api/admin/questions/export?kind=${kind}`}
              download
              className="text-ink-muted hover:text-foreground text-xs underline underline-offset-4"
            >
              Download
            </a>
            <Button
              size="sm"
              variant="solid"
              onClick={() => {
                setEditing("new");
                setMsg(null);
              }}
            >
              Add a question
            </Button>
          </div>
        }
      >
        {msg ? <Notice>{msg}</Notice> : null}
        {error ? <Notice tone="error">Could not load the questions ({error}).</Notice> : null}
        {loading ? <Notice>Loading…</Notice> : null}
        {editing === "new" && data ? (
          <QuestionForm
            kind={kind}
            groups={data.groups}
            initial={{
              id: 0,
              [kind === "theory" ? "topic" : "lesson"]:
                group === "all" ? data.groups[0]!.id : group,
              kind: "concept",
              question: "",
              answer: "",
            }}
            onDone={(m) => {
              setEditing(null);
              setMsg(m);
              reload();
            }}
            onCancel={() => setEditing(null)}
          />
        ) : null}
        {data && !shown.length && editing !== "new" ? (
          <Notice>No questions here yet.</Notice>
        ) : null}
        <ol className="divide-border divide-y">
          {shown.map((q, i) => {
            const showHead = i === 0 || groupOf(shown[i - 1]!) !== groupOf(q);
            return (
              <li key={q.id} className="py-3 text-sm">
                {showHead ? (
                  <h3 className="text-ink-muted mb-2 text-xs font-medium">{title(groupOf(q))}</h3>
                ) : null}
                {editing === q.id && data ? (
                  <QuestionForm
                    kind={kind}
                    groups={data.groups}
                    initial={q}
                    onDone={(m) => {
                      setEditing(null);
                      setMsg(m);
                      reload();
                    }}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {q.kind ? (
                            <span className="text-ink-muted border-border mr-2 rounded border px-1.5 py-0.5 font-mono text-[10px]">
                              {q.kind}
                            </span>
                          ) : null}
                          {q.question}
                        </p>
                        <p className="text-ink-muted mt-1 line-clamp-2">{q.answer}</p>
                        {q.example ? (
                          <pre className="text-ink-muted mt-1 truncate font-mono text-xs">
                            {q.example}
                          </pre>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          size="sm"
                          variant="soft"
                          aria-label="Move up"
                          title="Move up"
                          disabled={!showMoveable(shown, i, -1, groupOf)}
                          onClick={() => move(q.id, "up")}
                        >
                          ↑
                        </Button>
                        <Button
                          size="sm"
                          variant="soft"
                          aria-label="Move down"
                          title="Move down"
                          disabled={!showMoveable(shown, i, 1, groupOf)}
                          onClick={() => move(q.id, "down")}
                        >
                          ↓
                        </Button>
                        <Button
                          size="sm"
                          variant="soft"
                          onClick={() => {
                            setEditing(q.id);
                            setMsg(null);
                          }}
                        >
                          Edit
                        </Button>
                      </div>
                    </div>
                    <ConfirmButton
                      label="Delete"
                      question="Delete this question for good?"
                      yes="Yes, delete"
                      onConfirm={() => remove(q.id)}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}

/** Whether the question has a neighbour in its own group on that side (up and down stay in the group). */
function showMoveable(list: Q[], i: number, d: -1 | 1, groupOf: (q: Q) => string) {
  const n = list[i + d];
  return !!n && groupOf(n) === groupOf(list[i]!);
}

function QuestionForm({
  kind,
  groups,
  initial,
  onDone,
  onCancel,
}: {
  kind: Kind;
  groups: { id: string; title: string }[];
  initial: Q;
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const groupKey = kind === "theory" ? "topic" : "lesson";
  const [groupId, setGroupId] = useState(
    (kind === "theory" ? initial.topic : initial.lesson) ?? groups[0]!.id,
  );
  const [type, setType] = useState(initial.kind ?? "concept");
  const [question, setQuestion] = useState(initial.question);
  const [answer, setAnswer] = useState(initial.answer);
  const [example, setExample] = useState(initial.example ?? "");
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const adding = initial.id === 0;
  const answerMax = kind === "theory" ? 400 : 360;

  const save = async () => {
    setSaving(true);
    setProblems([]);
    const body = {
      id: initial.id || undefined,
      [groupKey]: groupId,
      ...(kind === "catches" ? { kind: type } : {}),
      question,
      answer,
      example,
    };
    const r = await sendAdminForm(`/api/admin/questions/${kind}`, adding ? "POST" : "PUT", body);
    setSaving(false);
    if (r.ok)
      onDone(
        adding
          ? "Added. The site updates within moments."
          : "Saved. The site updates within moments.",
      );
    else setProblems(r.problems);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="border-border bg-surface-1/40 flex flex-col gap-3 rounded-xl border p-3"
      aria-label={adding ? "Add a question" : "Edit the question"}
    >
      <div className="flex flex-wrap gap-3">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs">
          {kind === "theory" ? "Topic" : "Lesson"}
          <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={FIELD}>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </label>
        {kind === "catches" ? (
          <label className="flex min-w-40 flex-col gap-1 text-xs">
            Type
            <select value={type} onChange={(e) => setType(e.target.value)} className={FIELD}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}: {KIND_HELP[k]}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <label className="flex flex-col gap-1 text-xs">
        Question ({question.trim().length} of 200)
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={200}
          className={FIELD}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        Answer ({answer.trim().length} of {answerMax})
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          maxLength={answerMax}
          rows={3}
          className={FIELD}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        Example query (optional{kind === "catches" ? ", starts with SELECT, WITH or DELETE" : ""})
        <textarea
          value={example}
          onChange={(e) => setExample(e.target.value)}
          maxLength={1000}
          rows={3}
          className={`${FIELD} font-mono`}
        />
      </label>
      <p className="text-ink-muted text-xs">Mark code with `backticks` in pairs. No em dashes.</p>
      {problems.length ? (
        <ul role="alert" className="flex flex-col gap-1 text-sm text-red-400">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="solid" disabled={saving}>
          {saving ? "Saving" : adding ? "Add question" : "Save changes"}
        </Button>
        <Button size="sm" variant="soft" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
