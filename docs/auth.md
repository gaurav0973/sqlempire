# Authentication with Clerk

Sign-in is Clerk. The site requires it: everything except the home page and the sign-in pages is for signed-in
learners only.

## Who can see what

| Route | Signed out |
| --- | --- |
| `/`, `/sign-in`, `/sign-up`, `/robots.txt`, `/sitemap.xml`, `/api/announcement`, `/api/visit`, `/api/webhooks/clerk` | Open (the webhook checks Clerk's signature) |
| Every other page (`/learn`, `/problems`, `/interview`, `/theory` and their pages) | Sent to `/sign-in`, then brought back |
| `/api/*` | `401` JSON |

The rule is in `proxy.ts` (one list of public routes; everything else is protected). To open a new public
page, add it to that list. The API handlers check the session again, so a mistake in the list does not expose data.

The signed-in learner's own page is `/profile` (streak, a year of activity, progress). It is not indexed.

## Consequences to know

- Lesson and problem pages are no longer visible to search engines or link previews, because they sit behind
  sign-in. The home page is the only indexable page.
- Clerk cannot run in a static export, so the site is a Next.js server build ([deployment.md](./deployment.md)).
- The progress stores still work signed out (on the home page), and sign-in merges that progress into the
  account ([database.md](./database.md)).

## Setup

- Keys: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in `.env.local`, written by `clerk init`.
  Only the publishable key is public. The development keys are for local work only.
- Production: a separate Clerk production instance with its own keys and a domain you own, the DNS records
  Clerk lists, your own Google and GitHub OAuth apps, and the production keys in the host's environment
  variables for the Production environment only. Redeploy after setting them.
- Sign-in methods are chosen in the Clerk dashboard, not in code.

## Rules

- Keys go in environment variables, never in the repo.
- Tests do not use Clerk: the sync store takes a fake API, and the merge rules are pure.
