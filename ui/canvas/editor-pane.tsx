"use client";
import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import type { Table } from "@/content/schema";
import { tableSchema } from "@/content/tables";
import { usePlay } from "@/store/use-play";
import { Button } from "../primitives";
import { Check, Play, Restart } from "../icons";

const SqlEditor = dynamic(() => import("../sql-editor").then((m) => m.SqlEditor), {
  ssr: false,
  loading: () => <div className="bg-surface-2 h-full animate-pulse" aria-label="Loading editor" />,
});

/**
 * The editor panel shared by problems and lessons: Run, the check action and Reset on top, then the
 * SQL editor, then whatever the page shows below (the result). Run and the check action are the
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
    busy: boolean;
    testId: string;
  };
  /** Everything under the editor. */
  children: ReactNode;
}) {
  const play = usePlay();
  const schema = useMemo(() => tableSchema(tables), [tables]);
  // How much of the space under the toolbar the editor takes, as a percentage. Dragged by the divider.
  const [editorPct, setEditorPct] = useState(56);
  const body = useRef<HTMLDivElement>(null);
  const clamp = (n: number) => Math.min(80, Math.max(20, n));
  const onDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !body.current) return;
    const box = body.current.getBoundingClientRect();
    setEditorPct(clamp(((e.clientY - box.top) / box.height) * 100));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowUp") setEditorPct((p) => clamp(p - 4));
    else if (e.key === "ArrowDown") setEditorPct((p) => clamp(p + 4));
    else return;
    e.preventDefault();
  };
  return (
    <>
      <div className="border-border @container border-b px-3 py-2">
        {/* Centred as a group. In a narrow panel the buttons stretch to share the row, so they are easy to hit. */}
        <div className="flex flex-wrap items-center justify-center gap-2 @sm:gap-3">
          <Button
            variant="solid"
            onClick={onRun}
            disabled={!ready || !!play.busy}
            data-testid="run"
            aria-keyshortcuts="Control+Enter Meta+Enter"
            className="min-w-0 flex-1 justify-center @sm:flex-none @sm:px-6"
          >
            <Play size={13} /> Run
          </Button>
          <Button
            variant="outline"
            onClick={check.run}
            disabled={!ready || !!play.busy || check.busy}
            data-testid={check.testId}
            aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
            className="min-w-0 flex-1 justify-center @sm:flex-none @sm:px-6"
          >
            <Check size={14} /> {check.busy ? "Checking" : check.label}
          </Button>
          <button
            type="button"
            onClick={() => play.setSql(starterQuery)}
            className="text-ink-muted hover:bg-surface-2 hover:text-foreground inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs transition-colors"
            title="Reset to the starter query"
          >
            <Restart size={13} /> Reset
          </button>
        </div>
      </div>
      <div ref={body} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-[200px] lg:min-h-0" style={{ flex: `${editorPct} 1 0%` }}>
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
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize the editor and the result"
          aria-valuemin={20}
          aria-valuemax={80}
          aria-valuenow={Math.round(editorPct)}
          tabIndex={0}
          title="Drag to resize, double-click to reset"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={onDrag}
          onKeyDown={onKey}
          onDoubleClick={() => setEditorPct(56)}
          className="group focus-visible:outline-focus relative z-10 -my-1 hidden h-2 shrink-0 cursor-row-resize touch-none items-center lg:flex"
        >
          <span className="bg-border group-hover:bg-line-strong group-focus-visible:bg-line-strong h-px w-full transition-colors" />
        </div>
        <div className="flex min-h-0 flex-col" style={{ flex: `${100 - editorPct} 1 0%` }}>
          {children}
        </div>
      </div>
    </>
  );
}
