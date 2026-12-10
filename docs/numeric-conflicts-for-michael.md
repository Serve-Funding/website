# Seven numbers where two of our own pages disagree

**For Michael. Ten minutes. Found 2026-08-31 while folding the `/funding` pages into `/solutions`.**

Each solution page has a Quick Facts panel that has been live for a while, and now also
carries a terms table folded in from the problem pages. On seven facts the two disagreed.

**Nothing contradictory shipped.** Where they disagreed I removed my row and left Quick Facts
standing, because those numbers are older and were presumably reviewed at some point. That
means seven facts are currently asserted by the Quick Facts figure alone, and if any of those
are wrong they are wrong on a live page.

For each: **confirm the Quick Facts number**, or give the right one and I will fix both.

| # | Fact | Quick Facts says (live now) | The problem page said | Page |
|---|---|---|---|---|
| 1 | Working capital floor | **$100K** | $250K | `/solutions/working-capital-loans` |
| 2 | Factoring ceiling | **$100MM** | $25MM | `/solutions/invoice-factoring` |
| 3 | Factoring advance rate | **75%–95%** | 80%–90%, 85% typical | `/solutions/invoice-factoring` |
| 4 | PO funding ceiling | **$50MM** | $10MM+ | `/solutions/purchase-order-funding` |
| 5 | PO pricing | **2%–3% per 30 days** | 2%–4% per 30 days | `/solutions/purchase-order-funding` |
| 6 | PO timeline | **2–3 weeks** (PO + factoring combo) | 5–15 business days | `/solutions/purchase-order-funding` |
| 7 | Bridge floor | **$50K** | $250K | `/solutions/bridge-funding` |

## The two worth pressing on

**#2, the factoring ceiling.** $100MM against $25MM is not a rounding difference, it is a
different business. It also sits in the Quick Facts panel of the page most likely to be quoted
back at us, and it contradicts the $250K–$25MM range used elsewhere on the site.

**#3, the factoring advance rate.** 80%–90% sits inside 75%–95%, so neither is strictly wrong,
but the wider range promises a 95% advance that we may not be able to place. This is the same
class of claim as the ABL advance rates you corrected on 2026-08-31.

## Where the sweet spot conflicts too

Quick Facts on `/solutions/working-capital-loans` says the floor is $100K and
`/solutions/bridge-funding` says $50K, while the funnel copy everywhere else says the sweet
spot is $5MM–$50MM in revenue on asks of $250K–$5MM. Those can all be true at once (a floor is
not a target), but a reader comparing two pages will not read it that way.

## What I did not touch

The advance rates you verified on the 31st are already correct and live. This list is a
separate set of numbers on different pages.

## Open decisions for Mike

Added in the consistency pass. Each row is a fact where two or more live pages give different values and no document or data source settles it, so the text is unchanged. Lines are `file:line` on this branch. "Recommended" is a suggestion, not a decision.

| # | Fact | Where, and the wording now | Evidence | Recommended | Why |
|---|---|---|---|---|---|
| 1 | Smallest deal size | RBF "$100K to $10MM+": `src/data/solutions.tsx:17,18`, `faq-data.ts:201,346,729,1152`, `solutions/client.tsx:30`, `public/llms.txt:56`. Site headline "$250K to $100MM": `layout.tsx:33`, `page.tsx:34`, `llms.txt:12`, `company-info.ts:19`. Bridge "$50K – $5MM+": `solutions/client.tsx:35`. | CRM: 27 of 63 requests under $250K, median ask $300K, p10 $58K. `faq-data.ts:327,346` already says "most of what we place runs $250K and up". | Keep "$250K to $100MM" as the headline and state RBF as "from about $100K, most placements $250K and up" everywhere | The headline is a promise of fit; the floor is a lender minimum. Both are true only if the sentence says which it is |
| 2 | Factoring facility ceiling | "$250K to $100MM": `solutions.tsx:96`, `llms.txt:57`, `llms-full.txt/route.ts:137`, `comparisons.ts:85`, `solutions-comparison.ts:68`, `bankers/page.tsx:298`, blog `how-invoice-factoring-actually-works.mdoc:22`. The earlier problem page said $25MM. | Item 2 above, still unanswered. CRM lender products: factoring max funding p10 $8.5MM, median $20MM, p90 $58MM | Confirm. If $100MM is the whole network's capacity, say "up to $100MM with the right lender" | Median lender cap is $20MM, so $100MM is the exception, not the range |
| 3 | Factoring advance rate | General "75%–95%": `solutions.tsx:92,94`, `faq-data.ts:543,549,1152`, `comparisons.ts:546`, `llms.txt:57`. Blog "typically 80%–90%": `how-invoice-factoring-actually-works.mdoc:54`. Staffing, construction, manufacturing "85%–90%": `industries.ts:77,229,345,396,651,665,763`. Staffing ABL table "80%-95%": `industries.ts:125`. Healthcare ABL table "65%–85%": `industries.ts:278`; healthcare factoring prose "65%–75%": `industries.ts:229,335,340`, blog `.mdoc:54` | `docs/advance-rate-verification.md` (28 Aug) asked for 85%–90% staffing and 65%–75% healthcare; the 31 Aug corrections that went live widened the tables to 80%–95% and 65%–85%. Your call: "80, 85, maybe lower, maybe higher" (`product-explanations.md:15`) | Keep "75%–95%" as the product range and label every narrower figure with its industry or "typically" | They are consistent only if each says what it covers; confirm the staffing prose should now read 80%–95% |
| 4 | Factor fee basis | Per invoice "0.25%–1%": `solutions.tsx:92`, `comparisons.ts:133,226`; "0.25–1.5%": `solutions.tsx:94` (same record, different top end); "0.5%–1.5% per invoice": `industries.ts:127`; "1%–2% per month": `industries.ts:77,212,345,488`; "1.5% per month": `how-invoice-factoring-actually-works.mdoc:89`, `glossary.ts:86,137`, `comparisons.ts:178`; "1.5%–3% per month": `posts/ar-factoring-costs-by-industry.mdoc:35` | Your call: "about 1.5% a month", 4.5% on a 90-day hold (`product-explanations.md:27`), and "1.5% … then 50 BIPs every 10 days" (`:312`) | Quote factoring as "roughly 1%–2% per month the invoice is outstanding" and drop the per-invoice range, or keep both and always say which | A per-invoice figure with no term understates what a 90-day invoice costs. Pick one basis |
| 5 | ABL pricing spread | "Prime + 1–5%": `solutions.tsx:197,199`, `faq-data.ts:297,364`, `comparisons.ts:165,226`, `industries.ts:248`, `llms.txt:59`. "Prime + 1%–6%" generic: ABL terms table in `solutions.tsx` and blog `layered-capital-explained.mdoc:47`. Government contractors "Prime + 1–4%": `industries.ts:564` | Per vertical, `advance-rate-verification.md` lists 1%–5% (manufacturing, staffing) and 2%–6% (healthcare, construction) | State the generic range as "Prime + 1%–6%, by vertical" | The generic range must cover the vertical ranges. Gov contractors has no verified table, so 564 stays |
| 6 | ABL time to close | "4–8 weeks": `faq-data.ts:62,271,1134,1164`, `bankers/page.tsx:94`, `advisors/page.tsx:151`, `llms.txt:117`. "6–8 weeks": `solutions/client.tsx:32`, `solutions.tsx:209`, `industries.ts:377`. Vertical tables "10–20" / "15–30 business days": `industries.ts:437,483`, healthcare/construction tables | Your call: "six to eight weeks" (`product-explanations.md:408`) | "6–8 weeks for a full facility; 10–20 business days only on a clean, small file" | Two different clocks (setup vs time to first draw) are being given the same label |
| 7 | PO ceiling and timeline | "$250K to $50MM": `solutions.tsx:281,292`, `solutions/client.tsx:34`, `solutions-comparison.ts:162,184`. Problem page said $10MM+. Timeline "2–4 weeks": `solutions/client.tsx:34`; problem page said 5–15 business days | Item 4 and 6 above, unanswered. CRM has only a handful of PO deals | Confirm both before changing | No source in the repo or CRM supports either |
| 8 | Working-capital floor and bridge floor | "$100K" (RBF) and "$50K" (bridge): `solutions/client.tsx:30,35` | Same as row 1 | Treat as lender minimums in the sentence | A floor is not a target |
| 9 | Staffing setup time vs factoring setup | "Setup time 10–20 business days": `industries.ts:129`; elsewhere "2–3 weeks": `faq-data.ts:549,1164`, `comparisons.ts:154,178`, `bankers/page.tsx:94`, blog `.mdoc:23` | `product-explanations.md` has no figure | Use "2–3 weeks" everywhere, or "2–4 weeks" if you want the staffing number | 10–20 business days is 2–4 weeks, so the two overlap but read as different claims |
| 10 | Inventory-only ABL advance | "40%–50% on inventory at cost": `industries.ts:377,411,498,824,889`. ABL finished goods "60%–75% of net orderly liquidation value": ABL table | Your call: "maybe 50%, might be more like 40%" (`product-explanations.md:129`) | Keep both, always naming the basis (at cost vs liquidation value) | They are different products (standalone inventory lender vs ABL) |
| 11 | Advisory fee | No number published anywhere (`faq-data.ts:72,516`, `llms.txt:21,119` say "success fee upon closing"). CRM engagement fee rate: 2% at p10, median and p90 (n=68) | CRM only | Do not publish a number | Standing rule; recorded only so nobody "fixes" the lack of one |
| 12 | Proof points | "15+ years": `company-info.ts:42`, `faq-data.ts:89`, `llms.txt:3,9`. `src/app/about-us/page.tsx:105` says "After 15 years" (not edited here) | `company-info.ts` | Change `about-us/page.tsx:105` to "15+ years" in the follow-up | Same fact, one spelling |

## Resolved in this PR

By spelling, all applied site-wide (`src/`, `posts/`, `public/llms.txt`; the `/discover` form option values are data keys and were not touched):
- Dollar amounts in millions are `MM`, matching `company-info.ts`: `$25M` became `$25MM`, `$10M+` became `$10MM+` (64 places).
- Spaced ranges between dollar amounts use a spaced en dash (`$250K – $25MM`), not a spaced hyphen (15).
- Percent ranges read `75%–95%`: no hyphen, no spaces around the dash, `%` on both ends (about 140 places, including `1.25%–4%` and `10%–15%`).
- Durations read `24–48 hours`, `2–10 business days`, `10–20 business days`, `2–3 weeks`, `4–8 weeks`, `6–8 weeks`, `24–72 hours`, `1–3 days` (about 140 places; "hrs" became "hours").

By value:
- **PO pricing is `2%–3% per 30 days`** (was also `1.5%–3%` in five places): your own words, "2% to 3% a month … some groups closer to 1.5/1.75" (`product-explanations.md:270`), and the existing FAQ and Quick Facts. `solutions.tsx:283` already says select lenders run closer to 1.75%.
- **ABL advance rates match the table you verified on 31 Aug** (eligible receivables 80%–85%, finished goods 60%–75% of net orderly liquidation value, equipment 70%–80% of appraised liquidation value): the generic ABL copy in `solutions.tsx` (4 places), `faq-data.ts:529` (which also said equipment 40-70%), `comparisons.ts:216`, `the-two-underwriting-buckets.mdoc:52` and the manufacturing narrative in `industries.ts:377,391`.
- **ABL pricing on the manufacturing and staffing pages is `Prime + 1–5%`** and on construction `Prime + 2–6%`, as in their verified terms tables (was 1–4% in `industries.ts:77,202,212,377,391,488,685`).
- The blog post `the-two-underwriting-buckets.mdoc` gained `lastUpdated: "2026-12-08"` because its advance rate changed.

Enforced by `scripts/verify-numeric-consistency.ts` (runs in `npm run build`): the spellings above, PO pricing, and the ABL receivables rate. It does not touch any open row.

## Calculator calibration vs the site (2026-12)

Source: the calibration pack (portal database aggregates plus the three meeting packs). Only the calculators changed; no solution or FAQ page was edited. "Measured" means portal data with n of 5 or more; "stated" means said in meetings or written on the site, with no database field behind it. Confidence is for the calculator's number, not the site's.

| # | Where | Site or old calculator said | Data says (n, source) | Calculators now use | Recommended wording for Mike | Confidence |
|---|---|---|---|---|---|---|
| 1 | Factoring fee basis | `solutions.tsx`: 0.25%–1% per invoice, 0.25%–1.5% per invoice and 1%–3% per 30 days in the same record; calculator "per 30 days or per invoice" | Stated only: about 1.5% a month, "18%+" yield, 1%–2% per month on industry pages. No fee in any lender profile or offer (n=0) | One basis: percent of the invoice per 30 days. Typical 1%–3%, default 1.5%, caption "Percent of the invoice per 30 days. Check your quote." Notes below 0.5% and above 5% | Drop or footnote "0.25%–1% per invoice": on a 56-day collection it understates cost two to four times | Low (stated, not measured) |
| 2 | Factoring advance | 75%–95% (site and old band) | Lender maximums 90% (2) and 92% (1), n=3; ABL receivables 80%–90%, n=4; stated 92% single debtor, medical 65%–75% | Typical 80%–90%; note above 92% ("Few factors advance more than 92%"); note below 65% | "Typically 80%–90%, up to about 92% with the right debtor" | Low to medium |
| 3 | Factoring days to pay | Band 15–90; old default 45 | Stated: 45–90 (insurance, government), 60–90 (general contractors); site example 56. No database field | Typical 30–90, default 60 | "Most invoices are paid in 30–90 days" | Low (stated) |
| 4 | ABL minimum | Site "$250K to $25MM"; old situations $300K–$800K | Lender minimum facility median $2.25M (p10 $0.5M), n=14; stated "most start at $3–5M" | Amount hint "Lines usually start around $2MM; some lenders go lower."; default $1.5M drawn | "From about $2MM; smaller with select lenders" | Medium |
| 5 | Revenue-based speed | "Funding in 2–10 business days" | Accepted terms to funded median 3.8 days (n=9); submission to funded median 31.6 days (n=10) | Not shown in the tools | "2–10 business days after you accept terms" | Medium |
| 6 | Revenue-based price | "1.25%–4% per month, roughly 18%–48% effective APR" | Payback p10/median/p90 1.22/1.28/1.46 (n=15 offers); implied simple cost 1.0%–2.5% a month, nominal APR about 25%–63% | Factor band 1.20–1.50 (was 1.15); default 1.28; the tool computes APR from the offer | Restate the top of the APR range to about 60% | Medium |
| 7 | Revenue-based term | "6–48 months"; old band 6–18 | Term p10/median/p90 12/18/36 (n=27 offers); term-loan offers 10/14/18 (n=12) | Typical 10–24 months, note under 6 and over 36; short cases (6–9 months) still load | Say "typically 10–24 months" | Medium |
| 8 | Revenue-based payments | "Monthly payments, not daily or weekly" | Weekly 10, monthly 9, daily 1 of 20 distinct offers; 24 of 44 lender products support weekly | Weekly default, monthly selectable | "Weekly or monthly, depending on the lender" | Medium |
| 9 | MCA factor | Band 1.15–1.50 | Lowest priced offer 1.18; one daily offer 1.48 (n=1); stated 1.30 | Band 1.20–1.50 (shared factor field), default 1.30 | No site page; keep MCA as a comparator only | Low (MCA is not a portal product) |
| 10 | Bridge speed and floor | Site 3–7 business days, floor $50K; old points 0–3 | Lender time to close 10–21 days (n=15); minimum financed median $1.0M (n=24); origination 1%–4%, median 2.5% (n=7) | Points typical 1–4; default $1M; no speed shown | "About 1–3 weeks; 3–7 days only for the fastest files"; floor is a lender minimum, not a target | Low to medium |
| 11 | PO size | Old situations $90K–$300K | Ask median $1.0M (n=9), p10 $234K | Default $500K; fee band 2%–3% per 30 days unchanged (one lender at 1.5%, n=1) | Keep 2%–3%, "some closer to 1.5%" | Low |
| 12 | Equipment term | Band 12–84 months | Lender maximum term 48/78/96 (n=8); site 36–84 | Typical 36–84, default 60; amount default $340K (ask median, n=9) | None; the site already says 36–84 | Low to medium |
| 13 | What people use it for | Old chips led with return stories (a big order, a second shift) | Of 102 specific reasons on deals, 41 are must-pay (debt relief 20, bridge 12, payroll 7, cash gap 2) and 61 are return cases; 49% of all entries are the generic "working capital for growth" | Cost-only chips: refinance (MCA, revenue-based, line), payroll gap, tax bill, repair, bridge, slow payers, supplier terms. Return chips keep revenue and margin as labelled assumptions | Lead with the cost of the money for must-pay needs | Medium (dropdown is coarse) |

Not applied because the evidence is thin or unmeasured: bridge rate 9%–16%, split line-of-credit rates, new bands for PO days, SBA wait, line months and inventory days, an SBA default fee. Revenue and margin on return chips are assumptions, not data. The "refinance" chip prices the new money only; it does not compare against current payments.
