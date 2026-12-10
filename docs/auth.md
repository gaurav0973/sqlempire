# Authentication with Clerk (planned)

Not built. The plan for sign-in, and the seam it needs.

## Prerequisites

- A server runtime: Clerk's middleware and server helpers cannot run on a static export (the reason is
  recorded once in [database.md](./database.md#why-it-needs-a-server-runtime)).
- Clerk and its origins in the Content-Security-Policy. The headers are not written yet (`scripts/postbuild-csp.ts`
  is an empty stub, although [deployment.md](./deployment.md) says otherwise): fix that first.

## The plan

- **One identity module** answers "who is the current user, if any". It has a signed-out adapter (today's
  behaviour) and a Clerk adapter, so the rest of the app never imports Clerk.
- **A third state.** The header, home actions and workspaces handle three states: loading, signed out, signed
  in. Today they know only "hydrated or not".
- **The site stays usable signed out.** Learning and practising need no account. Signing in adds saved
  progress across devices ([database.md](./database.md)) and, later, paid content ([payments.md](./payments.md)).
- Wire the provider once, in `app/layout.tsx`, beside the theme provider.

## Open choices

- Which sign-in methods to enable (decide in the Clerk dashboard, not in code).
- Whether any page requires sign-in. The recommendation is none at first.

## Rules

- Keys go in environment variables, never in the repo. Only the publishable key is public.
- Tests use the signed-out adapter and a fake identity, never Clerk.
