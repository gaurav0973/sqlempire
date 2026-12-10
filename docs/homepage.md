# Homepage

A page about the product, built from ChaiUI registry blocks ([design.md](./design.md)). The route
(`app/page.tsx`) only composes; the copy is in `content/home.ts` and the sections in `ui/home/`. Each fact
about the product appears once on the page; check the others before adding one.

## Sections

1. **Hero:** an animated badge, "Watch your SQL run", one line on what the site is, and two buttons. The
   main button is "Start learning" on a first visit; a returning visitor gets "Continue" to their next
   lesson, or to their next unsolved problem once they have solved some. The other goes to the problems.
2. **Demo,** the one central element: a real run of problem 8 framed like the workspace, with the query
   beside the canvas. It is computed at build time (`scripts/build-demo.ts`), so the page loads no SQL
   engine, and it plays once when scrolled into view.
3. **Stat strip:** problems, sections, lessons (from SELECT to window functions), sign-ups.
4. **How it works:** write a query, watch it run, check your answer.
5. **What's inside:** a seven-cell feature bento.
6. **Seven sections of practice,** each linking to its first problem.
7. **Questions:** LeetCode compatibility, affiliation, where progress lives, what to know first.
8. **Closing call to action and footer,** whose links include the Interview page.

Sections fade in once as they scroll into view, and appear at once with reduced motion.
