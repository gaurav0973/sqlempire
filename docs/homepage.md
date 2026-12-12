# Homepage

A page about the product, built from ChaiUI registry blocks ([design.md](./design.md)). The route
(`app/page.tsx`) only composes; the copy is in `content/home.ts` and the sections in `ui/home/`. Each fact
about the product appears once on the page; check the others before adding one.

## Layout

Top to bottom (the words are in `content/home.ts`, the sections in `ui/home/`):

1. **Hero:** badge, headline, one paragraph, a main button and an outline button. The main button follows
   the visitor's progress: first lesson on a first visit, then the next lesson, then the next unsolved
   problem.
2. **Demo,** the one central element: a real run of a problem, the query beside the canvas, with no window
   bar and no caption. It is computed at build time (`scripts/build-demo.ts` owns which problem), so the page
   loads no SQL engine, and it plays once when scrolled into view.
3. **Stat strip:** live counts from the content files.
4. **How it works:** three steps.
5. **What's inside:** a feature bento, the first three cells on the top row.
6. **Questions:** the FAQ, which is also where the MySQL and SQLite note is shown
   ([engine.md](./engine.md#sqlite-versus-mysql)).
7. **Closing call to action and footer.** The footer's links cover Learn, Practice, Theory and Catches.
   The list pages for those four show a slimmer footer without the lesson list (`ui/route-footer.tsx`, from
   the shared layout), so the source link is never home-only. The footer also shows how many visits the site has had
   (`ui/home/visit-count.tsx`, from `/api/visit`; see [api.md](./api.md)). It is hidden until there is a count, and
   when there is no database.

Sections fade in once as they scroll into view, and appear at once with reduced motion.
