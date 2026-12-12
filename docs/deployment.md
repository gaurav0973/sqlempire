# Deployment

The site is a Next.js **server build**, because sign-in (Clerk) and the progress API need a server. It is not
a static export any more. `npm run build` validates the content, generates the homepage demo and the slug
list, and builds into `.next/`; `npm start` runs it with `next start` on port 3000. Pages that need no
request data (lessons, problems, theory, interview) are still prerendered at build time, so they load as fast
as before. Only `/api/*`, `/sign-in`, `/sign-up` and the middleware run on the server.

## Hosting

Any host that runs a Node.js Next.js server. **Vercel** is the tested path: `npm run deploy` runs
`vercel deploy --prod`. A purely static host (such as plain Cloudflare Pages) can no longer serve the site.

- **Custom domain `sqlempire.mauryai.in`:** add the domain in the host's dashboard, then add a DNS record at
  the `mauryai.in` provider: `CNAME sqlempire → cname.vercel-dns.com`.

## Environment

See `.env.example`. Set these in the host for the **Production** environment:

| Variable | What | Secret |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical URLs, OpenGraph and the sitemap (the default is `https://sqlempire.mauryai.in`) | No |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk, the production key (`pk_live_...`) | No |
| `CLERK_SECRET_KEY` | Clerk, the production key (`sk_live_...`) | **Yes** |
| `CLERK_WEBHOOK_SIGNING_SECRET` | Clerk, the webhook that deletes a person's data when they delete their account | **Yes** |
| `DATABASE_URL` | Neon pooled connection string ([database.md](./database.md)) | **Yes** |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`, `NEXT_PUBLIC_PLAUSIBLE_SRC` | Optional Plausible analytics, off unless the domain is set. No cookies | No |

`NEXT_PUBLIC_*` values are read at build time, so redeploy after changing them. `.env.local` holds the
development keys and is never committed. The Neon project has two branches: `production` (the default, used by the live site through `DATABASE_URL` in Vercel) and `development` (used by `.env.local` on your machine). A schema-only `development` branch has the tables but no rows and no migration history, so fill it with `npm run db:seed-questions`. Run `npm run db:migrate` only on a database that was set up with it, or it will try to create tables that already exist.

## Going live (once)

1. Neon: create the production branch, copy its pooled connection string, run `npm run db:migrate` and then
   `npm run db:seed-questions` against it (set `DATABASE_URL` in the shell for that one command). Without
   `DATABASE_URL` in the host the site loads but nothing is saved and the dashboard shows
   `database_not_configured`.
2. Clerk: create the production instance for the domain, add the DNS records Clerk lists, and create your own
   Google and GitHub OAuth apps (the development ones use Clerk's shared test credentials). Details in
   [auth.md](./auth.md).
3. Put the variables above in the host, redeploy, then sign in on the live site and solve a task to check
   that it appears in the database.

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs on every push to `main` and every pull request: `npm ci`,
route type generation, `npm run check`, the build, and a production dependency audit. It needs no secrets:
the build works without the Clerk and database variables, and no test touches Clerk or the database.

## Not set up yet

Also still open: Google sign-in on production (needs your own Google credentials in Clerk) and a `www` domain (see [roadmap.md](./roadmap.md)).


Security headers: `next.config.ts` sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy`. There is still no Content-Security-Policy.
When one is written it must allow `wasm-unsafe-eval` (for sql.js), the Clerk origins and, later, Dodo
([auth.md](./auth.md), [payments.md](./payments.md)).

## Analytics

`@vercel/analytics` is in the layout (`ui/analytics.tsx`). Turn it on once in Vercel: open the project, then **Analytics**, then **Enable**. After the next deployment, page views and visitors appear there (allow a few minutes, and it is blocked by some ad blockers). `@vercel/speed-insights` is there too: turn it on under the project's **Speed Insights** tab the same way. The visit count in the footer is separate: it is our own counter (`/api/visit`) and needs `DATABASE_URL`.
