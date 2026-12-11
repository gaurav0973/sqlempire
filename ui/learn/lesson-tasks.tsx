"use client";
import { useState } from "react";
import type { PublicLessonTask } from "@/content/schema";
import { Check } from "../icons";
import { RichLine } from "../code-text";

/** A lesson's tasks as a list to pick from, with a done tick on each passed one and a hint on the active one. */
export function LessonTasks({
  tasks,
  doneTasks,
  active,
  onPick,
}: {
  tasks: PublicLessonTask[];
  doneTasks: number[];
  active: number;
  onPick: (i: number) => void;
}) {
  const [hintOpen, setHintOpen] = useState<number | null>(null);
  return (
    <ol className="flex flex-col gap-2">
      {tasks.map((t, i) => {
        const done = doneTasks.includes(i);
        const isActive = active === i;
        return (
          <li key={i}>
            <button
              type="button"
              onClick={() => onPick(i)}
              aria-current={isActive ? "true" : undefined}
              data-testid="task"
              className={`flex w-full cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left text-sm transition-colors ${isActive ? "border-card-edge-hover bg-surface-2" : "border-border hover:border-card-edge-hover"}`}
            >
              <span
                className={`mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] ${done ? "border-success text-success" : "border-border text-ink-muted"}`}
                aria-label={done ? "Done" : "Not done yet"}
              >
                {done ? <Check size={11} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block leading-relaxed">
                  <RichLine text={t.prompt} />
                </span>
                {isActive && t.hint ? (
                  <span className="mt-2 block">
                    {hintOpen === i ? (
                      <span className="text-ink-muted block text-xs leading-relaxed">
                        Hint: <RichLine text={t.hint} />
                      </span>
                    ) : (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setHintOpen(i);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            e.stopPropagation();
                            setHintOpen(i);
                          }
                        }}
                        className="text-ink-muted hover:text-foreground text-xs underline underline-offset-4"
                      >
                        Show a hint
                      </span>
                    )}
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
