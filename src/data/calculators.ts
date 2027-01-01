/**
 * SERVE FUNDING - CALCULATOR DATA
 *
 * Copy for the one calculator: how a factor rate works. Educational only: no Serve Funding pricing,
 * no lender offers. The math lives in src/lib/finance-math.ts.
 *
 * `title` gets " | Serve Funding" appended by the page template (keep it <= 53 chars).
 * `excerpt` is the meta description (120-160 chars). Both are checked by scripts/verify-seo.ts.
 */

export interface CalculatorFaq {
  question: string
  answer: string
}

export interface Calculator {
  id: string
  title: string
  excerpt: string
  /** "<Name> Calculator". */
  h1: string
  /** Breadcrumb name. */
  name: string
  /** One answer sentence. */
  answer: string
  howToRead: string[]
  faqs: CalculatorFaq[]
  method: string[]
  relatedSolutions: string[]
}

export const calculators: Calculator[] = [
  {
    id: 'factor-rate-to-apr',
    title: 'Factor Rate to APR Calculator',
    excerpt:
      'Holding a factor-rate offer? Convert the factor rate to an estimated APR and see the cash you receive, the total you repay and the cost per dollar.',
    h1: 'Factor Rate to APR Calculator',
    name: 'Factor Rate to APR Calculator',
    answer: 'A 1.35 factor on $100,000 means repaying $135,000: 35 cents of cost per dollar. How fast you repay sets the yearly rate.',
    howToRead: [
      'Cents per dollar: cost divided by the cash you receive.',
      'Estimated APR: the cost as a yearly rate, like a loan.',
      'In the table, shorter terms and daily payments raise the APR.',
    ],
    faqs: [
      {
        question: 'Is a factor rate the same as an interest rate?',
        answer:
          'No. A factor rate multiplies the amount once; an interest rate is a yearly percentage on the unpaid balance. To compare them, convert the factor rate to an APR.',
      },
      {
        question: 'Why does the same factor rate give different APRs?',
        answer:
          'The factor fixes the cost in dollars, but APR depends on how long you hold the money. Repay faster or in daily pieces and the same cost is a larger yearly rate.',
      },
      {
        question: 'How do I convert a factor rate to APR?',
        answer:
          'Split the total repayment into equal payments, find the rate that makes them worth the cash you received today, then scale it to a year. This calculator does that for you.',
      },
    ],
    method: [
      'APR is the per-payment rate that values your payments at the cash you received, times payments per year. Daily means 252 business days a year, weekly 52, monthly 12.',
      'Each payment is the advance times the factor, divided by the number of payments. An upfront fee cuts the cash received, not the repayment.',
      'Real offers add holdbacks and conditions this tool cannot see. Read the contract.',
    ],
    relatedSolutions: ['working-capital-loans', 'debt-refinance', 'invoice-factoring'],
  },
]

export function getCalculator(id: string): Calculator | undefined {
  return calculators.find(c => c.id === id)
}

export function getCalculatorIds(): string[] {
  return calculators.map(c => c.id)
}
