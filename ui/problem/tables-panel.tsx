import type { Table } from "@/content/schema";
import { Cell } from "../cell";
import { Key, LinkIcon } from "../icons";

/**
 * Every table of the problem: its columns (type, primary key, foreign key) and all of its rows.
 * The data sets are small, so showing them in full is what lets a learner predict the output.
 */
export function TablesPanel({ tables }: { tables: Table[] }) {
  return (
    <div className="flex flex-col gap-5">
      {tables.map((t) => (
        <section key={t.name} aria-labelledby={`tbl-${t.name}`}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <h3 id={`tbl-${t.name}`} className="font-mono text-sm font-semibold">
              {t.name}
            </h3>
            <span className="text-ink-muted text-xs">{t.rows.length} rows</span>
          </div>
          <p className="text-ink-muted mb-2 text-xs">{t.description}</p>
          <div className="border-border overflow-x-auto rounded-lg border">
            <table className="w-max min-w-full border-collapse text-left text-xs">
              <caption className="sr-only">Table {t.name}: columns and all rows</caption>
              <thead className="bg-surface-2">
                <tr>
                  {t.columns.map((c) => (
                    <th
                      key={c.name}
                      scope="col"
                      className="border-border border-b px-2.5 py-1.5 align-bottom font-normal"
                      title={c.description}
                    >
                      <span className="text-foreground flex items-center gap-1 font-mono font-semibold">
                        {c.name}
                        {c.pk ? (
                          <span title="Part of the primary key" className="text-highlight">
                            <Key size={11} />
                            <span className="sr-only"> (primary key)</span>
                          </span>
                        ) : null}
                        {c.references ? (
                          <span
                            title={`Refers to ${c.references.table}.${c.references.column}`}
                            className="text-info"
                          >
                            <LinkIcon size={11} />
                            <span className="sr-only">
                              {" "}
                              (refers to {c.references.table}.{c.references.column})
                            </span>
                          </span>
                        ) : null}
                      </span>
                      <span className="text-ink-muted font-mono text-[10px]">
                        {c.type.toLowerCase()}
                        {c.nullable ? ", null" : ""}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {t.rows.map((r, i) => (
                  <tr key={i} className="border-border/60 border-t">
                    {r.map((v, j) => (
                      <td key={j} className="px-2.5 py-1 font-mono whitespace-nowrap">
                        <Cell value={v} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
