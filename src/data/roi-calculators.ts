/**
 * SERVE FUNDING - PER-PRODUCT ROI CALCULATORS
 *
 * One config per product, one shared component (src/components/calculators/product-roi-calculator.tsx).
 * Educational only: no Serve Funding pricing, no lender offers. The cost models live in
 * src/lib/roi-models.ts; typical bands live in src/data/calculator-ranges.ts.
 *
 * `title` gets " | Serve Funding" appended by the page template (keep it <= 53 chars).
 * `excerpt` is the meta description (120-160 chars). Both are read by scripts/verify-seo.ts.
 * Copy budgets (scripts/verify-calculators.ts): answer <= 25 words, how-to-read items <= 14, FAQ answers <= 35.
 * The first situation is the page's starting point: it supplies every field's default.
 */

import type { Calculator } from '@/data/calculators'
import { FACTORING_TYPICAL, FEE_FIELD } from '@/data/calculator-ranges'
import { formatMoney } from '@/lib/finance-math'
import {
  ASSUMPTION_METHOD,
  FEES_METHOD,
  MODELS,
  type RoiField,
  type RoiNumberField,
  type RoiOutcome,
  type RoiScenario,
  type RoiSelectField,
  type RoiSituation,
  type RoiSlug,
} from '@/lib/roi-models'

export interface RoiCalculator extends Calculator {
  id: RoiSlug
  /** Name used in the one-line summary that travels with a lead. */
  summaryName: string
  /** The product as a phrase, for "Calculate the ROI of <product>". */
  product: string
  /** The solution page this calculator belongs to. */
  solutionId: string
  fields: RoiField[]
  situations: RoiSituation[]
  scenarios: RoiScenario[]
  /** The stress options that still make sense with no return to count. */
  costScenarios: RoiScenario[]
  profitLabel: string
  netLabel: string
  /** Two short sentences, computed from the starting numbers. */
  example: (o: RoiOutcome, d: Record<string, string>) => [string, string]
}

const AMOUNT = { min: 1, max: 1e10 }

function money(id: string, param: string, label: string, group: RoiNumberField['group'], extra: Partial<RoiNumberField> = {}): RoiNumberField {
  return { kind: 'number', id, param, label, group, prefix: '$', ...AMOUNT, default: '', ...extra }
}

function percent(id: string, param: string, label: string, group: RoiNumberField['group'], extra: Partial<RoiNumberField> = {}): RoiNumberField {
  return { kind: 'number', id, param, label, group, suffix: '%', min: 0, max: 100, default: '', ...extra }
}

function plainNumber(id: string, param: string, label: string, group: RoiNumberField['group'], min: number, max: number, extra: Partial<RoiNumberField> = {}): RoiNumberField {
  return { kind: 'number', id, param, label, group, min, max, default: '', ...extra }
}

const revenueField = (label: string, extra: Partial<RoiNumberField> = {}) =>
  money('revenue', 'revenue', label, 'numbers', { range: 'payoffRevenue', returnOnly: true, ...extra })

const marginField = (label = 'Margin on that revenue') =>
  percent('margin', 'margin', label, 'numbers', { range: 'payoffMargin', hint: 'Revenue minus direct costs.', returnOnly: true })

const feeField = (extra: Partial<RoiNumberField> = {}) =>
  percent('fee', 'fee', FEE_FIELD.label, 'deal', { optional: true, max: 30, hint: FEE_FIELD.caption, ...extra })

const LOWER_REVENUE: RoiScenario = { id: 'lower', label: 'Revenue 20% lower', scale: { revenue: 0.8 } }
const LOWER_MARGIN: RoiScenario = { id: 'margin', label: 'Margin 5 points lower', add: { margin: -5 } }
const PLANNED: RoiScenario = { id: 'planned', label: 'As planned' }

function sit(id: string, label: string, description: string, values: Record<string, string>): RoiSituation {
  return { id, label, description, mode: 'return', values }
}

/** A must-pay need: payroll, a tax bill, a repair. Only the cost of the money is shown. */
function costSit(id: string, label: string, description: string, values: Record<string, string>, protects = ''): RoiSituation {
  return { id, label, description, mode: 'cost-only', protects, values }
}

function define(config: Omit<RoiCalculator, 'fields' | 'costScenarios'> & { fields: RoiField[]; costScenarios?: RoiScenario[] }): RoiCalculator {
  const start = config.situations[0].values
  const firstReturn = config.situations.find(s => s.mode === 'return')?.values ?? {}
  const fields = config.fields.map(f => {
    const own = start[f.id]
    const fallback = f.kind === 'number' && f.returnOnly && !own ? firstReturn[f.id] : undefined
    return { ...f, default: own || fallback || f.default }
  })
  const blank = Object.fromEntries(fields.filter(f => f.kind === 'number').map(f => [f.id, '']))
  return {
    ...config,
    fields,
    situations: config.situations.map(s => ({ ...s, values: { ...blank, ...s.values } })),
    costScenarios: config.costScenarios ?? [PLANNED],
    method: [...config.method, ASSUMPTION_METHOD, FEES_METHOD],
  }
}

/** The starting values plus the first return situation: what the worked example and the return-mode checks run on. */
export function exampleValues(c: RoiCalculator): Record<string, string> {
  const start = Object.fromEntries(c.fields.map(f => [f.id, f.default]))
  return { ...start, ...(c.situations.find(s => s.mode === 'return')?.values ?? {}) }
}

const money0 = (s: string) => formatMoney(Number(s))
const detail = (o: RoiOutcome, label: string) => o.details.find(d => d.label === label)?.value ?? ''

const netPhrase = (o: RoiOutcome) => (o.netGain < 0 ? `loses ${formatMoney(-o.netGain)}` : `leaves a net gain of ${formatMoney(o.netGain)}`)

export const roiCalculators: RoiCalculator[] = [
  define({
    id: 'merchant-cash-advance-roi-calculator',
    group: 'roi',
    title: 'Merchant Cash Advance ROI Calculator: Worth It?',
    excerpt:
      'Got a merchant cash advance offer? Enter the factor rate, the term and what the money earns to see its true cost and whether it pays for itself.',
    h1: 'Merchant Cash Advance ROI Calculator',
    subhead: 'Will a merchant cash advance pay for itself?',
    name: 'Merchant Cash Advance ROI Calculator',
    blurb: 'Factor rate, daily payments and the profit the cash earns.',
    answer: 'A merchant cash advance pays off only if the profit it earns beats its cost; at a 1.35 factor, every dollar costs 35 cents.',
    howToRead: [
      'Cost of the money: everything you repay beyond the cash you receive.',
      'Net gain: the profit the cash earns, minus that cost.',
      'Break-even margin: the least margin that still covers the cost.',
    ],
    faqs: [
      {
        question: 'How do you calculate the ROI of a merchant cash advance?',
        answer:
          'Subtract the advance cost, the amount you repay less the cash you receive, from the profit the cash earns. A positive result means it paid for itself.',
      },
      {
        question: 'Is a 1.35 factor rate expensive?',
        answer:
          'It costs 35 cents per dollar. Repaid daily over six months, that is a high yearly rate, so it makes sense only when the cash clearly earns more.',
      },
      {
        question: 'What if my sales fall while I am repaying?',
        answer:
          'The total you owe is set by the factor, so a slow stretch does not make it cheaper. Test it with the "What if it goes wrong?" box.',
      },
    ],
    method: [
      'Cost is the factor times the advance, less the cash you receive after any upfront fee. Payments are daily, 252 business days a year.',
      'Expected profit is revenue times margin. Net gain is that profit minus the cost.',
      'Financing cost only. Real offers add holdbacks and conditions. Read the contract.',
    ],
    relatedSolutions: ['working-capital-loans', 'debt-refinance', 'invoice-factoring'],
    summaryName: 'Merchant Cash Advance ROI',
    product: 'a merchant cash advance',
    solutionId: 'working-capital-loans',
    profitLabel: 'Expected profit',
    netLabel: 'Net gain after the cost of the money',
    scenarios: [PLANNED, LOWER_REVENUE, LOWER_MARGIN],
    fields: [
      money('amount', 'amount', 'Advance you receive', 'numbers'),
      revenueField('Revenue this advance brings in'),
      marginField(),
      plainNumber('factor', 'factor', 'Factor rate', 'deal', 1, 2.5, { range: 'factor' }),
      plainNumber('months', 'months', 'Term in months', 'deal', 1, 120, { range: 'mcaTerm' }),
      feeField({ range: 'fee' }),
    ],
    situations: [
      costSit('refinance', 'Refinance advances', 'A business replaces several short-term advances with one new financing.', {
        amount: '300000', factor: '1.30', months: '6',
      }),
      costSit('payroll-gap', 'Payroll gap', 'A business covers payroll until a big customer finally pays.', {
        amount: '60000', factor: '1.30', months: '4',
      }, '60000'),
      costSit('tax-bill', 'Tax bill', 'An owner pays a tax bill with a short deadline.', {
        amount: '40000', factor: '1.30', months: '4',
      }, '40000'),
      costSit('repair', 'Repair or breakdown', 'A broken machine or vehicle must be fixed to keep working.', {
        amount: '35000', factor: '1.30', months: '4',
      }, '35000'),
      sit('inventory', 'Seasonal stock', 'A retailer buys inventory ahead of its busy season.', {
        amount: '50000', revenue: '90000', margin: '20', factor: '1.30', months: '5', fee: '',
      }),
      sit('big-order', 'A big order', 'A manufacturer buys materials for a large order before the customer pays.', {
        amount: '100000', revenue: '250000', margin: '20', factor: '1.35', months: '6', fee: '',
      }),
    ],
    example: (o, d) => [
      `A ${money0(d.amount)} advance at a ${d.factor} factor over ${d.months} months, funding ${money0(d.revenue)} of revenue at ${d.margin}% margin, earns about ${formatMoney(o.profit)}.`,
      `The advance costs ${formatMoney(o.cost)}, about ${detail(o, 'Estimated APR')} a year, so it ${netPhrase(o)}.`,
    ],
  }),

  define({
    id: 'revenue-based-financing-roi-calculator',
    group: 'roi',
    title: 'Revenue-Based Financing ROI Calculator: Worth It?',
    excerpt:
      'Weighing a revenue-based financing offer? Enter the factor, the payment schedule and the revenue it should bring in to see its cost and whether it pays.',
    h1: 'Revenue-Based Financing ROI Calculator',
    subhead: 'Will revenue-based financing pay for itself?',
    name: 'Revenue-Based Financing ROI Calculator',
    blurb: 'Factor rate, weekly or monthly payments and the revenue it earns.',
    answer: 'Revenue-based financing pays off when the profit it funds exceeds the repayment above what you received, and a factor rate fixes that cost upfront.',
    howToRead: [
      'Cost of the money: total repaid minus the cash you receive.',
      'Payment: what leaves your account each week or month.',
      'Net gain: profit from the new revenue, minus the cost.',
    ],
    faqs: [
      {
        question: 'How is revenue-based financing priced?',
        answer:
          'Usually a factor rate multiplied once by the amount. The total is set up front, so a longer term lowers the yearly rate but not the dollars.',
      },
      {
        question: 'Is revenue-based financing cheaper than a merchant cash advance?',
        answer:
          'Often, because the factor is usually lower and payments are less frequent. Run both offers through the calculators and compare total dollars and the yearly rate.',
      },
      {
        question: 'What revenue should I enter for revenue-based financing?',
        answer:
          'Only the new revenue this money makes possible over the term, not your whole business. Use the margin on that revenue, after direct costs.',
      },
    ],
    method: [
      'Cost is the factor times the amount, less the cash received. Weekly payments use 52 a year, monthly payments 12.',
      'Expected profit is revenue times margin. Net gain is that profit minus the cost.',
      'Financing cost only. Real offers add fees and conditions. Read the contract.',
    ],
    relatedSolutions: ['working-capital-loans', 'invoice-factoring', 'asset-based-lending'],
    summaryName: 'Revenue-Based Financing ROI',
    product: 'revenue-based financing',
    solutionId: 'working-capital-loans',
    profitLabel: 'Expected profit',
    netLabel: 'Net gain after the cost of the money',
    scenarios: [PLANNED, LOWER_REVENUE, LOWER_MARGIN],
    fields: [
      money('amount', 'amount', 'Financing you receive', 'numbers'),
      revenueField('Revenue this money brings in'),
      marginField(),
      plainNumber('factor', 'factor', 'Factor rate', 'deal', 1, 2.5, { range: 'factor' }),
      plainNumber('months', 'months', 'Term in months', 'deal', 1, 120, { range: 'rbfTerm' }),
      {
        kind: 'select',
        id: 'freq',
        param: 'freq',
        label: 'How often you repay',
        group: 'deal',
        options: [
          { value: 'weekly', label: 'Weekly' },
          { value: 'monthly', label: 'Monthly' },
        ],
        default: 'weekly',
      } satisfies RoiSelectField,
      feeField(),
    ],
    situations: [
      sit('growth', 'Growth push', 'A business hires staff or opens a second location to grow sales.', {
        amount: '300000', revenue: '600000', margin: '20', factor: '1.28', months: '15', freq: 'weekly',
      }),
      costSit('refinance', 'Replace costlier debt', 'A business replaces short-term advances or a maturing loan with one payment.', {
        amount: '300000', factor: '1.28', months: '15', freq: 'weekly',
      }),
      costSit('bridge', 'Bridge to event', 'A business bridges to a closing, sale, funding round or contract payment.', {
        amount: '400000', factor: '1.25', months: '6', freq: 'weekly',
      }),
      sit('inventory', 'Seasonal stock', 'A retailer stocks up before its season, then sells through.', {
        amount: '150000', revenue: '200000', margin: '20', factor: '1.22', months: '9', freq: 'weekly',
      }),
      costSit('tax-bill', 'Tax bill', 'An owner pays a tax bill with a short deadline.', {
        amount: '100000', factor: '1.25', months: '12', freq: 'weekly',
      }, '100000'),
      costSit('payroll-gap', 'Payroll gap', 'A business covers payroll while a big customer pays late.', {
        amount: '60000', factor: '1.25', months: '6', freq: 'monthly',
      }, '60000'),
    ],
    example: (o, d) => [
      `A ${money0(d.amount)} financing at a ${d.factor} factor, repaid ${d.freq} over ${d.months} months and funding ${money0(d.revenue)} of revenue at ${d.margin}% margin, earns about ${formatMoney(o.profit)}.`,
      `It costs ${formatMoney(o.cost)} to borrow, so it ${netPhrase(o)}.`,
    ],
  }),

  define({
    id: 'invoice-factoring-roi-calculator',
    group: 'roi',
    title: 'Invoice Factoring ROI Calculator: Worth It?',
    excerpt:
      'Considering invoice factoring? Enter the invoice, the advance rate and days to pay to see the fee, then whether the work the early cash unlocks covers it.',
    h1: 'Invoice Factoring ROI Calculator',
    subhead: 'Will invoice factoring pay for itself?',
    name: 'Invoice Factoring ROI Calculator',
    blurb: 'The fee against the work the early cash lets you take on.',
    answer: 'Factoring pays off when profit on the extra work early cash lets you take on exceeds the fee, which grows the longer your customer waits.',
    typical: FACTORING_TYPICAL,
    howToRead: [
      'Fee: what the factor keeps, based on days until your customer pays.',
      'Cash today: the advance you get before the customer pays.',
      'Net gain: profit on the extra work, minus the fee.',
    ],
    faqs: [
      {
        question: 'How do I know if invoice factoring is worth it?',
        answer:
          'Compare the fee with the profit on work you could not take on without the cash. If that profit is several times the fee, it deserves a closer look.',
      },
      {
        question: 'What does factoring cost if my customer pays late?',
        answer:
          'Many factors charge per 30 days an invoice stays open, so a customer paying in 90 days can cost about three times one paying in 30. Check your factor\'s schedule.',
      },
      {
        question: 'Is the factoring fee charged per invoice or per month?',
        answer:
          'It varies. Some factors quote a flat rate per invoice, others a rate per 30 days. Confirm which before comparing, because the same number means different costs.',
      },
    ],
    method: [
      'The advance is the invoice times the advance rate. The fee is the invoice times the fee rate, scaled by days open divided by 30.',
      'Expected profit is the extra revenue times margin. Net gain is that profit minus the fee.',
      'Real agreements add processing fees, minimums and recourse terms. Read the agreement.',
    ],
    relatedSolutions: ['invoice-factoring', 'asset-based-lending', 'purchase-order-funding'],
    summaryName: 'Invoice Factoring ROI',
    product: 'invoice factoring',
    solutionId: 'invoice-factoring',
    profitLabel: 'Profit on the extra work',
    netLabel: 'Net gain after the fee',
    scenarios: [PLANNED, LOWER_REVENUE, { id: 'late', label: 'Customer pays 30 days late', add: { days: 30 } }],
    costScenarios: [PLANNED, { id: 'late', label: 'Customer pays 30 days late', add: { days: 30 } }],
    fields: [
      money('amount', 'amount', 'Invoice amount', 'numbers'),
      revenueField('Extra revenue the cash lets you take on'),
      marginField('Margin on the extra work'),
      percent('advance', 'advance', 'Advance rate', 'deal', { range: 'advanceRate', min: 1 }),
      percent('fee', 'fee', 'Fee per 30 days', 'deal', { range: 'factoringFee', max: 20 }),
      plainNumber('days', 'days', 'Days until your customer pays', 'deal', 1, 365, { range: 'daysToPay' }),
    ],
    situations: [
      costSit('slow-payer', 'Slow-paying customers', 'A manufacturer or contractor waits 60 to 90 days on late-paying customers.', {
        amount: '40000', advance: '85', fee: '1.5', days: '60',
      }, '40000'),
      costSit('payroll-gap', 'Payroll gap', 'A staffing firm covers $120K of payroll while a big customer pays.', {
        amount: '141176', advance: '85', fee: '1.5', days: '60',
      }, '120000'),
      sit('big-customer', 'A big customer', 'A distributor takes a big order on thin margins and waits for payment.', {
        amount: '150000', revenue: '100000', margin: '4', advance: '85', fee: '1.5', days: '45',
      }),
      costSit('gc-wait', 'Pay applications', 'A contractor covers costs while a general contractor pays in 60 to 90 days.', {
        amount: '80000', advance: '85', fee: '2', days: '75',
      }, '80000'),
      costSit('government', 'Government work', 'A contractor covers costs while an agency takes 60 days to pay.', {
        amount: '200000', advance: '90', fee: '1.25', days: '60',
      }, '200000'),
      costSit('insurance', 'Reimbursement delay', 'A clinic waits 45 to 90 days for insurers to pay.', {
        amount: '50000', advance: '70', fee: '2', days: '60',
      }, '50000'),
    ],
    example: (o, d) => [
      `A ${money0(d.amount)} invoice with an ${d.advance}% advance and a ${d.fee}% fee per 30 days, paid in ${d.days} days, frees cash for ${money0(d.revenue)} of extra work at ${d.margin}% margin: about ${formatMoney(o.profit)} of profit.`,
      `The fee is ${formatMoney(o.cost)}, so it ${netPhrase(o)}.`,
    ],
  }),

  define({
    id: 'asset-based-lending-roi-calculator',
    group: 'roi',
    title: 'Asset-Based Lending ROI Calculator: Worth It?',
    excerpt:
      'Offered an asset-based line? Enter the amount you draw, the rate and the months to see the interest, then whether the sales it supports pay for it.',
    h1: 'Asset-Based Lending ROI Calculator',
    subhead: 'Will an asset-based line pay for itself?',
    name: 'Asset-Based Lending ROI Calculator',
    blurb: 'Interest on what you draw against the sales it supports.',
    answer: 'An asset-based line pays off when the profit on the sales it supports exceeds the interest on what you draw, not on the whole line.',
    howToRead: [
      'Interest: the rate applied to the balance you draw, for the months drawn.',
      'Cost per month: what carrying the balance costs each month.',
      'Net gain: profit on the extra sales, minus the interest.',
    ],
    faqs: [
      {
        question: 'Do I pay interest on the whole asset-based line?',
        answer:
          'Usually only on the amount you draw, plus any unused-line or monitoring fees your lender adds. This calculator counts interest on the drawn balance only.',
      },
      {
        question: 'Is an asset-based line cheaper than invoice factoring?',
        answer:
          'Often, because it is a loan against your receivables rather than a sale of them, but it takes longer to set up and has more reporting. Compare the total cost of each.',
      },
      {
        question: 'How much of an asset-based line should I draw?',
        answer:
          'Only what the extra sales need. Interest runs on every dollar drawn, so a balance carried longer than planned cuts the net gain. Test it with the longer-draw option.',
      },
    ],
    method: [
      'Interest is the amount drawn times the yearly rate, scaled by months drawn divided by 12. It is simple interest, not compounded.',
      'Expected profit is the extra revenue times margin. Net gain is that profit minus the interest.',
      'No fees beyond interest are counted. Real facilities add fees and borrowing-base rules. Read the terms.',
    ],
    relatedSolutions: ['asset-based-lending', 'invoice-factoring', 'working-capital-loans'],
    summaryName: 'Asset-Based Lending ROI',
    product: 'asset-based lending',
    solutionId: 'asset-based-lending',
    profitLabel: 'Expected profit',
    netLabel: 'Net gain after the interest',
    scenarios: [PLANNED, LOWER_REVENUE, { id: 'longer', label: 'Balance stays 3 months longer', add: { months: 3 } }],
    costScenarios: [PLANNED, { id: 'longer', label: 'Balance stays 3 months longer', add: { months: 3 } }],
    fields: [
      money('amount', 'amount', 'Amount you draw', 'numbers', { hint: 'Lines usually start around $2MM; some lenders go lower.' }),
      revenueField('Extra revenue the line supports'),
      marginField(),
      percent('apr', 'apr', 'Yearly rate (APR)', 'deal', { range: 'ablApr', max: 300 }),
      plainNumber('months', 'months', 'Months you carry the balance', 'deal', 1, 120),
      feeField(),
    ],
    situations: [
      sit('growing-distributor', 'Growing fast', 'A distributor carries more receivables as its sales grow.', {
        amount: '1500000', revenue: '3000000', margin: '8', apr: '12', months: '12',
      }),
      costSit('bank-exit', 'Bank pulls line', 'A bank shrinks its line and the owner needs a replacement.', {
        amount: '2000000', apr: '12', months: '12',
      }),
      costSit('graduation', 'Move from factoring', 'A company moves from factoring or advances to an asset-based line.', {
        amount: '1500000', apr: '11', months: '12',
      }),
      sit('inventory', 'Seasonal stock', 'A retailer funds inventory ahead of its busy season.', {
        amount: '1000000', revenue: '2500000', margin: '15', apr: '13', months: '6',
      }),
      sit('acquisition', 'Buying a competitor', 'An owner buys a competitor and carries its working capital.', {
        amount: '2000000', revenue: '5000000', margin: '8', apr: '12', months: '24',
      }),
      sit('contract-facility', 'Large contract', 'A contractor funds a multi-year contract against its receivables.', {
        amount: '3000000', revenue: '6000000', margin: '10', apr: '12', months: '12',
      }),
    ],
    example: (o, d) => [
      `Drawing ${money0(d.amount)} at ${d.apr}% for ${d.months} months to support ${money0(d.revenue)} of sales at ${d.margin}% margin earns about ${formatMoney(o.profit)}.`,
      `The interest is ${formatMoney(o.cost)}, so it ${netPhrase(o)}.`,
    ],
  }),

  define({
    id: 'equipment-financing-roi-calculator',
    group: 'roi',
    title: 'Equipment Financing ROI Calculator: Worth It?',
    excerpt:
      'Financing equipment? Enter the price, rate, term and the extra revenue it adds to see the payback period and whether it earns more than it costs.',
    h1: 'Equipment Financing ROI Calculator',
    subhead: 'Will new equipment pay for itself?',
    name: 'Equipment Financing ROI Calculator',
    blurb: 'Payback period and profit against price and interest.',
    answer: 'Equipment pays for itself when the profit it adds covers its price and the interest, and the payback period shows how many months that takes.',
    howToRead: [
      'Payback period: months until extra profit covers the price and interest.',
      'Interest: what the loan costs above the equipment price.',
      'Left over: profit across the term, minus price and interest.',
    ],
    faqs: [
      {
        question: 'How do I calculate the payback period on equipment?',
        answer:
          'Add the price and the interest, then divide by the extra profit it earns each month. The answer is the months until the machine has paid for itself.',
      },
      {
        question: 'Should I put money down on equipment financing?',
        answer:
          'A down payment lowers the amount financed, and so the interest, but ties up cash. Enter it here to compare the interest saved with the cash you keep.',
      },
      {
        question: 'What if the equipment earns less than I expect?',
        answer:
          'Lower the margin and watch the payback period grow. If it runs past the loan term, the equipment is not paying for itself within the loan.',
      },
    ],
    method: [
      'Interest is total payments minus the amount financed, at a level monthly payment. A down payment reduces the amount financed.',
      'Profit is extra revenue times margin, every month of the term. The result subtracts the price and the interest. Resale value is not counted.',
      'Real loans add fees and conditions. Read the contract.',
    ],
    relatedSolutions: ['equipment-leasing', 'sba-loans', 'working-capital-loans'],
    summaryName: 'Equipment Financing ROI',
    product: 'equipment financing',
    solutionId: 'equipment-leasing',
    profitLabel: 'Extra profit over the term',
    netLabel: 'Left over after price and interest',
    scenarios: [PLANNED, LOWER_REVENUE, LOWER_MARGIN],
    costScenarios: [PLANNED, { id: 'rate', label: 'Rate 2 points higher', add: { apr: 2 } }],
    fields: [
      money('amount', 'amount', 'Equipment price', 'numbers'),
      money('down', 'down', 'Down payment (optional)', 'numbers', { optional: true, min: 0 }),
      revenueField('Extra revenue each month', { hint: 'Per month, once it is running.' }),
      marginField(),
      percent('apr', 'apr', 'Yearly rate (APR)', 'deal', { range: 'equipApr', max: 100 }),
      plainNumber('months', 'months', 'Term in months', 'deal', 1, 120, { range: 'equipTerm' }),
      feeField(),
    ],
    situations: [
      sit('second-shift', 'A second shift', 'A machine lets the shop add a second shift of work.', {
        amount: '340000', down: '', revenue: '30000', margin: '35', apr: '9', months: '60',
      }),
      costSit('replacement', 'A replacement', 'A worn-out machine is replaced to keep the business working.', {
        amount: '80000', down: '', apr: '10', months: '48',
      }),
      sit('new-service', 'A new service', 'A clinic buys imaging equipment and adds a service line.', {
        amount: '200000', down: '', revenue: '14000', margin: '40', apr: '8', months: '72',
      }),
      sit('fleet', 'A bigger fleet', 'A contractor buys trucks to take on more jobs.', {
        amount: '250000', down: '', revenue: '18000', margin: '30', apr: '9', months: '60',
      }),
      sit('year-end', 'Year-end purchase', 'An owner buys needed equipment before year-end for the tax deduction.', {
        amount: '150000', down: '', revenue: '5000', margin: '35', apr: '9', months: '60',
      }),
      costSit('sale-leaseback', 'Sale-leaseback', 'An owner sells owned equipment and leases it back to free cash.', {
        amount: '150000', down: '', apr: '11', months: '48',
      }),
    ],
    example: (o, d) => [
      `A ${money0(d.amount)} machine at ${d.apr}% over ${d.months} months that adds ${money0(d.revenue)} a month at ${d.margin}% margin earns about ${formatMoney(o.profit)} across the term.`,
      `With interest the machine costs ${formatMoney(Number(d.amount) + o.cost)}; payback takes ${o.extra?.value ?? 'n/a'} and it ${netPhrase(o)}.`,
    ],
  }),

  define({
    id: 'purchase-order-financing-roi-calculator',
    group: 'roi',
    title: 'Purchase Order Financing ROI Calculator: Worth It?',
    excerpt:
      'Have a purchase order you cannot fill yet? Enter the order, supplier cost and fee to see what PO financing costs and how much profit you keep.',
    h1: 'Purchase Order Financing ROI Calculator',
    subhead: 'Will purchase order financing pay for itself?',
    name: 'Purchase Order Financing ROI Calculator',
    blurb: 'The fee against the profit on an order you could not fill.',
    answer: 'PO financing pays off when profit on an order you could not otherwise fill beats the fee, which runs until you are paid.',
    howToRead: [
      'Fee: the rate per 30 days on what the lender pays your supplier.',
      'Profit on the order: the order less your supplier and other costs.',
      'Left after the fee: the profit you keep.',
    ],
    faqs: [
      {
        question: 'How much does purchase order financing cost?',
        answer:
          'Typically 2%–3% per 30 days on what the lender pays your supplier, charged until your customer pays. Slower payment means a bigger fee.',
      },
      {
        question: 'Is PO financing worth it on a small margin?',
        answer:
          'It can be, but the fee comes straight out of the order\'s profit. If the fee takes half or more of it, a small slip in cost or timing erases the gain.',
      },
      {
        question: 'Who pays the supplier in purchase order financing?',
        answer:
          'The PO lender pays your supplier directly, then is repaid when your customer pays you. This calculator prices that gap, from funding to payment.',
      },
    ],
    method: [
      'The lender pays the supplier cost. The fee is that amount times the rate, scaled by days to payment divided by 30.',
      'Profit is the order value minus the supplier cost and your other costs. The result is profit minus the fee.',
      'Real deals add processing fees and need a creditworthy customer. Read the agreement.',
    ],
    relatedSolutions: ['purchase-order-funding', 'invoice-factoring', 'government-contracts'],
    summaryName: 'Purchase Order Financing ROI',
    product: 'purchase order financing',
    solutionId: 'purchase-order-funding',
    profitLabel: 'Profit on the order',
    netLabel: 'Left after the fee',
    scenarios: [PLANNED, { id: 'supplier', label: 'Supplier costs 5 points more', add: { supplier: 5 } }, { id: 'late', label: 'Customer pays 30 days late', add: { days: 30 } }],
    fields: [
      money('amount', 'amount', 'Purchase order value', 'numbers'),
      percent('supplier', 'supplier', 'Supplier cost', 'numbers', { min: 1, max: 99, hint: 'Share of the order your supplier charges.' }),
      money('other', 'other', 'Your other costs (optional)', 'numbers', { optional: true, min: 0, hint: 'Labor, freight, anything else on this order.' }),
      percent('fee', 'fee', 'Fee per 30 days', 'deal', { range: 'poFee', max: 20 }),
      plainNumber('days', 'days', 'Days until you are paid', 'deal', 1, 365, { range: 'poDays' }),
    ],
    situations: [
      sit('big-order', 'A big order', 'A manufacturer has a purchase order from a big customer.', {
        amount: '500000', supplier: '70', other: '', fee: '2.5', days: '75',
      }),
      sit('retail-chain', 'A chain order', 'An importer fills a retail chain order ahead of the season.', {
        amount: '500000', supplier: '65', other: '5000', fee: '2.5', days: '90',
      }),
      sit('overseas-supplier', 'Overseas supplier', 'An importer prepays overseas growers and waits for its buyer.', {
        amount: '1000000', supplier: '70', other: '', fee: '2.5', days: '90',
      }),
      sit('government', 'Government work', 'A supplier funds goods for a government contract awaiting payment.', {
        amount: '300000', supplier: '80', other: '', fee: '2', days: '90',
      }),
      sit('repeat-buyer', 'A repeat buyer', 'A distributor fills a rush order for a steady buyer on thin margin.', {
        amount: '250000', supplier: '92', other: '', fee: '2.5', days: '90',
      }),
      costSit('hold-price', 'Hold the price', 'A supplier wants payment up front to hold price and terms.', {
        amount: '150000', supplier: '70', other: '', fee: '2.5', days: '45',
      }),
    ],
    example: (o, d) => [
      `A ${money0(d.amount)} order with a supplier cost of ${d.supplier}% earns about ${formatMoney(o.profit)} before the fee.`,
      `At ${d.fee}% per 30 days for ${d.days} days the fee is ${formatMoney(o.cost)}, so the order ${netPhrase(o)}.`,
    ],
  }),

  define({
    id: 'bridge-loan-roi-calculator',
    group: 'roi',
    title: 'Bridge Loan ROI Calculator: Worth It?',
    excerpt:
      'Weighing a bridge loan? Enter the amount, rate, points and months to the takeout to see the full cost and whether the deal it carries is worth it.',
    h1: 'Bridge Loan ROI Calculator',
    subhead: 'Is a bridge loan worth the higher cost?',
    name: 'Bridge Loan ROI Calculator',
    blurb: 'Interest and points against what the deal earns.',
    answer: 'A bridge loan is short and costly by design; it pays off only if the deal it carries earns more than the interest and points.',
    howToRead: [
      'Points: an upfront percent of the amount, paid on top of interest.',
      'Cost per month: interest and points spread over the months to takeout.',
      'Net gain: what the deal earns, minus the whole cost.',
    ],
    faqs: [
      {
        question: 'What are points on a bridge loan?',
        answer:
          'Points are upfront fees, each worth 1% of the loan amount. Two points on $500,000 is $10,000, paid on top of the interest.',
      },
      {
        question: 'What happens if my bridge loan takeout is late?',
        answer:
          'Interest keeps running every extra month, so a delayed closing or refinance raises the cost. Use the late-takeout option to see what three more months add.',
      },
      {
        question: 'Is a bridge loan worth it at a high rate?',
        answer:
          'Often, if it is a means to an end: a short balance at a high yearly rate can cost fewer dollars than the deal earns. Do the math on your own deal.',
      },
    ],
    method: [
      'Interest is the amount times the yearly rate, scaled by months to the takeout divided by 12. Points are a percent of the amount.',
      'Expected profit is the deal revenue times margin. Net gain subtracts interest and points.',
      'Real bridges add legal and appraisal fees. Read the term sheet.',
    ],
    relatedSolutions: ['bridge-funding', 'real-estate-lending', 'unsecured-debt'],
    summaryName: 'Bridge Loan ROI',
    product: 'a bridge loan',
    solutionId: 'bridge-funding',
    profitLabel: 'What the deal earns',
    netLabel: 'Net gain after interest and points',
    scenarios: [PLANNED, LOWER_REVENUE, { id: 'late', label: 'Takeout 3 months late', add: { months: 3 } }],
    fields: [
      money('amount', 'amount', 'Bridge amount', 'numbers'),
      revenueField('Revenue the deal brings in'),
      marginField('Margin on the deal'),
      percent('apr', 'apr', 'Yearly rate (APR)', 'deal', { range: 'bridgeApr', max: 300 }),
      plainNumber('points', 'points', 'Points (optional)', 'deal', 0, 10, { range: 'bridgePoints', optional: true, suffix: 'pts' }),
      plainNumber('months', 'months', 'Months until the takeout', 'deal', 1, 120, { range: 'bridgeTerm' }),
      feeField(),
    ],
    situations: [
      costSit('closing', 'To a closing', 'A buyer needs a bridge until a property closing is funded.', {
        amount: '1000000', apr: '13', points: '2', months: '6',
      }),
      costSit('sale', 'To a sale', 'An owner bridges the gap until a business sale closes.', {
        amount: '600000', apr: '13', points: '1.5', months: '9',
      }),
      costSit('refinance', 'Until a refinance', 'A bridge carries a business until a bank loan refinances it.', {
        amount: '500000', apr: '14', points: '2', months: '8',
      }),
      sit('mobilization', 'Contract start-up', 'A contractor funds mobilization costs before government payments begin.', {
        amount: '300000', revenue: '600000', margin: '12', apr: '12', points: '1', months: '5',
      }),
      sit('acquisition', 'An acquisition', 'A buyer closes a competitor before long-term financing arrives.', {
        amount: '1000000', revenue: '1500000', margin: '5', apr: '14', points: '2', months: '6',
      }),
      costSit('appraisal-gap', 'An appraisal gap', 'A low appraisal leaves a gap behind the main loan.', {
        amount: '300000', apr: '15', points: '2', months: '4',
      }),
    ],
    example: (o, d) => [
      `A ${money0(d.amount)} bridge at ${d.apr}% and ${d.points} points for ${d.months} months, carrying a deal with ${money0(d.revenue)} of revenue at ${d.margin}% margin, earns about ${formatMoney(o.profit)}.`,
      `Interest and points cost ${formatMoney(o.cost)}, so the bridge ${netPhrase(o)}.`,
    ],
  }),

  define({
    id: 'sba-loan-roi-calculator',
    group: 'roi',
    title: 'SBA Loan ROI Calculator: Worth the Wait?',
    excerpt:
      'Weighing an SBA loan? Enter the amount, the rate and the extra weeks it takes to fund to see the interest, what waiting costs, and whether it pays off.',
    h1: 'SBA Loan ROI Calculator',
    subhead: 'Is a cheap SBA loan still worth the wait?',
    name: 'SBA Loan ROI Calculator',
    blurb: 'Ten years of interest against the profit lost while you wait.',
    answer: 'An SBA loan can be cheap but slow; it pays off when ten years of profit beat the interest plus the profit lost while waiting.',
    howToRead: [
      'Interest and fees: the cost of the loan over its ten years.',
      'Cost of waiting: profit given up while the money takes extra weeks.',
      'Net gain: ten years of profit, minus interest and waiting.',
    ],
    faqs: [
      {
        question: 'Is waiting for an SBA loan worth it?',
        answer:
          'Compare the profit lost while you wait with the interest you save against faster money. If each week of delay costs a lot of profit, a slow cheap loan can cost more.',
      },
      {
        question: 'How long is the repayment on an SBA loan?',
        answer:
          'Most SBA loans for working capital or equipment run up to 10 years, the term used here. Real estate loans can run much longer.',
      },
      {
        question: 'What fees come with an SBA loan?',
        answer:
          'Typically a guarantee fee and closing costs. Enter the total as a percent of the loan in the fees field to see how it changes the cost.',
      },
    ],
    method: [
      'Interest is total payments minus the amount, at a level monthly payment over 120 months. Fees reduce the cash you receive.',
      'Profit is yearly revenue times margin, over ten years. Waiting costs the profit of the extra weeks.',
      'Real SBA loans can have variable rates and conditions. Read the terms.',
    ],
    relatedSolutions: ['sba-loans', 'bridge-funding', 'working-capital-loans'],
    summaryName: 'SBA Loan ROI',
    product: 'an SBA loan',
    solutionId: 'sba-loans',
    profitLabel: 'Profit over ten years',
    netLabel: 'Net gain after interest and waiting',
    scenarios: [PLANNED, LOWER_REVENUE, { id: 'slower', label: 'Money arrives 4 weeks later', add: { wait: 4 } }],
    fields: [
      money('amount', 'amount', 'Loan amount', 'numbers'),
      revenueField('Revenue it brings in each year'),
      marginField(),
      percent('apr', 'apr', 'Yearly rate (APR)', 'deal', { range: 'sbaApr', max: 100, hint: 'Repaid over 10 years.' }),
      feeField({ range: 'fee' }),
      plainNumber('wait', 'wait', 'Extra weeks to arrive (optional)', 'deal', 0, 104, { range: 'sbaWait', optional: true }),
    ],
    situations: [
      sit('competitor', 'Buying a competitor', 'An owner buys a competitor and takes over its customers.', {
        amount: '1250000', revenue: '1800000', margin: '12', apr: '11.5', fee: '', wait: '10',
      }),
      sit('second-location', 'Second location', 'An owner opens a second location and counts its yearly revenue.', {
        amount: '600000', revenue: '700000', margin: '15', apr: '10.5', fee: '', wait: '8',
      }),
      costSit('buy-building', 'Buy the building', 'An owner buys the premises instead of paying rent.', {
        amount: '1000000', apr: '9.5', fee: '', wait: '12',
      }),
      costSit('refinance', 'Refinance costly debt', 'An owner replaces short-term advances with a long SBA loan.', {
        amount: '600000', apr: '10', fee: '', wait: '12',
      }),
      sit('equipment', 'Long-life equipment', 'A business buys equipment that lasts ten years.', {
        amount: '500000', revenue: '100000', margin: '15', apr: '10', fee: '', wait: '10',
      }),
      sit('contract', 'A contract', 'A contract will not wait, and the SBA loan takes 10 extra weeks.', {
        amount: '200000', revenue: '600000', margin: '20', apr: '9', fee: '', wait: '10',
      }),
    ],
    example: (o, d) => [
      `A ${money0(d.amount)} SBA loan at ${d.apr}% over ten years, bringing in ${money0(d.revenue)} a year at ${d.margin}% margin, earns about ${formatMoney(o.profit)} across the loan.`,
      `Interest costs ${formatMoney(o.cost)} and waiting ${d.wait} extra weeks costs ${o.extra?.value ?? '$0'}, so it ${netPhrase(o)}.`,
    ],
  }),

  define({
    id: 'business-line-of-credit-roi-calculator',
    group: 'roi',
    title: 'Business Line of Credit ROI Calculator: Worth It?',
    excerpt:
      'Weighing a business line of credit? Enter what you draw, the rate and how long to see the interest, then whether the revenue it supports pays for it.',
    h1: 'Business Line of Credit ROI Calculator',
    subhead: 'Will a business line of credit pay for itself?',
    name: 'Business Line of Credit ROI Calculator',
    blurb: 'Interest on what you draw against the revenue it supports.',
    answer: 'A line of credit costs interest only on what you draw, so it pays off when the profit from drawing beats that interest.',
    howToRead: [
      'Amount drawn: the balance you carry, not the size of the line.',
      'Average months drawn: how long the balance stays, on average.',
      'Net gain: profit from what the draw funds, minus interest and fees.',
    ],
    faqs: [
      {
        question: 'Do I pay interest on my whole line of credit?',
        answer:
          'Normally only on the part you draw, though some lenders add draw, maintenance or unused-line fees. Enter the amount drawn, plus any fees, for the true cost.',
      },
      {
        question: 'What happens if I carry a line of credit balance for months?',
        answer:
          'Interest runs for every month it is drawn, so a balance that lingers can cost more than the revenue it supported. Try the longer-balance option.',
      },
      {
        question: 'Is a line of credit cheaper than a cash advance?',
        answer:
          'Usually on the yearly rate, and you pay only for what you use. A short advance can still cost fewer dollars, so compare the total cost of each.',
      },
    ],
    method: [
      'Interest is the amount drawn times the yearly rate, scaled by average months drawn divided by 12. A fee is a percent of the amount.',
      'Expected profit is revenue times margin. Net gain is that profit minus interest and fees.',
      'Rates on lines often vary. Real lines add fees and limits. Read the agreement.',
    ],
    relatedSolutions: ['working-capital-loans', 'asset-based-lending', 'unsecured-debt'],
    summaryName: 'Business Line of Credit ROI',
    product: 'a business line of credit',
    solutionId: 'working-capital-loans',
    profitLabel: 'Expected profit',
    netLabel: 'Net gain after interest and fees',
    scenarios: [PLANNED, LOWER_REVENUE, { id: 'longer', label: 'Balance stays 3 months longer', add: { months: 3 } }],
    costScenarios: [PLANNED, { id: 'longer', label: 'Balance stays 3 months longer', add: { months: 3 } }],
    fields: [
      money('amount', 'amount', 'Amount you draw', 'numbers', { hint: 'The average balance, not the size of the line.' }),
      revenueField('Revenue the draw brings in'),
      marginField(),
      percent('apr', 'apr', 'Yearly rate (APR)', 'deal', { range: 'locApr', max: 300 }),
      plainNumber('months', 'months', 'Average months drawn', 'deal', 1, 120, { range: 'locMonths' }),
      feeField({ range: 'fee' }),
    ],
    situations: [
      sit('inventory', 'Seasonal stock', 'A retailer draws on the line to stock up ahead of the season.', {
        amount: '100000', revenue: '200000', margin: '30', apr: '16', months: '5', fee: '',
      }),
      costSit('payroll-gap', 'Payroll gap', 'A business draws to cover payroll until a big customer pays.', {
        amount: '100000', apr: '18', months: '2', fee: '',
      }, '100000'),
      costSit('refinance', 'Refinance advances', 'A business replaces advances or a maturing bank line with a new line.', {
        amount: '150000', apr: '18', months: '12', fee: '',
      }),
      costSit('draws', 'Between payments', 'A contractor keeps a balance drawn for materials between project payments.', {
        amount: '120000', apr: '18', months: '36', fee: '',
      }),
      sit('big-order', 'A big order', 'A manufacturer draws to buy materials for a big order.', {
        amount: '120000', revenue: '200000', margin: '6', apr: '18', months: '6', fee: '',
      }),
      costSit('unexpected-bill', 'An unexpected bill', 'An owner draws to pay a tax bill or an urgent repair.', {
        amount: '50000', apr: '18', months: '3', fee: '',
      }, '50000'),
    ],
    example: (o, d) => [
      `Drawing ${money0(d.amount)} at ${d.apr}% for ${d.months} months to fund ${money0(d.revenue)} of revenue at ${d.margin}% margin earns about ${formatMoney(o.profit)}.`,
      `The interest is ${formatMoney(o.cost)}, so it ${netPhrase(o)}.`,
    ],
  }),

  define({
    id: 'inventory-financing-roi-calculator',
    group: 'roi',
    title: 'Inventory Financing ROI Calculator: Worth It?',
    excerpt:
      'Financing inventory? Enter the purchase, the rate and the days it takes to sell to see the cost of carrying it and whether the sales cover that.',
    h1: 'Inventory Financing ROI Calculator',
    subhead: 'Will financing inventory pay for itself?',
    name: 'Inventory Financing ROI Calculator',
    blurb: 'Interest while stock sits against the profit when it sells.',
    answer: 'Inventory financing pays off when the profit from selling the stock exceeds the interest, and every extra day it sits adds cost.',
    howToRead: [
      'Interest while it sits: the rate applied for the days to sell.',
      'Cost per day: what each extra day on the shelf adds.',
      'Net gain: profit from the sales, minus the interest.',
    ],
    faqs: [
      {
        question: 'How do I know if inventory financing is worth it?',
        answer:
          'Compare the profit on selling the stock with the interest for the days it takes to sell. Slow sell-through is the main risk, so test the slower option.',
      },
      {
        question: 'What if my inventory sells slower than planned?',
        answer:
          'Interest runs for every extra day it sits, and unsold stock earns nothing. The slower-sales option shows how much a month\'s delay adds.',
      },
      {
        question: 'Does inventory financing pay my supplier directly?',
        answer:
          'Some lenders pay the vendor for you and give you a window, often around 90 days, to sell and repay. Ask what the window is and what happens after.',
      },
    ],
    method: [
      'Interest is the purchase times the yearly rate, scaled by days to sell divided by 365. It is simple interest, not compounded.',
      'Expected profit is what you sell it for times the margin. Net gain subtracts the interest.',
      'Real programs add fees and advance only part of the cost. Read the agreement.',
    ],
    relatedSolutions: ['inventory-financing', 'purchase-order-funding', 'asset-based-lending'],
    summaryName: 'Inventory Financing ROI',
    product: 'inventory financing',
    solutionId: 'inventory-financing',
    profitLabel: 'Profit when it sells',
    netLabel: 'Net gain after the interest',
    scenarios: [PLANNED, LOWER_REVENUE, { id: 'slower', label: 'Takes 30 days longer to sell', add: { days: 30 } }],
    fields: [
      money('amount', 'amount', 'Inventory you buy', 'numbers'),
      revenueField('What you sell it for', { range: undefined, hint: 'Total sales of this stock.' }),
      percent('margin', 'margin', 'Margin on the sales', 'numbers', { range: 'payoffMargin', hint: 'Sales minus what the goods cost.' }),
      percent('apr', 'apr', 'Yearly rate (APR)', 'deal', { range: 'invApr', max: 300 }),
      plainNumber('days', 'days', 'Days to sell it all', 'deal', 1, 365, { range: 'invDays' }),
      feeField(),
    ],
    situations: [
      sit('season', 'Seasonal stock', 'A retailer buys inventory ahead of its busy season.', {
        amount: '300000', revenue: '500000', margin: '30', apr: '18', days: '90',
      }),
      sit('restock', 'Restocking best sellers', 'An online brand restocks its best sellers before a promotion.', {
        amount: '80000', revenue: '150000', margin: '35', apr: '20', days: '75',
      }),
      sit('price-break', 'Volume discount', 'A distributor buys more to earn a supplier price break.', {
        amount: '150000', revenue: '195000', margin: '22', apr: '15', days: '120',
      }),
      sit('retailer', 'A retailer shelf', 'A brand fills a big-box order that pays in 60 to 90 days.', {
        amount: '300000', revenue: '450000', margin: '25', apr: '18', days: '120',
      }),
      sit('slow-seller', 'Stock that sits', 'Seasonal stock that sells slowly, with the loan running meanwhile.', {
        amount: '100000', revenue: '125000', margin: '20', apr: '30', days: '300',
      }),
      costSit('supplier-terms', 'Keep supplier terms', 'An owner pays a supplier early to keep terms or a discount.', {
        amount: '100000', apr: '18', days: '30',
      }),
    ],
    example: (o, d) => [
      `Buying ${money0(d.amount)} of inventory at ${d.apr}% and selling it for ${money0(d.revenue)} at ${d.margin}% margin over ${d.days} days earns about ${formatMoney(o.profit)}.`,
      `The interest is ${formatMoney(o.cost)}, so it ${netPhrase(o)}.`,
    ],
  }),
]

export function roiConfig(id: RoiSlug): RoiCalculator {
  const config = roiCalculators.find(c => c.id === id)
  if (!config) throw new Error(`No ROI calculator configured for ${id}`)
  return config
}

export function getRoiCalculator(id: string): RoiCalculator | undefined {
  return roiCalculators.find(c => c.id === id)
}

export function roiCalculatorsForSolution(solutionId: string): RoiCalculator[] {
  return roiCalculators.filter(c => c.solutionId === solutionId)
}

export const ROI_MODEL_SLUGS = Object.keys(MODELS)

/** The plain cost calculator that pairs with each ROI page. */
export const COST_TWIN: Partial<Record<string, string>> = {
  'merchant-cash-advance-roi-calculator': 'factor-rate-to-apr',
  'revenue-based-financing-roi-calculator': 'factor-rate-to-apr',
  'invoice-factoring-roi-calculator': 'invoice-factoring-cost',
  'asset-based-lending-roi-calculator': 'compare-offers',
  'equipment-financing-roi-calculator': 'total-cost-of-a-loan',
  'purchase-order-financing-roi-calculator': 'invoice-factoring-cost',
  'bridge-loan-roi-calculator': 'total-cost-of-a-loan',
  'sba-loan-roi-calculator': 'total-cost-of-a-loan',
  'business-line-of-credit-roi-calculator': 'compare-offers',
  'inventory-financing-roi-calculator': 'total-cost-of-a-loan',
  'alternative-funding-roi-calculator': 'compare-offers',
}
