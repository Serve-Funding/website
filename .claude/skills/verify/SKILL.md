---
name: verify
description: Prove a Serve Funding website change works by running the build gate and checking the changed pages in a browser, on desktop and phone width. Use before opening or updating a PR. Not needed for docs-only or agent-config-only changes.
---

# Verify a website change

Passing the build is not the whole proof. Do every step that applies, then put the results in the PR under "Proof".

## 1. The gate
```bash
npm run build; echo "exit=$?"
```
The build runs the verify scripts (SEO, webhook destinations, campaign links, attribution, calculators, funding links and the rest) before `next build`. It must print `exit=0`. A fresh worktree needs a dummy `RESEND_API_KEY`.

## 2. Look at the real pages
- Run the production build locally (`npm run build && npm run start`), or `npm run dev` for a quick look.
- Open every page the change touches, plus the home page, at desktop width and at a phone width (about 390 px).
- Screenshot each changed page at both widths, before and after if it is a visual fix.
- For a speed change, measure load time on the same pages before and after and give both numbers.

## 3. Try to break it
Long text and narrow widths, a missing image, dark mode if the page has it, keyboard navigation, and links that should still work (nav, CTAs, footer).

## 4. Hard rules while checking
- Never submit a form, use the chatbot, or request a gated download, local and preview included. They send to live webhooks, email the team and can create portal leads. The only exception is a local run where the webhook URLs point at a stub, `RESEND_API_KEY` is a dummy and `PORTAL_LEAD_ENABLED` is not `true` (see `CLAUDE.md`).
- Never publish or hint at how Serve Funding is paid.

## 5. Report
In the PR, under "Proof":
- the commands you ran and their results,
- screenshots at desktop and phone width,
- edge cases tried,
- **Not verified:** anything this environment can't check (live form delivery, real analytics, production only behaviour).
