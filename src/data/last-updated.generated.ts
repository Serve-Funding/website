/**
 * GENERATED FILE - DO NOT EDIT.
 *
 * Written by scripts/generate-last-updated.ts from git history, before every
 * build. DATA_LAST_UPDATED feeds dateModified into per-page schema;
 * ROUTE_LAST_MODIFIED feeds <lastmod> into the sitemap. To change a date,
 * change the file it refers to.
 */

export const DATA_LAST_UPDATED = {
  'src/data/calculators.ts': '2026-12-17',
  'src/data/company-info.ts': '2026-12-08',
  'src/data/comparisons.ts': '2026-12-08',
  'src/data/faq-data.ts': '2026-12-17',
  'src/data/fundingData.ts': '2026-09-18',
  'src/data/glossary.ts': '2027-01-01',
  'src/data/industries.ts': '2026-12-17',
  'src/data/partners.ts': '2025-12-10',
  'src/data/solutions-comparison.ts': '2026-12-08',
  'src/data/solutions.tsx': '2026-12-17',
} as const

export const ROUTE_LAST_MODIFIED = {
  '/': '2026-12-17',
  '/about-us': '2026-12-08',
  '/advisors': '2026-12-08',
  '/bankers': '2026-12-08',
  '/blog': '2026-11-24',
  '/calculators/[slug]': '2026-12-17',
  '/compare': '2026-12-17',
  '/compare/[comparison-id]': '2026-12-08',
  '/discover': '2026-12-08',
  '/faq': '2026-12-17',
  '/fundings': '2026-12-08',
  '/glossary': '2027-01-01',
  '/industries': '2026-12-17',
  '/industries/[industry-id]': '2026-12-17',
  '/partners': '2026-09-29',
  '/privacy-policy': '2026-08-31',
  '/sms-terms': '2026-08-31',
  '/solutions': '2026-12-17',
  '/solutions/[solution-id]': '2026-12-17',
  '/solutions/compare': '2026-12-08',
  '/terms-of-service': '2026-12-18',
} as const

export type TrackedDataFile = keyof typeof DATA_LAST_UPDATED
export type TrackedRoute = keyof typeof ROUTE_LAST_MODIFIED

/** ISO date for a tracked data file, or today if it is somehow untracked. */
export function lastUpdated(file: TrackedDataFile): string {
  return DATA_LAST_UPDATED[file]
}

/** ISO date for a tracked route, used as the sitemap <lastmod>. */
export function routeLastModified(route: TrackedRoute): Date {
  return new Date(`${ROUTE_LAST_MODIFIED[route]}T00:00:00Z`)
}
