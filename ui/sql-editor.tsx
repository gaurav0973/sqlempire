"use client";
import { useEffect, useRef } from "react";
import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { keywordCompletionSource, SQLite, sql } from "@codemirror/lang-sql";
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language";
import { Compartment, EditorState, StateEffect, StateField } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder as placeholderExt,
} from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { sqlCompletionSource } from "./sql-completion";

const highlightStyle = HighlightStyle.define([
  { tag: t.keyword, color: "var(--foreground)", fontWeight: "650" },
  { tag: [t.string, t.special(t.string)], color: "var(--success)" },
  { tag: [t.number, t.bool, t.null], color: "var(--info)" },
  { tag: t.comment, color: "var(--ink-muted)", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.standard(t.name)], color: "var(--highlight)" },
  { tag: [t.operator, t.punctuation], color: "var(--ink-muted)" },
  { tag: [t.typeName], color: "var(--info)" },
]);

const setHighlight = StateEffect.define<[number, number] | null>();
const highlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(setHighlight)) {
        const r = e.value;
        const len = tr.state.doc.length;
        deco =
          r && r[0] < r[1] && r[1] <= len
            ? Decoration.set([Decoration.mark({ class: "cm-clause-highlight" }).range(r[0], r[1])])
            : Decoration.none;
      }
    }
    if (tr.docChanged) deco = Decoration.none;
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export interface SqlEditorProps {
  value: string;
  onChange: (v: string) => void;
  onRun: () => void;
  onCheck?: () => void;
  schema: Record<string, string[]>;
  highlight?: [number, number] | null;
  label?: string;
  readOnly?: boolean;
}

export function SqlEditor({
  value,
  onChange,
  onRun,
  onCheck,
  schema,
  highlight,
  label = "SQL editor",
  readOnly,
}: SqlEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const handlers = useRef({ onChange, onRun, onCheck });
  useEffect(() => {
    handlers.current = { onChange, onRun, onCheck };
  }, [onChange, onRun, onCheck]);
  // Completion reads the schema through a ref, so a new schema never rebuilds the editor.
  const schemaRef = useRef(schema);
  useEffect(() => {
    schemaRef.current = schema;
  }, [schema]);
  const roConf = useRef(new Compartment());

  // Create once.
  useEffect(() => {
    if (!host.current) return;
    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        closeBrackets(),
        autocompletion({
          activateOnTyping: true,
          icons: false,
          // Our own table/column source (plain names, alias-aware) plus SQL keywords. The stock
          // schema completion quotes mixed-case names, which then look like strings.
          override: [
            sqlCompletionSource(() => schemaRef.current),
            keywordCompletionSource(SQLite, true),
          ],
        }),
        highlightActiveLine(),
        syntaxHighlighting(highlightStyle),
        placeholderExt("Write your SQL here, for example SELECT * FROM Products;"),
        highlightField,
        sql({ dialect: SQLite, upperCaseKeywords: true }),
        roConf.current.of(EditorState.readOnly.of(!!readOnly)),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": label, "aria-multiline": "true" }),
        keymap.of([
          { key: "Mod-Enter", preventDefault: true, run: () => (handlers.current.onRun(), true) },
          {
            key: "Shift-Mod-Enter",
            preventDefault: true,
            run: () => (handlers.current.onCheck?.(), true),
          },
          // Tab accepts a suggestion while the list is open; otherwise it moves focus on as usual.
          { key: "Tab", run: acceptCompletion },
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...historyKeymap,
          ...completionKeymap,
        ]),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) handlers.current.onChange(u.state.doc.toString());
        }),
      ],
    });
    const v = new EditorView({ state, parent: host.current });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // External value changes (reset / load saved query).
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
    }
  }, [value]);

  useEffect(() => {
    view.current?.dispatch({
      effects: roConf.current.reconfigure(EditorState.readOnly.of(!!readOnly)),
    });
  }, [readOnly]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.dispatch({ effects: setHighlight.of(highlight ?? null) });
    if (highlight)
      v.dispatch({ effects: EditorView.scrollIntoView(highlight[0], { y: "nearest" }) });
  }, [highlight]);

  return <div ref={host} className="h-full min-h-0 overflow-hidden" data-testid="sql-editor" />;
}
