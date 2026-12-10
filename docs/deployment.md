# Deployment

`npm run build` validates the content, generates the homepage demo and writes a fully static site to
`out/`. Any static host works.

- **Vercel:** `npm run deploy` (runs `vercel deploy --prod`). Set `NEXT_PUBLIC_SITE_URL` in the project
  settings.
- **Cloudflare Pages:** build command `npm run build`, output directory `out`.
- **Custom domain `sqlempire.mauryai.ai`:** add the domain in the host's dashboard, then add a DNS record at
  the `mauryai.ai` provider: `CNAME sqlempire → cname.vercel-dns.com` for Vercel, or
  `CNAME sqlempire → <project>.pages.dev` for Cloudflare Pages.

## Environment

See `.env.example`:

- `NEXT_PUBLIC_SITE_URL`: canonical URLs and OpenGraph.
- `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` and `NEXT_PUBLIC_PLAUSIBLE_SRC`: optional analytics, off unless the domain is
  set. No cookies, no personal data.

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs on every push to `main` and every pull request: `npm ci`,
route type generation, `npm run check`, the build, and a production dependency audit.

## Not set up yet

Security headers: there is no `vercel.json` or `public/_headers` with a Content-Security-Policy. When one is
written it must allow `wasm-unsafe-eval` (for sql.js), and later the Clerk and Dodo origins
([auth.md](./auth.md), [payments.md](./payments.md)). A static export cannot set headers itself, so this
comes with the server runtime ([database.md](./database.md#why-it-needs-a-server-runtime)).
