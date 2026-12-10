# Concepts

Every SQL idea is explained once, in `content/concepts.json`, and every problem that uses it shows that
same entry in its Concepts tab. The tab lists the entries named in the problem's `concepts`, in that order.

## An entry

- `name`: how problems refer to it, and its heading ("LEFT JOIN", "self join").
- `body`: one or two sentences, at most 240 characters.
- `example`: optional, a line or three of SQL.
- `lesson`: optional, the slug of the Learn lesson that teaches it in full; the tab links to it.

Names that are SQL (`LEFT JOIN`, `%`, `strftime`) render as code; ideas (`self join`) render as words.

## What goes where

So that nothing is said twice on a problem page: the statement says what to return, the Order row says how
to sort, the hints give this problem's steps, and the glossary explains the SQL. A new idea gets a new
entry, never a paragraph inside a problem.

## Checks

- The loader rejects a problem naming an entry that does not exist, and an entry linking to a missing lesson.
- `content/concepts.test.ts` rejects an entry no problem uses, and unbalanced backticks in any text.

## Marking code

In all learner-facing text (statements, hints, glossary, lessons), SQL and table or column names go in
backticks: `` `LEFT JOIN` ``, `` `customer_id` ``, `` `'Y'` ``. `ui/code-text.tsx` renders them as chips
coloured like the editor, and renders every `example` (and the answer hint) as a read-only code block with
line numbers that wraps inside the panel.
