---
name: verify
description: Prove a Serve Funding website change works by installing, linting, type-checking, running the build gate, and loading the changed pages plus key pages. Use before opening or updating a PR. Docs-only changes still run the build gate; skip screenshots of unchanged UI.
---

# Verify a website change

Passing the build is not the whole proof. Do every step that applies, then put the results in the PR under **Proof** and **Not verified**. Never submit a real lead.

There is no test runner. Do not add one for a routine change.

## 1. Install, lint, types

```bash
npm install
npm run lint
npx tsc --noEmit
```

`package.json` has `lint` (`next lint`) and no `typecheck` script. On Next 16, `next lint` is gone and this repo has no ESLint config, so `npm run lint` currently fails; record that under **Not verified** and still run `npx tsc --noEmit`. If a command is missing in this checkout, say so under **Not verified**.

## 2. Build gate

```bash
npm run build; echo "exit=$?"
```

`npm run build` runs, in order: `last-updated`, `verify-seo`, `verify-webhook-destinations`, `verify-campaign-links`, `verify-discover-prefill`, `verify-attribution`, `verify-numeric-consistency`, `verify-no-pay-claims`, `verify-calculators`, `verify-calculator-context`, `verify-funding-links`, then `next build`. It must print `exit=0`.

A fresh worktree needs a dummy `RESEND_API_KEY` if the process requires one. Never use a real Resend key for a local check.

You can also run a single gate script, for example `npx tsx scripts/verify-seo.ts`. The PR still needs the full `npm run build`.

## 3. Runtime check of real pages

- Run the production build locally (`npm run build && npm run start`), or use the Vercel **preview** for this branch. Do not use production (`servefunding.com` / the live Vercel prod deploy) as the thing you are proving, and do not deploy.
- Load every page the change touches, plus these key pages: `/` (home), `/discover` (the lead form; `/contact` redirects here), and a few content pages such as `/about-us`, `/faq`, `/solutions`, `/blog`.
- Check desktop width and a phone width (about 390 px) when layout or UI changed.
- Screenshot each changed page (and the key pages you loaded).
- Confirm no console errors.
- For SEO or metadata changes, confirm the document title and meta description on the loaded page.
- For a speed change, measure load time on the same pages before and after and give both numbers.

Look, do not submit. Loading `/discover` is fine. Filling or sending the form is not.

## 4. Hard rules while checking

Read the live-traffic table in `AGENTS.md`. Summary:

- Never submit a form, use the chatbot, or request a gated download, local and preview included. They send to live webhooks, email the team through Resend, and can create portal leads.
- The only exception is a local run where the webhook URLs point at a stub, `RESEND_API_KEY` is a dummy, and `PORTAL_LEAD_ENABLED` is not `true`.
- Do not open campaign links with `?id=`; that can forward a visit to the portal.
- Never publish or hint at how Serve Funding is paid.

## 5. PR body format

```markdown
## Proof
- Commands run and exit codes / last lines of output (`npm install`, lint, `tsc`, `npm run build`, any verify script you ran alone)
- Pages loaded, titles/meta if SEO changed, console result
- Screenshots (desktop, and phone width if UI changed)

## Not verified
- Anything this environment could not check (live form delivery, real email, portal lead creation, production-only behaviour, analytics)
```
