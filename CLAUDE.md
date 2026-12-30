# CLAUDE.md

## Git Workflow (HARD RULE — applies to every change)

**All changes go feature branch → PR → `dev`, then a release PR `dev` → `main`. AI agents must never push directly to `main` or `dev`, and merge a PR only when Kyler clearly asks for that PR to be merged.**

Production is served from `main`. Vercel auto-deploys on every `main` push, so a bad commit on `main` is a bad commit in production. The PR gate exists so a human decides what ships and someone catches SEO length errors, Markdoc traps, and deploy-breaking changes before they ship.

**Workflow for any code or content change:**

1. `git fetch origin && git switch -c <type>/<short-name> origin/dev` — branch from fresh `dev`.
2. Make the change, run `npm run build` locally (it runs `scripts/verify-seo.ts` and the other checks before `next build` — must pass).
3. `git add` the specific files you changed (never `git add .`), commit with a conventional prefix (`fix:`, `feat:`, `content:`, `seo:`, `perf:`, `copy:`, `docs:`).
4. `git push -u origin <type>/<short-name>`.
5. `gh pr create --base dev --title "..." --body "..."` — open the PR into `dev`. Production ships later through a separate `dev` → `main` release PR (see the merge rule below).
6. **Stop.** Report the PR URL to the user and explicitly hand off:

   > "PR ready at {url}. Please review the diff and watch the Vercel check go green, then merge it into `dev` (Kyler can also tell me to merge it). It reaches production with the next `dev` → `main` release PR."

**Why this is a hard rule:**
- Merging is the one action that goes live, so it is always the human owner's decision.
- Skipping the PR (direct push to `main`) desyncs `dev` from `main` and hides changes from review. This already bit us once (commit e1afeee): a direct-to-main push sailed through without review, failed Vercel's SEO gate, and sat broken in production for a day before anyone noticed.
- Vercel's build can fail silently on SEO violations — frontmatter or page-metadata length, duplicate titles or descriptions — and the old site stays live. The PR check is how you catch that before it affects the live site.

AI agents may `git commit`, `git push` a feature branch, and `gh pr create`. They must **not** run `git push origin main`, `git push origin dev`, or anything else that lands changes on `main` or `dev`, even if asked. The only exception is the PR merge described next.

**Merging (Kyler, 2026-11-24):** an agent may merge a PR when Kyler clearly says to merge that PR ("merge 115"). This covers feature PRs into `dev` and `dev` → `main` release PRs, and no other PR into `main`. "Looks good", "ship it", an approved plan or a finished task is not a request to merge; if in doubt, ask. Before merging, re-check the diff and the checks; if a check isn't green or the diff changed since Kyler asked, stop and say so. Merge as the `ServeFunding` GitHub account (Vercel can block production deploys from accounts outside its team), then switch back. Release PRs are always a merge commit (next section); after one, confirm the production deploy succeeded. If anyone else asks, give them the PR URL instead.

### Never squash-merge `dev` → `main` (use "Create a merge commit")

**`dev` and `main` are both long-lived. Squashing between them corrupts the history relationship, and it is not self-correcting.**

A squash merge throws away the parent link, so git stops seeing `dev` as an ancestor of `main` and every later `dev` → `main` merge conflicts on everything both touched — even though nobody disagreed about anything. The symptom is confusing because the *content* is fine — `git diff origin/main origin/dev` comes back empty while GitHub still reports conflicts.

**Rules:**
- `dev` → `main`: always **"Create a merge commit"**. Never "Squash and merge", never "Rebase and merge".
- feature branch → `dev`: squash is fine. Those branches are deleted after merging, so there is no history left to corrupt.
- Best fix is to turn the option off: **Settings → General → Pull Requests**, uncheck "Allow squash merging" (or set the default merge button to "Create a merge commit") so it cannot happen by muscle memory.

**If it happens anyway**, the repair (for the repo owner — it is the one sanctioned direct push to `dev`; an agent hands over these commands rather than running them) is to merge `main` back into `dev` and push `dev` — that makes `main` an ancestor of `dev` again, costs nothing in content when the trees already match, and does not require touching `main`:

```bash
git checkout dev && git pull
git merge origin/main      # trivial when the trees are already identical
git push origin dev
```

Diagnose it with `git rev-list --parents -n 1 <main-tip>` (one parent means it was squashed) and `git merge-base --is-ancestor origin/dev origin/main`.

## Project Skills

This repo ships its own Claude Code skills in `.claude/skills/`:

- **`/create-blog-post`** — the end-to-end blog post workflow: `.mdoc` scaffolding with correct frontmatter, the Markdoc traps, the cover image via the n8n webhook (converted to WebP), and the `dev` → PR → `main` flow. Use it any time you draft, create, or add a new blog post.
- **`/verify`**: prove a change works before opening or updating a PR: the build gate, the changed pages at desktop and phone width, screenshots, edge cases. Put the results in the PR under "Proof". Also in `.agents/skills/verify/`. Not needed for docs-only or agent-config-only changes.

## Project Overview

Serve Funding's marketing site: funding solutions, company information, a Markdoc blog, and a Claude-powered chatbot. The architecture emphasizes data centralization, SEO optimization (AIEO — AI Engine Optimization), and JSON-LD schema markup for LLM visibility. Stack and scripts are in `package.json`. `README.md` is out of date (its env list and file tree predate most of the site) — take environment variables from the code (`grep -rn process.env src`), not from it.

## Commands

`npm run build` runs `scripts/generate-last-updated.ts`, `scripts/verify-seo.ts` and two more verification scripts before `next build`, and any failure stops it. Vercel runs the same build, so run it locally before committing; `npx tsx scripts/verify-seo.ts` is the fast isolated check. Other scripts are in `package.json`.

## Conventions

- **`src/data/company-info.ts` is the single source of truth for company facts.** The chatbot's system prompt (`buildAIContext()` in `src/lib/ai.ts`) and the JSON-LD schema are built from it. Page copy and metadata hardcode some of the same facts — the funding range appears in `layout.tsx`, `page.tsx`, `about-us`, `discover`, `solutions` and `bankers` — so when a fact changes, update `company-info.ts` **and** grep `src/app` for the old value. `[VERIFY:]` markers flag items needing founder validation.
- **CTAs**: Always use `<CTA />` component from `src/components/cta.tsx` instead of writing manual section markup. Props: `title`, `text`, `buttonText`, `href` (default `/discover`), and `background` (`white` | `gray` | `primary` | `background`); the older `useBG` flag gives the cream `background` band, not gray.
- **Hero Sections**: Use `<HeroFadeIn />` for consistent page headers instead of manual Section/Container/Heading combinations.
- **Forms**: Reuse the existing form components instead of writing new markup. The `/discover` intake is `ConversationalForm` (`src/components/ConversationalForm.tsx`, state in `src/hooks/useDealInquiryForm.ts`); the newsletter signup is `NewsletterForm` in `src/components/Forms.tsx`.
- **FAQ answers** live in `src/data/faq-data.ts` and feed both the `/faq` page and the chatbot's context. An entry can carry a YouTube `videoId` plus a verbatim `videoTranscript` (see `src/types/faq.ts`).
- **HARD RULE: how Serve Funding is paid is NOT public. Never publish it.** No page, FAQ, blog post, calculator, `llms` file, schema, metadata or chatbot answer may state or hint at the fee structure: no success fee, no commissions, no retainers, no "no upfront cost", no "lenders pay us", no percentages, no "how we get paid" page. If a visitor asks, the answer is that we walk every client through how we work on the first call and agree it in writing before anything is signed. Decided by Michael and Kyler (December 2026). `scripts/verify-no-pay-claims.ts` runs in the build and fails on the common wordings; it is a net, not a substitute for judgment. The one open exception is the legal compensation line in `src/app/terms-of-service/page.tsx`, which is a legal decision for Michael and Kyler. Generic talk about how other advisors behave is fine as long as it makes no claim about Serve's own pay. Internal notes under `docs/` keep the facts; they are not published.
- **Never put customer info from `docs/` into published output** — pages, FAQs, blog posts, chatbot context or the `llms` files. `docs/` is committed internal AI tooling whose transcripts hold real prospect names. Lift Mike's own words freely; for deal examples use `src/data/fundingData.ts` (the public case studies); anonymize or drop anything tied to an identifiable prospect.
- **Educational/reference pages** follow one order: `<HeroFadeIn />` → plain-language overview → main content in `<Card />` / `<StaggerContainer />` → real-world examples with specific numbers → a decision framework → key takeaways in cards → `<CTA />`, plus a proper metadata object.

## Freshness Signals: sitemap `lastmod` and `dateModified`

**You do not hand-maintain dates anywhere except blog frontmatter (see Blog Posts). Everything else is derived from git.**

`scripts/generate-last-updated.ts` runs before every build and writes `src/data/last-updated.generated.ts`, which holds two maps:
- `DATA_LAST_UPDATED` — per data file, feeds `dateModified` into each page's JSON-LD.
- `ROUTE_LAST_MODIFIED` — per route, feeds `<lastmod>` into `src/app/sitemap.ts`.

A route's date is the newest commit date across the files listed for it in `ROUTE_SOURCES` — its `page.tsx` plus any data files it renders.

**The one rule: when you add a route, add it to `ROUTE_SOURCES`, and to `src/app/sitemap.ts` unless the page is noindex (e.g. `/call-confirmed`).** The script exits non-zero only when *none* of a route's listed files exist; a single mistyped path is silently skipped and that file never moves the route's date, so check the paths.

**Why this matters:** Google uses `lastmod` to schedule recrawls, and it *stops trusting the field entirely* for domains that publish inaccurate dates. Corollaries:
- **Never stamp `lastmod` with "today" or the build date.** That is the exact pattern that gets the signal discarded. If git can't answer, the script falls back to the previously committed date on purpose.
- **Shallow clones inflate dates, so the script deepens history before reading it** (`git fetch --unshallow`; Vercel clones ~10 commits deep). If it can't, it keeps the committed dates and says so in the build log.
- **Don't add a route to `sitemap.ts` that redirects or 404s.** `/funding` sat in the sitemap after it was retired, which surfaces as a "Page with redirect" error in Search Console.

## Announcing Changes to Search Engines

`.github/workflows/indexnow.yml` runs on every push to `main` and submits exactly the URLs whose `lastmod` matches the push's commit date to IndexNow. The IndexNow key is public by design and lives at `public/7f3a2b9c4d8e1f6a5b7c9d2e4f8a1b3c.txt`; the workflow reads it from that file, so there is one source of truth — don't duplicate it into a secret. This covers **Bing, and therefore ChatGPT**, whose search index is Bing. Google does not support IndexNow; for Google the lever is accurate `lastmod` plus URL Inspection in Search Console.

## Blog Posts (Markdoc)

Posts are `.mdoc` files in `/posts/` with YAML frontmatter, and each routes automatically to `/blog/[post-slug]`. To create one, use `/create-blog-post` — it carries the frontmatter template, the cover-image workflow and a production debugging checklist. These rules apply to every post edit, new or old:

- **NEVER use `---` (horizontal rules) in blog post body content.** Markdoc renders `---` as `<hr>` which causes React hydration errors (500 errors in production). Use headings or whitespace for visual separation instead.
- **NEVER use checkbox syntax (`- [ ]` or `- [x]`)** in blog posts. Markdoc does not support checkboxes — they render as plain text `[ ]`. Use regular bullet points (`-`) instead.
- **Blog dates come from frontmatter, not git.** A substantive edit to an existing post sets `lastUpdated: "YYYY-MM-DD"` (the original `date` stays). It drives the sitemap `lastmod`, the post's `dateModified`, and whether IndexNow resubmits it; without it the edit is never announced.
- Only use standard markdown plus the custom tags defined in `src/markdoc/config.ts` (`callout`, `relatedPosts`). Unsupported syntax may cause silent rendering failures or 500 errors in production.
- **SEO frontmatter limits (HARD REQUIREMENT — enforced by `scripts/verify-seo.ts`):** `title` ≤ 54 characters (the page template appends ` | Serve Funding` for a 70-char OG-title budget); `excerpt` 120–160 characters (it doubles as the meta description). Exceeding them fails the build, and **Vercel's deploy fails silently** — the post never reaches production.
- **Post-push verification:** check the commit's deploy status with `gh api repos/ServeFunding/website/commits/{sha}/status --jq '.state'` — if `failure`, production is serving stale content until you fix the frontmatter.
