/**
 * SERVE FUNDING - CALCULATORS DATA
 *
 * Copy for the /calculators tools. Educational only: no Serve Funding pricing,
 * no typical-rate claims, no lender offers. The math lives in src/lib/finance-math.ts.
 *
 * `title` gets " | Serve Funding" appended by the page template (keep it <= 53 chars).
 * `excerpt` is the meta description (120-160 chars). Both are checked by scripts/verify-seo.ts.
 */

import { formatMoney, mortgageSentence, priceOffer } from '@/lib/finance-math'

export interface CalculatorFaq {
  question: string
  answer: string
}

export interface Calculator {
  id: string
  title: string
  excerpt: string
  /** Question-style H1. */
  h1: string
  /** Hub-card name and one-line description. */
  name: string
  blurb: string
  /** Answer-first paragraph, 40-75 words. */
  answer: string
  howToRead: string[]
  faqs: CalculatorFaq[]
  method: string[]
  relatedSolutions: string[]
}

const COMMON_METHOD = [
  'APR here is an annualized rate on the money you actually receive, assuming level payments. It is the per-payment rate that makes your payments worth the cash you received, multiplied by payments per year.',
  'Daily payments assume 252 business days a year, weekly 52 and monthly 12. The number of payments is the term in months times those payments per year, divided by 12.',
  'Real offers include fees, holdbacks, minimum payments, prepayment terms and other conditions this tool cannot see. Read the contract itself.',
  'This is an estimate for education. It is not an offer, a quote or financial advice.',
]

const BUSINESS_LOAN = priceOffer({ funding: 100000, apr: 0.09, termMonths: 48, freq: 'monthly' })
const hundreds = (n: number) => formatMoney(Math.round(n / 100) * 100)
const LOAN_CAPSULE = BUSINESS_LOAN
  ? `${mortgageSentence()} A business loan works the same way: ${formatMoney(BUSINESS_LOAN.funding)} at 9% over four years repays about ${hundreds(BUSINESS_LOAN.payback)}, so about ${hundreds(BUSINESS_LOAN.cost)} is the cost. A longer term lowers the payment but raises the total.`
  : ''

export const calculators: Calculator[] = [
  {
    id: 'will-the-money-pay-for-itself',
    title: 'Will the Money Pay for Itself? Calculator',
    excerpt:
      'Will a loan or cash advance pay for itself? Set what the money costs against the profit it earns and see the margin you need to break even.',
    h1: 'Will the money pay for itself?',
    name: 'Will the Money Pay for Itself?',
    blurb: 'Set what the money costs against the profit it earns, and see the margin you need to break even.',
    answer:
      'Before you take money, compare two numbers: what it costs and what it earns. If financing costs $25,000 and the order only earns $15,000, taking it loses money. This calculator prices the same amount and term under three common structures, shows the margin you need to break even, and lets you test slower sales or a late-paying customer.',
    howToRead: [
      'Expected profit is the revenue the money unlocks times your margin, before any financing cost.',
      'Cost of the money is what the same amount and term would cost under each structure. Net gain is the profit minus that cost.',
      'Break-even margin is the least margin you need for the money to pay for itself. If your real margin is close to it, a small slip erases the gain.',
      'The bars set profit beside cost on one scale. Where the cost bar is the longer one, the money loses.',
      'Use "What if it goes wrong?" to test lower revenue or a late-paying customer before you decide.',
    ],
    faqs: [
      {
        question: 'Which margin should I use?',
        answer:
          'Use the margin on the revenue this money makes possible. Gross margin is revenue minus the direct cost of delivering it. If other costs rise with that revenue, such as commissions or shipping, use contribution margin instead. Leave out overhead you pay whether or not you take the money. If you are unsure, use the lower figure.',
      },
      {
        question: 'What does break-even margin mean?',
        answer:
          'It is the margin at which the profit exactly covers the cost of the money: the cost divided by the revenue the money unlocks. Below it, the money costs more than it earns. The closer your real margin is to it, the less room you have for a delay or a smaller order.',
      },
      {
        question: 'Why does the same amount cost so differently across structures?',
        answer:
          'A term loan charges interest on a balance that shrinks as you repay. A factor-rate product charges a fixed multiple of the amount, however fast you repay. So the same dollars over the same months can cost very different amounts, which is why the tool prices all three.',
      },
      {
        question: 'If the money pays for itself, should I take it?',
        answer:
          'Not automatically. This tool counts financing cost only. It ignores taxes, other costs, the risk that sales come in lower, and what else you could do with the cash, such as a smaller amount or waiting. It tells you whether the math can work, not whether to do it.',
      },
    ],
    method: [
      'Expected profit is the revenue the money unlocks times your margin. Net gain is that profit minus the cost of the money.',
      'Cost of the money uses the same pricing math as the other calculators, on your amount and term: a bank-style term loan at 11% APR paid monthly, a revenue-based loan at a 1.25 factor paid weekly, and a cash advance at a 1.35 factor paid daily. These are reference structures for learning. They are not offers, quotes or anyone\'s pricing.',
      'Break-even margin is the cost of the money divided by the revenue the money unlocks.',
      'A verdict says pays for itself with room to spare when profit is at least twice the cost, pays for itself with a thinner cushion when it is at least 1.25 times the cost, barely pays for itself when it just covers it, and costs more than it earns when it does not.',
      'Cost of money here is financing cost only. It ignores taxes, other costs and what else you could do with the cash.',
      'This is an estimate for education. It is not an offer, a quote or financial advice.',
    ],
    relatedSolutions: ['purchase-order-funding', 'working-capital-loans', 'equipment-leasing'],
  },
  {
    id: 'factor-rate-to-apr',
    title: 'Factor Rate to APR Calculator',
    excerpt:
      'Convert a factor rate to an estimated APR. See the cash you receive, the total you repay and the cost in cents per dollar for a merchant cash advance.',
    h1: 'What does a factor rate really cost per year?',
    name: 'Factor Rate to APR Calculator',
    blurb: 'Turn a factor rate into a yearly rate and see what a merchant cash advance costs in dollars and cents.',
    answer:
      'A factor rate is a multiplier, not a yearly interest rate. A 1.35 factor on $100,000 means you repay $135,000, so the money costs 35 cents for every dollar. Whether that is cheap or expensive depends on how fast you repay it. Daily payments shrink the money you actually hold, so the same factor can be a very high yearly rate. This calculator shows both.',
    howToRead: [
      'Cash you receive is the advance minus any upfront fee. It can be less than the headline amount.',
      'Cost of the money is everything you repay beyond that cash. Cents per dollar is that cost divided by the cash you receive.',
      'Estimated APR puts the cost on a yearly footing, so you can set it beside a loan quoted as an interest rate.',
      'The payment line is what leaves your account each day, week or month. If you add monthly revenue, you also see what share of it the payments take.',
      'In the table, look across a row and down a column. Same factor, but a shorter term or more frequent payments push the yearly rate up.',
    ],
    faqs: [
      {
        question: 'Is a factor rate the same as an interest rate?',
        answer:
          'No. A factor rate is a multiplier applied once to the amount advanced, so total repayment is the advance times the factor. An interest rate is a yearly percentage charged on the unpaid balance. To compare the two you convert the factor rate to an APR, and that depends on how long you take to repay and how often you pay.',
      },
      {
        question: 'Why does the same factor rate give different APRs?',
        answer:
          'Because the APR depends on how long you hold the money. The dollars of cost are fixed by the factor. If you repay quickly, or in small daily pieces, you hold less money for less time, so the same cost is a larger share of the money you actually used. The table on this page shows it with your own numbers.',
      },
      {
        question: 'What do upfront fees do to the cost?',
        answer:
          'A fee taken out of the advance means you receive less cash but still repay on the full amount. The cost of the money stays the same or grows while the cash you hold shrinks, so both the cents per dollar and the APR go up.',
      },
      {
        question: 'How much of my revenue can payments safely take?',
        answer:
          'There is no universal line. Payments are a fixed claim on revenue that arrives unevenly, so the higher the share, the less room a slow month leaves. The compare tool flags payments above 25% of monthly revenue as a prompt to look closer. That is a rule of thumb used here, not a lender standard.',
      },
    ],
    method: [
      ...COMMON_METHOD,
      'For a factor-rate advance, each payment is the advance times the factor, divided by the number of payments. An upfront fee reduces the cash received but not the amount repaid.',
    ],
    relatedSolutions: ['working-capital-loans', 'debt-refinance', 'invoice-factoring'],
  },
  {
    id: 'total-cost-of-a-loan',
    title: 'Total Cost of a Business Loan Calculator',
    excerpt:
      'See what a business loan really costs: the payment, the total you repay and the interest, shown the way a mortgage statement would show it.',
    h1: 'How much does a business loan really cost in total?',
    name: 'Total Cost of a Loan Calculator',
    blurb: 'See the payment, the total repaid and the interest on a term loan, laid out like a mortgage statement.',
    answer: LOAN_CAPSULE,
    howToRead: [
      'Monthly payment is the level amount you pay each month for the whole term.',
      'Total you repay is the payment times the number of payments.',
      'Total interest is the repayment above the amount you borrowed.',
      'The bar splits everything you repay into the money you received and what the borrowing costs.',
      'If you add an upfront fee, the effective yearly rate shows what the loan costs on the cash you actually receive.',
    ],
    faqs: [
      {
        question: 'What is the difference between interest and total cost?',
        answer:
          'Interest is what the lender charges for the balance outstanding. Total cost also counts fees taken from the loan. The bar and the sentence on this page use total cost, which is everything you repay beyond the cash you received.',
      },
      {
        question: 'Why is the effective rate higher than the stated rate when there is a fee?',
        answer:
          'A fee taken out of the loan reduces the cash you receive, but your payments are still based on the full amount. You are paying the same rate on money you never held, so the rate on the cash you actually received is higher than the quoted one.',
      },
      {
        question: 'Does a longer term make a loan cheaper?',
        answer:
          'It makes the payment smaller, not the loan cheaper. A longer term means interest accrues for longer, so the total you repay rises. Whether the lower payment is worth that depends on your cash flow.',
      },
      {
        question: 'How is the monthly payment calculated?',
        answer:
          'With the standard amortization formula: level monthly payments sized so that, at the monthly rate, they exactly repay the amount borrowed over the term. Each payment covers that month\'s interest first, and the rest reduces the balance.',
      },
    ],
    method: [
      ...COMMON_METHOD,
      'The payment uses standard level amortization with monthly compounding of the yearly rate divided by 12. Interest here is repayment above the amount borrowed. An upfront fee is shown separately and included in the cost.',
    ],
    relatedSolutions: ['sba-loans', 'working-capital-loans', 'equipment-leasing'],
  },
  {
    id: 'compare-offers',
    title: 'Funding Offer Comparison Calculator',
    excerpt:
      'Compare up to three funding offers side by side, whether priced as a factor rate or an APR, on cash received, total cost, yearly rate and payments.',
    h1: 'Which funding offer is actually cheaper?',
    name: 'Compare Funding Offers',
    blurb: 'Put up to three offers side by side, priced as a factor rate or an APR, and see which is cheaper and how.',
    answer:
      'Cheaper depends on what you measure. One offer can have the lowest yearly rate while another costs the fewest dollars, and a third puts the most cash in your account today. This tool prices up to three offers the same way, whether each is quoted as a factor rate or an APR, and flags payments that take a large share of your revenue.',
    howToRead: [
      'Cheapest per year is the lowest estimated APR. It favors offers that keep money outstanding longer.',
      'Cheapest in total dollars is the lowest cost of the money. It can point to a different offer than the yearly rate does.',
      'Most cash today is the largest amount received after any upfront fee.',
      'A badge appears only on a measure where your offers genuinely differ, and it is not a recommendation. Speed, payment structure and repayment terms matter too.',
      'A warning appears when payments take more than 25% of the monthly revenue you entered. That threshold is a rule of thumb, not a lender standard.',
    ],
    faqs: [
      {
        question: 'Is the offer with the lowest APR always the cheapest?',
        answer:
          'Not in dollars. APR measures cost per year on the money you hold. A short offer can have a high APR yet cost fewer dollars than a long offer with a low APR, because you hold the money for less time. Look at the yearly rate and the total dollars together.',
      },
      {
        question: 'How do I compare a factor rate with an APR?',
        answer:
          'Convert both to the same measure. This tool turns a factor rate into an estimated APR using the term and how often you pay, and prices an APR offer the same way, so the numbers line up. Total dollars repaid is the other common ground.',
      },
      {
        question: 'What does the share of revenue tell me?',
        answer:
          'It shows how much of your monthly revenue goes to payments. A high share leaves less room for slow months, payroll and surprises. It does not tell you whether the offer is a good one, only whether your cash flow can carry it.',
      },
      {
        question: 'What else should I compare besides cost?',
        answer:
          'Speed to funding, whether payments are fixed or move with revenue, whether you can repay early and what that saves, any personal guarantee or lien on assets, and how the offer interacts with financing you already have. None of these show up in a rate.',
      },
    ],
    method: [
      ...COMMON_METHOD,
      'Each offer is priced independently. Cheapest per year compares estimated APR, cheapest in total dollars compares repayment minus cash received, and most cash today compares cash received. A badge appears only for a measure where the offers genuinely differ.',
    ],
    relatedSolutions: ['working-capital-loans', 'invoice-factoring', 'asset-based-lending'],
  },
  {
    id: 'invoice-factoring-cost',
    title: 'Invoice Factoring Cost Calculator',
    excerpt:
      'Work out what invoice factoring costs: the advance you get today, the fee, the rebate when your customer pays, and the annualized cost of the money.',
    h1: 'What does invoice factoring really cost per year?',
    name: 'Invoice Factoring Cost Calculator',
    blurb: 'See the advance, the fee, the rebate and the yearly cost of factoring an invoice.',
    answer:
      'Factoring fees look small because they are quoted per 30 days on the invoice. A 2% fee on a $40,000 invoice is $800 a month, but you only received the advance, and the longer your customer takes to pay the more fees accrue. This calculator shows the advance, the fee, the rebate and the yearly cost on the money you actually receive.',
    howToRead: [
      'Advance today is the invoice times the advance rate. It is the cash you get up front.',
      'Fee is the fee rate per 30 days, applied to the invoice and scaled to the days your customer takes to pay.',
      'Rebate is what is left of the invoice after the advance and the fee. It comes back to you when your customer pays.',
      'Annualized cost restates the fee as a yearly rate on the advance, so you can set it beside a loan quoted as an APR.',
      'Change the days until your customer pays and watch the fee move. Slow payers cost more.',
    ],
    faqs: [
      {
        question: 'How is invoice factoring priced?',
        answer:
          'Often as a fee for each 30 days an invoice stays open, charged on the invoice amount, alongside an advance rate that sets how much cash you get up front. Providers structure it differently, so confirm whether fees are flat, tiered or accrue by the day.',
      },
      {
        question: 'Why is the annualized cost so much higher than the fee?',
        answer:
          'The fee is charged on the whole invoice but you only received part of it, and it covers a short stretch of days. Restating a short-period fee on a partial advance as a yearly rate makes the number look large. It is the same cost, just measured the way loans are.',
      },
      {
        question: 'What is the rebate?',
        answer:
          'The reserve. A factor advances part of the invoice and holds the rest back. When your customer pays, it keeps its fee and sends you what remains, which is the rebate.',
      },
      {
        question: 'Does a slow-paying customer raise the cost?',
        answer:
          'Yes, when the fee accrues per 30 days. Each extra stretch the invoice stays open adds fees, so the same invoice costs more if your customer pays in 60 days than in 30.',
      },
    ],
    method: [
      'The advance is the invoice times the advance rate. The fee is the invoice times the fee rate per 30 days, scaled by days outstanding divided by 30. The rebate is the invoice minus the advance minus the fee.',
      'Annualized cost is the fee divided by the advance, scaled from the days outstanding to 365 days. It is a simple annualization, not compounded.',
      'Real factoring agreements can add processing fees, minimums, tiered rates and recourse terms this tool cannot see. Read the agreement itself.',
      'This is an estimate for education. It is not an offer, a quote or financial advice.',
    ],
    relatedSolutions: ['asset-based-lending', 'purchase-order-funding', 'working-capital-loans'],
  },
]

export function getCalculator(id: string): Calculator | undefined {
  return calculators.find(c => c.id === id)
}

export function getCalculatorIds(): string[] {
  return calculators.map(c => c.id)
}
