import { Fragment, type ReactNode } from "react";
import { lex } from "@/engine/lexer";

/**
 * Editor-styled text for the left panel: SQL is coloured the way the editor colours it, inline code
 * sits in chips, and examples look like a small read-only editor with line numbers.
 */

const KEYWORDS = new Set(
  (
    "SELECT FROM WHERE GROUP BY HAVING ORDER LIMIT OFFSET JOIN LEFT RIGHT INNER OUTER CROSS ON " +
    "USING AS AND OR NOT NULL IS IN LIKE BETWEEN DISTINCT CASE WHEN THEN ELSE END ASC DESC WITH " +
    "UNION ALL EXISTS OVER PARTITION ROWS RANGE PRECEDING FOLLOWING CURRENT ROW UNBOUNDED DELETE " +
    "UPDATE INSERT INTO VALUES SET REGEXP TRUE FALSE"
  ).split(" "),
);

const TOKEN_CLASS = {
  keyword: "text-foreground font-semibold",
  fn: "text-highlight",
  string: "text-success",
  number: "text-info",
  comment: "text-ink-muted italic",
  op: "text-ink-muted",
} as const;

/** SQL source as coloured spans, one per token that needs a colour. */
export function highlightSql(sql: string): ReactNode[] {
  const { tokens } = lex(sql);
  return tokens.map((t, i) => {
    let cls: string | undefined;
    if (t.type === "word") {
      if (KEYWORDS.has(t.upper)) cls = TOKEN_CLASS.keyword;
      else {
        const next = tokens.slice(i + 1).find((n) => n.type !== "ws");
        if (next?.value === "(") cls = TOKEN_CLASS.fn;
      }
    } else if (t.type === "string") cls = TOKEN_CLASS.string;
    else if (t.type === "number") cls = TOKEN_CLASS.number;
    else if (t.type === "comment") cls = TOKEN_CLASS.comment;
    else if (t.type === "op" || t.type === "punct") cls = TOKEN_CLASS.op;
    return cls ? (
      <span key={i} className={cls}>
        {t.value}
      </span>
    ) : (
      <Fragment key={i}>{t.value}</Fragment>
    );
  });
}

/** A short piece of SQL inside a sentence. */
export function InlineCode({ children }: { children: string }) {
  return (
    <code className="border-border bg-surface-2 rounded border px-1 py-px font-mono text-[0.85em] whitespace-break-spaces">
      {highlightSql(children)}
    </code>
  );
}

/**
 * A read-only SQL snippet with line numbers, styled like the editor. Long lines wrap inside the
 * narrow panel (with a hanging indent) and keep their number on the first visual line.
 */
export function CodeBlock({ code, className = "" }: { code: string; className?: string }) {
  const lines = code.replace(/\n+$/, "").split("\n");
  return (
    <pre
      className={`border-border grid grid-cols-[auto_minmax(0,1fr)] rounded-md border bg-[var(--editor-bg)] py-2 font-mono text-[0.8125rem] leading-5 ${className}`}
    >
      {lines.map((line, i) => (
        <span key={i} className="contents">
          <span
            aria-hidden
            className="text-ink-muted/60 border-border border-r pr-2 pl-2.5 text-right select-none"
          >
            {i + 1}
          </span>
          <code className="block pr-3 pl-[calc(0.75rem+2ch)] -indent-[2ch] break-words whitespace-pre-wrap">
            {line ? highlightSql(line) : " "}
          </code>
        </span>
      ))}
    </pre>
  );
}

/** One line of text, with `backticked` parts rendered as inline code. */
export function RichLine({ text }: { text: string }) {
  return text
    .split(/(`[^`]+`)/)
    .map((part, i) =>
      part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
        <InlineCode key={i}>{part.slice(1, -1)}</InlineCode>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      ),
    );
}

/** Paragraphs separated by blank lines; single newlines join into one line. */
export function Prose({ text, className = "" }: { text: string; className?: string }) {
  return (
    <>
      {text.split(/\n\s*\n/).map((para, i) => (
        <p key={i} className={className}>
          <RichLine text={para.replace(/\s*\n\s*/g, " ")} />
        </p>
      ))}
    </>
  );
}
