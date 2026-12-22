/**
 * Fails the build when a fact is spelled a way we have standardised away from.
 * Registry below: add a rule only for a fact that already reads one way everywhere.
 * Open (unresolved) conflicts live in docs/numeric-conflicts-for-michael.md.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();

// Form option values are data keys matched elsewhere; the generated file is not prose.
const SKIP = [
  /src\/data\/last-updated\.generated\.ts$/,
  /src\/data\/form-questions\.ts$/,
  /src\/app\/discover\/page\.tsx$/,
  /src\/hooks\/useDealInquiryForm\.ts$/,
];

interface Rule {
  fact: string;
  bad: RegExp;
  use: string;
}

// Everything except the bare en dash: "-", " - ", " – ", "–  ", " to ", "hrs".
const OFF_SEP = "(?: to |-| - | – | –|– )";

const durations: Array<[number, number, string]> = [
  [24, 48, "hours"],
  [24, 72, "hours"],
  [2, 10, "(?:business days|days)"],
  [10, 20, "(?:business days|days)"],
  [2, 3, "weeks"],
  [4, 8, "weeks"],
  [6, 8, "weeks"],
  [1, 3, "(?:business days|days)"],
];

const RULES: Rule[] = [
  { fact: "dollar amounts in millions", bad: /\$\d+(?:\.\d+)?M\b/g, use: "MM (e.g. $25MM, $10MM+), as in company-info.ts" },
  { fact: "dollar range, spaced", bad: /\$\d[\d.]*(?:K|MM)\+? - \$\d/g, use: "a spaced en dash: $250K – $25MM" },
  { fact: "percent range", bad: /\d(?:\.\d+)?%-\d/g, use: "an en dash with % on both ends: 75%–95%" },
  { fact: "percent range, spaced", bad: /\d(?:\.\d+)?% – \d/g, use: "no spaces: 75%–95%" },
  { fact: "RBF monthly cost", bad: /(?<![\d.])1\.25(?:-|–| to |% to )4%/g, use: "1.25%–4%" },
  { fact: "factoring advance rate", bad: /(?<![\d.])75(?:-|–|% to | to )95%/g, use: "75%–95%" },
  { fact: "RBF sizing", bad: /(?<![\d.])10(?:-|–|% to | to )15%/g, use: "10%–15%" },
  { fact: "PO pricing (Mike, product-explanations.md)", bad: /1\.5%–3% per 30 days|(?<![\d.])2–3% per 30 days/g, use: "2%–3% per 30 days" },
  { fact: "ABL advance on receivables (Mike-verified 80%–85%)", bad: /70%–90% (?:advance|of accounts receivable|on unpaid)/g, use: "80%–85% of eligible receivables" },
  ...durations.map(([a, b, unit]): Rule => ({
    fact: `${a}–${b} duration`,
    bad: new RegExp(`(?<![\\d.$])${a}${OFF_SEP}${b} ${unit === "hours" ? "(?:hours|hrs)" : unit}(?![\\w])|(?<![\\d.$])${a}–${b} hrs`, "g"),
    use: `${a}–${b} (en dash, no spaces; "hours" not "hrs")`,
  })),
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = [
  ...walk(join(ROOT, "src")).filter((f) => /\.(ts|tsx)$/.test(f)),
  ...walk(join(ROOT, "posts")).filter((f) => f.endsWith(".mdoc")),
  join(ROOT, "public/llms.txt"),
].filter((f) => !SKIP.some((r) => r.test(f)));

const failures: string[] = [];
for (const file of files) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    for (const rule of RULES) {
      for (const m of line.matchAll(rule.bad)) {
        failures.push(`${relative(ROOT, file)}:${i + 1}  ${rule.fact}: found "${m[0]}", write ${rule.use}`);
      }
    }
  });
}

const llms = readFileSync(join(ROOT, "public/llms.txt"), "utf8");
for (const needle of ["$250K to $100MM", "100+", "15+ years"]) {
  if (!llms.includes(needle)) failures.push(`public/llms.txt:1  proof point missing: "${needle}" (src/data/company-info.ts)`);
}

if (failures.length) {
  console.error(`verify-numeric-consistency: ${failures.length} problem(s)\n`);
  for (const f of failures) console.error("  " + f);
  console.error("\nOpen decisions are tracked in docs/numeric-conflicts-for-michael.md; only aligned facts are enforced here.");
  process.exit(1);
}
console.log(`verify-numeric-consistency: ${files.length} files, ${RULES.length} rules, OK`);
