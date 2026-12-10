# Homepage

A page about the product, built from ChaiUI registry blocks ([design.md](./design.md)). The route
(`app/page.tsx`) only composes; the copy is in `content/home.ts` and the sections in `ui/home/`. Each fact
about the product appears once on the page; check the others before adding one.

## Layout

Top to bottom (the words are in `content/home.ts`, the sections in `ui/home/`):

1. **Hero:** badge, headline, one paragraph, a main button and an outline button. The main button follows
   the visitor's progress: first lesson on a first visit, then the next lesson, then the next unsolved
   problem.
2. **Demo,** the one central element: a real run of a problem, framed like the workspace, with a one-line
   gloss under it. It is computed at build time (`scripts/build-demo.ts` owns which problem), so the page
   loads no SQL engine, and it plays once when scrolled into view.
3. **Stat strip:** live counts from the content files.
4. **How it works:** three steps.
5. **What's inside:** a feature bento, the first three cells on the top row.
6. **Sections of practice,** each linking to its first problem.
7. **Questions:** the FAQ, which is also where the MySQL and SQLite note is shown
   ([engine.md](./engine.md#sqlite-versus-mysql)).
8. **Closing call to action and footer.** The footer's links cover Learn, Practice, Interview and Theory.
   The list pages for those four show a slimmer footer without the lesson list (`ui/route-footer.tsx`, from
   the shared layout), so the source link is never home-only.

Sections fade in once as they scroll into view, and appear at once with reduced motion.
