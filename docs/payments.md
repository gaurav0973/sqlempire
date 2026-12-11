# Payments with Dodo Payments (planned)

Not built. The plan for taking payments, and where it sits in the design.

## Prerequisites

- A server runtime for checkout sessions and webhooks (the site now has one, [deployment.md](./deployment.md)).
- Identity, so a payment belongs to someone (done, [auth.md](./auth.md)).
- A database to record what was bought (the database exists, [database.md](./database.md); an entitlements table does not).

## The plan

- **Entitlement is the keystone.** One module answers "what may this user do or see". The UI and the answer
  checker ask it a question and never know about Dodo. Order of building: progress, identity, entitlement,
  billing.
- **Billing runs only on the server.** It creates a checkout session, receives Dodo's webhook, verifies its
  signature, and writes the entitlement. It is the only module that cannot ship to the browser.
- **Gated content needs a server check.** Today every solution ships in the page, because the browser checks
  answers. Anything paid must be checked and served by the server, so the problem shape splits into a public
  part and a checker part first.
- Free stays free: the 50 problems and the Learn track need no payment unless decided otherwise.

## Open choices

- What is paid, if anything: extra tracks, certificates or hosted features. Nothing is decided.
- One-time payment or subscription.
- Tax, refunds and receipts: follow Dodo's own flow and docs, and decide before building.

## Rules

- Never store card details. Dodo's hosted checkout takes them.
- The webhook is the only thing that grants an entitlement, never the redirect back to the site.
- Test with Dodo's test mode and test keys only. Keys live in environment variables.
