"use client";
import { useMemo, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { Table } from "@/content/schema";
import { tableSchema } from "@/content/tables";
import { usePlay } from "@/store/use-play";
import { Button, Kbd } from "../primitives";
import { Check, Play, Restart } from "../icons";

const SqlEditor = dynamic(() => import("../sql-editor").then((m) => m.SqlEditor), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-full animate-pulse" aria-label="Loading editor" />,
});

/**
 * The editor panel shared by problems and lessons: the SQL editor, then Run, the check action and
 * Reset, then whatever the page shows below (results, feedback). Run and the check action are the
 * caller's, so a problem submits and a lesson checks a task with the same toolbar.
 */
export function EditorPane({
  tables,
  ready,
  label,
  starterQuery,
  onRun,
  check,
  children,
}: {
  tables: Table[];
  ready: boolean;
  /** Accessible name of the editor. */
  label: string;
  /** What Reset puts back. */
  starterQuery: string;
  onRun: () => void;
  check: {
    run: () => void;
    /** The button text, such as "Submit" or "Check task 2". */
    label: string;
    /** The word for the shortcut hint: "submit" or "check". */
    verb: string;
    busy: boolean;
    testId: string;
  };
  /** Everything under the toolbar. */
  children: ReactNode;
}) {
  const play = usePlay();
  const schema = useMemo(() => tableSchema(tables), [tables]);
  return (
    <>
      <div className="min-h-[200px] flex-[1.3] lg:min-h-0">
        {ready ? (
          <SqlEditor
            value={play.sql}
            onChange={play.setSql}
            onRun={onRun}
            onCheck={check.run}
            schema={schema}
            highlight={play.highlight}
            label={label}
          />
        ) : (
          <div className="bg-surface-2 h-full animate-pulse" />
        )}
      </div>
      <div className="border-border flex flex-wrap items-center gap-2 border-y px-3 py-2">
        <Button
          variant="solid"
          onClick={onRun}
          disabled={!ready || !!play.busy}
          data-testid="run"
          aria-keyshortcuts="Control+Enter Meta+Enter"
        >
          <Play size={13} /> Run
        </Button>
        <Button
          variant="outline"
          onClick={check.run}
          disabled={!ready || !!play.busy || check.busy}
          data-testid={check.testId}
          aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
        >
          <Check size={14} /> {check.busy ? "Checking" : check.label}
        </Button>
        <button
          type="button"
          onClick={() => play.setSql(starterQuery)}
          className="text-ink-muted hover:bg-surface-2 hover:text-foreground ml-auto inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-1 text-xs transition-colors"
          title="Reset to the starter query"
        >
          <Restart size={13} /> Reset
        </button>
        <span className="text-ink-muted hidden w-full text-[11px] xl:inline">
          <Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> replays, add <Kbd>Shift</Kbd> to {check.verb}
        </span>
      </div>
      {children}
    </>
  );
}
