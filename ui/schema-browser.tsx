"use client";
import { useState } from "react";
import type { Table } from "@/content/schema";
import { Cell } from "./cell";
import { ChevronDown, ChevronRight, Key, LinkIcon, TableIcon } from "./icons";

export function SchemaBrowser({ tables, compact = false }: { tables: Table[]; compact?: boolean }) {
  const [open, setOpen] = useState<Record<string, boolean>>(() => Object.fromEntries(tables.map((t, i) => [t.name, i === 0 || tables.length <= 2])));
  const [samples, setSamples] = useState<Record<string, boolean>>({});
  return (
    <div className="flex flex-col gap-2">
      {tables.map((t) => {
        const isOpen = open[t.name] ?? false;
        const id = `schema-${t.name}`;
        return (
          <section key={t.name} className="overflow-hidden rounded-lg border border-line bg-surface">
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => setOpen((o) => ({ ...o, [t.name]: !isOpen }))}
                className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface-2"
              >
                {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <TableIcon size={15} className="text-primary" />
                <span className="font-mono text-sm font-semibold">{t.name}</span>
                <span className="ml-auto text-xs text-ink-muted">{t.rows.length} rows</span>
              </button>
            </h3>
            {isOpen ? (
              <div id={id} className="border-t border-line px-3 pt-2 pb-3">
                {!compact ? <p className="mb-2 text-xs text-ink-muted">{t.description}</p> : null}
                <table className="w-full text-xs">
                  <caption className="sr-only">Columns of {t.name}</caption>
                  <thead className="sr-only">
                    <tr>
                      <th>Column</th>
                      <th>Type</th>
                      <th>Keys</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.columns.map((c) => (
                      <tr key={c.name} className="border-b border-line/50 last:border-0" title={c.description}>
                        <td className="py-1 pr-2 font-mono font-medium">
                          {c.name}
                          {c.nullable ? <span className="ml-1 text-ink-muted" title="can be NULL">?</span> : null}
                        </td>
                        <td className="py-1 pr-2 font-mono text-[11px] text-info">{c.type}</td>
                        <td className="py-1 text-right">
                          {c.pk ? (
                            <span className="inline-flex items-center gap-0.5 rounded bg-gold-soft px-1 text-[10px] font-semibold text-gold-ink" title="Primary key: unique id for each row">
                              <Key size={10} /> PK
                            </span>
                          ) : null}
                          {c.references ? (
                            <span
                              className="inline-flex items-center gap-0.5 rounded bg-info-soft px-1 text-[10px] font-semibold text-info"
                              title={`Foreign key: points to ${c.references.table}.${c.references.column}`}
                            >
                              <LinkIcon size={10} /> {c.references.table}.{c.references.column}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button
                  type="button"
                  className="mt-2 text-xs font-medium text-primary underline-offset-2 hover:underline"
                  aria-expanded={!!samples[t.name]}
                  onClick={() => setSamples((s) => ({ ...s, [t.name]: !s[t.name] }))}
                >
                  {samples[t.name] ? "Hide sample rows" : "Show sample rows"}
                </button>
                {samples[t.name] ? (
                  <div className="mt-2 overflow-x-auto rounded border border-line">
                    <table className="w-max min-w-full text-[11px]">
                      <caption className="sr-only">Sample rows of {t.name}</caption>
                      <thead className="bg-surface-2">
                        <tr>
                          {t.columns.map((c) => (
                            <th key={c.name} scope="col" className="px-2 py-1 text-left font-mono">
                              {c.name}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {t.rows.slice(0, 5).map((r, i) => (
                          <tr key={i} className="border-t border-line/60">
                            {r.map((v, j) => (
                              <td key={j} className="px-2 py-1 font-mono whitespace-nowrap">
                                <Cell value={v} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
