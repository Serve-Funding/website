/**
 * SERVE FUNDING - CALCULATORS DATA
 *
 * Copy for the /calculators tools. Educational only: no Serve Funding pricing,
 * no typical-rate claims, no lender offers. The math lives in src/lib/finance-math.ts.
 *
 * `title` gets " | Serve Funding" appended by the page template (keep it <= 53 chars).
 * `excerpt` is the meta description (120-160 chars). Both are checked by scripts/verify-seo.ts.
 * Copy budgets (scripts/verify-calculators.ts): answer <= 30 words, how-to-read items <= 14, FAQ answers <= 45.
 */

import { formatMoney, priceOffer } from '@/lib/finance-math'
import { roiCalculators } from '@/data/roi-calculators'
import { ASSUMPTION_METHOD, FEES_METHOD } from '@/lib/roi-models'

export interface CalculatorFaq {
  question: string
  answer: string
}

export interface Calculator {
  id: string
  /** Which hub group it belongs to. */
  group: 'roi' | 'cost'
  title: string
  excerpt: string
  /** "<Name> Calculator". */
  h1: string
  /** The old question, shown as a small subheader under the H1. */
  subhead: string
  /** Hub-tile and breadcrumb name, one-line description. */
  name: string
  blurb: string
  /** One answer sentence, 25 words or fewer. */
  answer: string
  howToRead: string[]
  faqs: CalculatorFaq[]
  method: string[]
  relatedSolutions: string[]
}

const BUSINESS_LOAN = priceOffer({ funding: 100000, apr: 0.09, termMonths: 48, freq: 'monthly' })
const hundreds = (n: number) => formatMoney(Math.round(n / 100) * 100)
const LOAN_ANSWER = BUSINESS_LOAN
  ? `A ${formatMoney(BUSINESS_LOAN.funding)} loan at 9% over four years repays about ${hundreds(BUSINESS_LOAN.payback)}, so about ${hundreds(BUSINESS_LOAN.cost)} is the cost.`
  : ''

const coreCalculators: Calculator[] = [
  {
    id: 'alternative-funding-roi-calculator',
    group: 'roi',
    title: 'Alternative Funding ROI Calculator',
    excerpt:
      'Have a loan or cash advance offer? Set what it costs against the profit it should earn and see the break-even margin you need.',
    h1: 'Alternative Funding ROI Calculator',
    subhead: 'Will the money pay for itself?',
    name: 'Alternative Funding ROI Calculator',
    blurb: 'Set what the money costs against the profit it earns.',
    answer: 'Compare the profit the money earns with what it costs, and see the margin you need to break even.',
    howToRead: [
      'Expected profit: revenue times margin, before financing cost.',
      'Net gain: profit minus the cost of the money.',
      'Break-even margin: the least margin that covers the cost.',
    ],
    faqs: [
      {
        question: 'How do I calculate the ROI of business funding?',
        answer:
          'Multiply the revenue the money brings in by your margin to get profit, then subtract what the money costs. A positive result means it paid for itself.',
      },
      {
        question: 'Which margin should I use?',
        answer:
          'The margin on the revenue this money makes possible: revenue minus the direct cost of delivering it. Leave out overhead you pay either way. If unsure, use the lower figure.',
      },
      {
        question: 'If it pays for itself, should I take it?',
        answer:
          'Not automatically. This tool counts financing cost only, not taxes, other costs, lower sales or what else you could do with the cash. It shows whether the math can work.',
      },
    ],
    method: [
      'Expected profit is revenue times margin. Net gain is that profit minus the cost of the money.',
      'Costs use the same pricing math as the other calculators: an 11% APR loan paid monthly, a 1.25 factor paid weekly and a 1.35 factor paid daily. They are reference structures, not offers.',
      'Break-even margin is cost divided by revenue. Financing cost only: no taxes, other costs or alternatives.',
      ASSUMPTION_METHOD,
      FEES_METHOD,
    ],
    relatedSolutions: ['purchase-order-funding', 'working-capital-loans', 'equipment-leasing'],
  },
  {
    id: 'bank-loan-vs-merchant-cash-advance-calculator',
    group: 'cost',
    title: 'Bank Loan vs Merchant Cash Advance Calculator',
    excerpt:
      'See what the same funding costs at a bank, through Serve and with a traditional merchant cash advance, and why the price moves up when a bank says no.',
    h1: 'Bank Loan vs Merchant Cash Advance Calculator',
    subhead: 'What would you really pay?',
    name: 'Bank Loan vs Merchant Cash Advance Calculator',
    blurb: 'The same money at a bank, through Serve and as a cash advance.',
    answer: 'A bank loan costs the least but needs strong credit. A cash advance costs the most. Serve lenders land in between, closer to the bank.',
    howToRead: [
      'A year: what each option costs per year, so they compare fairly.',
      'To borrow: what you repay beyond the amount you receive.',
      'Terms differ because each product is typically used that way.',
    ],
    faqs: [
      {
        question: 'Why is the rate I am offered higher than a bank rate?',
        answer:
          'Banks price for the safest borrowers. If credit, time in business or collateral falls short, lenders who accept more risk charge more. The higher price is that risk.',
      },
      {
        question: 'Is a cash advance always more expensive than a business loan?',
        answer:
          'Per year, almost always. A cash advance is repaid fast with a fixed fee, so the dollars can look small while the yearly rate is high.',
      },
      {
        question: 'Where do Serve lenders land between a bank and a cash advance?',
        answer:
          'Offers we see from revenue-based lenders usually cost more than a bank and well below a traditional cash advance. Your own offer depends on your business.',
      },
    ],
    method: [
      'Each option uses one typical structure: an 11% APR bank loan over 36 months, a 1.28 factor over 18 months and a 1.35 factor repaid daily over 6 months.',
      'The yearly rate is the estimated APR on the cash received. Cost is what you repay beyond that cash.',
      'These are reference structures, not quotes. Real offers vary with your business.',
    ],
    relatedSolutions: ['working-capital-loans', 'debt-refinance', 'invoice-factoring'],
  },
  {
    id: 'factor-rate-to-apr',
    group: 'cost',
    title: 'Factor Rate to APR Calculator',
    excerpt:
      'Holding a factor-rate offer? Convert the factor rate to an estimated APR and see the cash you receive, the total you repay and the cost per dollar.',
    h1: 'Factor Rate to APR Calculator',
    subhead: 'What does a factor rate really cost per year?',
    name: 'Factor Rate to APR Calculator',
    blurb: 'Turn a factor rate into a yearly rate.',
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
  {
    id: 'total-cost-of-a-loan',
    group: 'cost',
    title: 'Loan Cost Calculator: Total Cost of a Business Loan',
    excerpt:
      'Comparing a business loan offer? See the payment, the total you repay and the interest, laid out the way a mortgage statement would show it.',
    h1: 'Loan Cost Calculator',
    subhead: 'How much does a business loan really cost in total?',
    name: 'Loan Cost Calculator',
    blurb: 'See the payment, total repaid and interest on a term loan.',
    answer: LOAN_ANSWER,
    howToRead: [
      'Total you repay: the payment times the number of payments.',
      'Total interest: what you repay above what you borrowed.',
      'With a fee, the effective rate is on the cash you receive.',
    ],
    faqs: [
      {
        question: 'Does a longer term make a loan cheaper?',
        answer: 'It makes the payment smaller, not the loan cheaper. Interest accrues for longer, so the total you repay rises.',
      },
      {
        question: 'Why is the effective rate higher than the stated rate?',
        answer:
          'A fee reduces the cash you receive, but payments are still based on the full amount. You pay the same rate on money you never held.',
      },
      {
        question: 'How is the monthly payment calculated?',
        answer:
          'With standard amortization: level monthly payments sized to repay the amount at the monthly rate over the term. Each payment covers that month\'s interest first.',
      },
    ],
    method: [
      'Standard level amortization, with the yearly rate divided by 12 each month. Interest is repayment above the amount borrowed.',
      'An upfront fee is shown separately and counted in the cost. The effective rate is measured on the cash you receive.',
      'Real loans add conditions this tool cannot see. Read the contract.',
    ],
    relatedSolutions: ['sba-loans', 'working-capital-loans', 'equipment-leasing'],
  },
  {
    id: 'compare-offers',
    group: 'cost',
    title: 'Funding Offer Comparison Calculator',
    excerpt:
      'Two or three funding offers in hand? Compare them side by side on cash received, total cost, yearly rate and payments, factor rate or APR.',
    h1: 'Offer Comparison Calculator',
    subhead: 'Which funding offer is actually cheaper?',
    name: 'Offer Comparison Calculator',
    blurb: 'Put up to three offers side by side.',
    answer: 'Cheaper depends on what you measure: yearly rate, total dollars or cash today. Enter up to three offers to see all three side by side.',
    howToRead: [
      'Cheapest per year: the lowest estimated APR.',
      'Cheapest in total dollars: the lowest cost of the money.',
      'Badges appear only where offers differ. Speed and terms matter too.',
    ],
    faqs: [
      {
        question: 'Is the lowest APR always the cheapest?',
        answer:
          'Not in dollars. A short offer can have a high APR yet cost fewer dollars than a long, low-APR offer, because you hold the money for less time.',
      },
      {
        question: 'How do I compare a factor rate with an APR?',
        answer:
          'Convert both to the same measure. This tool turns a factor rate into an estimated APR using the term and payment frequency, so the numbers line up.',
      },
      {
        question: 'What else should I compare besides cost?',
        answer:
          'Speed to funding, whether payments are fixed or move with revenue, early repayment, personal guarantees or liens, and how it fits financing you already have.',
      },
    ],
    method: [
      'Each offer is priced on its own. APR is the per-payment rate that values the payments at the cash received, times payments per year.',
      'Daily means 252 business days a year, weekly 52, monthly 12. A badge shows only where offers genuinely differ.',
      'Real offers add fees and conditions this tool cannot see. Read the contract.',
    ],
    relatedSolutions: ['working-capital-loans', 'invoice-factoring', 'asset-based-lending'],
  },
  {
    id: 'invoice-factoring-cost',
    group: 'cost',
    title: 'Invoice Factoring Cost Calculator',
    excerpt:
      'Got an invoice factoring quote? Work out the advance you get today, the fee, the rebate when your customer pays and the yearly cost of the money.',
    h1: 'Invoice Factoring Cost Calculator',
    subhead: 'What does invoice factoring really cost per year?',
    name: 'Invoice Factoring Cost Calculator',
    blurb: 'See the advance, fee, rebate and yearly cost.',
    answer: 'A 1.5% fee per 30 days on a $40,000 invoice is $600 a month, and it grows the longer your customer takes to pay.',
    howToRead: [
      'Advance: the invoice times the advance rate, paid today.',
      'Rebate: what is left after the advance and the fee.',
      'Annualized cost: the fee as a yearly rate on the advance.',
    ],
    faqs: [
      {
        question: 'How is invoice factoring priced?',
        answer:
          'Often a fee for each 30 days an invoice stays open, charged on the invoice amount, plus an advance rate. Confirm whether fees are flat, tiered or accrue daily.',
      },
      {
        question: 'Why is the annualized cost so much higher than the fee?',
        answer:
          'The fee is charged on the whole invoice but you received only part of it, over a short stretch. Restated as a yearly rate on the advance, it looks large.',
      },
      {
        question: 'What is the rebate?',
        answer:
          'The reserve. A factor advances part of the invoice and holds the rest back. When your customer pays, it keeps its fee and sends you the remainder.',
      },
    ],
    method: [
      'The advance is the invoice times the advance rate. The fee is the invoice times the fee rate per 30 days, scaled by days open divided by 30. The rebate is what remains.',
      'Annualized cost is the fee divided by the advance, scaled from the days open to 365. It is simple, not compounded.',
      'Real agreements add processing fees, minimums and recourse terms this tool cannot see. Read the agreement.',
    ],
    relatedSolutions: ['asset-based-lending', 'purchase-order-funding', 'working-capital-loans'],
  },
]

export const calculators: Calculator[] = [coreCalculators[0], ...roiCalculators, ...coreCalculators.slice(1)]

export function getCalculator(id: string): Calculator | undefined {
  return calculators.find(c => c.id === id)
}

export function getCalculatorIds(): string[] {
  return calculators.map(c => c.id)
}
