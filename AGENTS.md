# AGENTS.md

Agent guide for the Serve Funding marketing site. [CLAUDE.md](CLAUDE.md) points here. Keep the two files from drifting: change rules in this file, not in a second copy.

## Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Markdoc blog, Claude chatbot (`@anthropic-ai/sdk`), Resend for team email. Deployed on Vercel from `main`. `README.md` is stale; take env vars from the code (`grep -rn process.env src`).

## Run and build

```bash
npm install
npm run dev          # local Next server
npm run lint         # package.json still calls `next lint`; Next 16 removed that command and this repo has no ESLint config, so lint currently fails
npx tsc --noEmit     # type-check (no npm script)
npm run build        # build gate, then next build — must pass before a PR
npm run start        # serve the production build
```

There is no test runner. Do not add a framework for this. Proof is the build gate plus a runtime check of the pages you changed (see the verify skill).

`npm run build` runs these scripts, in order, and stops on the first failure:

1. `last-updated` — `scripts/generate-last-updated.ts`
2. `verify-seo`
3. `verify-webhook-destinations`
4. `verify-campaign-links`
5. `verify-discover-prefill`
6. `verify-attribution`
7. `verify-numeric-consistency`
8. `verify-no-pay-claims`
9. `verify-calculators`
10. `verify-calculator-context`
11. `verify-funding-links`
12. `next build`

Vercel runs the same `build`. A SEO or metadata failure can fail the deploy while the old site stays live. Fast isolated SEO check: `npx tsx scripts/verify-seo.ts`.

## Git

Work on a feature branch from fresh `dev`. Open the PR into `dev`. Production ships later in a separate `dev` → `main` release PR.

1. `git fetch origin && git switch -c <type>/<short-name> origin/dev`
2. Change, then `npm run build` (must pass)
3. `git add` the files you changed (never `git add .`). Conventional prefix: `fix:`, `feat:`, `content:`, `seo:`, `perf:`, `copy:`, `docs:`
4. `git push -u origin <type>/<short-name>`
5. Open the PR into `dev`
6. Stop. Hand the PR URL to a human.

Never push to `main` or `dev`. Never merge unless Kyler clearly asks to merge that PR ("merge 115"). "Looks good", "ship it", or a finished task is not a merge request. `dev` → `main` is always a merge commit, never squash or rebase. Feature → `dev` may squash.

Before opening or updating a PR, follow `.claude/skills/verify/SKILL.md` (same file in `.agents/skills/verify/`) and put results in the PR under **Proof** and **Not verified**.

## Where content lives

`src/data/*` is the content source of truth:

| File | Feeds |
|---|---|
| `company-info.ts` | Company facts, chatbot context (`buildAIContext()` in `src/lib/ai.ts`), JSON-LD |
| `faq-data.ts` | `/faq` and the chatbot |
| `solutions.tsx`, `industries.ts`, `comparisons.ts`, `solutions-comparison.ts` | Product, industry, and compare pages |
| `fundingData.ts` | Public case studies (`/fundings`) |
| `glossary.ts`, `calculators.ts`, `calculator-ranges.ts` | Glossary and calculators |
| `form-questions.ts` | `/discover` intake |
| `downloads.ts`, `partners.ts` | Banker/advisor downloads and partners |
| `last-updated.generated.ts` | Generated; do not edit by hand |

Page copy and metadata still hardcode some of the same facts (funding range in `layout.tsx`, `page.tsx`, `about-us`, `discover`, `solutions`, `bankers`). When a fact changes, update `company-info.ts` **and** grep `src/app` for the old value. `[VERIFY:]` markers need founder validation.

Blog posts are `.mdoc` files in `/posts/`, routed at `/blog/[slug]`. New posts: `.claude/skills/create-blog-post/SKILL.md`.

When you add a route, add it to `ROUTE_SOURCES` in `scripts/generate-last-updated.ts` and to `src/app/sitemap.ts` unless the page is noindex. Do not stamp `lastmod` with today.

## SEO / AIEO

`scripts/verify-seo.ts` is the gate:

- Titles that get the ` | Serve Funding` suffix: ≤ 54 characters (suffix is 16; total ≤ 70)
- Descriptions / blog `excerpt`: 120–160 characters
- No two pages may share a title or description verbatim

Also: answer-first copy, JSON-LD from the data files, noindex pages stay out of the sitemap, and do not list a redirect or 404 in the sitemap.

Blog Markdoc traps: never use `---` in the body (hydration 500s); never use `- [ ]` / `- [x]`; only standard markdown plus `callout` and `relatedPosts`. A real edit to an existing post sets `lastUpdated: "YYYY-MM-DD"` and leaves the original `date`.

## UI conventions

- CTAs: `<CTA />` from `src/components/cta.tsx`
- Page headers: `<HeroFadeIn />`
- Intake: `ConversationalForm` on `/discover`. `/contact` and `/contact-us` redirect to `/discover`. Newsletter: `NewsletterForm` in `src/components/Forms.tsx`
- Educational pages: hero → overview → cards → numbered examples → decision framework → takeaways → CTA, plus metadata

## Hard rules

**How Serve Funding is paid is not public.** No page, FAQ, post, calculator, `llms` file, schema, metadata, or chatbot answer may state or hint at fees, commissions, retainers, "no upfront cost", "lenders pay us", or percentages. If asked, say we walk through how we work on the first call and agree it in writing before anything is signed. `verify-no-pay-claims` is a net, not a substitute for judgment. The legal line in `src/app/terms-of-service/page.tsx` is the one open exception.

**Never publish customer info from `docs/`.** Transcripts there hold real prospect names. Lift Mike's own words; for deals use `src/data/fundingData.ts`.

**Never fire live lead, email, chat, or download traffic while checking a change.** Forms, the chatbot, and gated downloads hit live systems even from localhost and Vercel preview, because several destinations default to production URLs:

| Path | What it does | Env |
|---|---|---|
| `/api/webhook` | Forwards inquiry/newsletter to n8n (and Clay if set) | Defaults to live n8n URLs. Override with `N8N_INQUIRY_WEBHOOK_URL` / `N8N_NEWSLETTER_WEBHOOK_URL` |
| `/api/notify` | Emails the team via Resend (form start, schedule, chat transcript, download) | `RESEND_API_KEY` (required to send). Also `RESEND_FROM_EMAIL`, `RESEND_NOTIFY_EMAILS` |
| `/api/portal-lead` | Mirrors `/discover` leads to the portal | Dark unless `PORTAL_LEAD_ENABLED=true`. Also `PORTAL_INBOUND_URL`, `PORTAL_INBOUND_SECRET` |
| `/api/chat`, `/api/lets-talk` | Chatbot | `ANTHROPIC_API_KEY`; chat also posts transcripts through `/api/notify` |
| `/api/track-visit` | Campaign `?id=` opens | Uses portal URL/secret when set |

A local or preview check may load `/discover` and look at the form. Do not submit it, do not type into the chatbot, and do not unlock a download, unless webhook URLs point at a stub, `RESEND_API_KEY` is a dummy, and `PORTAL_LEAD_ENABLED` is not `true`. A dummy `RESEND_API_KEY` is enough for `next build` / `next start` in a fresh worktree; it must not be a real key.

## Skills

- `/create-blog-post` — `.claude/skills/create-blog-post/`
- `/verify` — `.claude/skills/verify/` and `.agents/skills/verify/`
