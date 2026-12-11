# SQL Empire

[![CI](https://github.com/gaurav0973/sqlempire/actions/workflows/ci.yml/badge.svg)](https://github.com/gaurav0973/sqlempire/actions/workflows/ci.yml)

The 50 problems of LeetCode's Top SQL 50, with a canvas that shows every step your query takes, and a short
Learn track before them. Queries run in the browser (SQLite compiled to WebAssembly); sign-in is Clerk and
progress is saved to your account (Neon). Not affiliated with LeetCode.

Everything else is in [`docs/`](docs/README.md), one file per feature: start with
[overview](docs/overview.md) and [architecture](docs/architecture.md).

## Setup

Requires Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # Clerk keys (npx clerk@latest init), DATABASE_URL (Neon), optional analytics
npm run db:migrate           # create the tables in your Neon database
npm run dev                  # http://localhost:3000
```

`predev` copies the sql.js WASM into `public/sqljs/` and generates the landing page demo.

## Scripts

| Command                    | What it does                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`              | Development server                                                                                                                          |
| `npm run build`            | Validates content, generates the demo and slug list, then builds the server bundle into `.next/`                                            |
| `npm start`                | Runs the production build (`next start`) on port 3000                                                                                       |
| `npm run db:generate`      | After changing `db/schema.ts`: writes a new migration into `drizzle/`                                                                       |
| `npm run db:migrate`       | Applies the migrations to the database in `DATABASE_URL`                                                                                    |
| `npm run content:validate` | Checks every problem file and runs every reference solution (`-- --viz` also reports solutions the visualizer can't step through)           |
| `npm test`                 | Unit tests (Vitest): content, engine, visualizer, canvas and progress                                                                       |
| `npm run check`            | Content validation, typecheck, lint, format check and unit tests; CI runs this and the build on every push to `main` and every pull request |
| `npm run test:e2e`         | Playwright against the production server (no e2e specs are written yet)                                                                     |

## More

- Adding or editing a problem: [docs/content.md](docs/content.md)
- Concepts and how text marks code: [docs/concepts.md](docs/concepts.md)
- Lessons: [docs/learn.md](docs/learn.md)
- Deploying and environment variables: [docs/deployment.md](docs/deployment.md)
- The database and sync: [docs/database.md](docs/database.md); sign-in: [docs/auth.md](docs/auth.md)
