import { Investment, InvestmentCategory, Compounding, InvestmentInput } from './supabase';

export function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) {
    d.setDate(0);
  }
  return d.toISOString().slice(0, 10);
}

function compoundFactor(rate: number, compounding: Compounding, years: number): number {
  // rate is annual percent
  if (compounding === 'none' || rate === 0) return 1;
  const n =
    compounding === 'yearly' ? 1 : compounding === 'quarterly' ? 4 : 12;
  const r = rate / 100 / n;
  return Math.pow(1 + r, n * years);
}

// FD: lump sum compounded. P * (1 + r/n)^(n*t)
export function fdMaturityAmount(principal: number, rate: number, termMonths: number, compounding: Compounding = 'yearly'): number {
  const years = termMonths / 12;
  const amount = principal * compoundFactor(rate, compounding, years);
  return round2(amount);
}

// RD: monthly deposit P, annual rate r, n months, quarterly compounding (Indian bank standard).
// M = P * (((1+i)^n - 1) / (1 - (1+i)^(-1))), i = r/(12*100) approximated; we use monthly.
export function rdMaturityAmount(monthlyDeposit: number, annualRate: number, termMonths: number): number {
  const i = annualRate / (12 * 100);
  if (i === 0) return round2(monthlyDeposit * termMonths);
  const amount = monthlyDeposit * ((Math.pow(1 + i, termMonths) - 1) / (1 - Math.pow(1 + i, -1)));
  return round2(amount);
}

// PPF: 15-year fixed term, lump sum + annual contributions modeled as: principal compounded yearly at rate for 15 years.
// We treat the user's "principal" as the annual contribution; maturity = P * (((1+r)^15 - 1) / r) * (1+r).
// If user enters a lump sum only, treat term_months as the duration and use yearly compounding.
export function ppfMaturityAmount(annualContribution: number, rate: number, termMonths: number): number {
  const years = Math.max(termMonths / 12, 1);
  const r = rate / 100;
  if (r === 0) return round2(annualContribution * years);
  // Future value of annuity (yearly contributions, beginning of year)
  const amount = annualContribution * (((Math.pow(1 + r, years) - 1) / r) * (1 + r));
  return round2(amount);
}

// NSC: 5-year compound, lump sum. P * (1 + r)^t where t in years (compounding yearly).
export function nscMaturityAmount(principal: number, rate: number, termMonths: number): number {
  const years = termMonths / 12;
  return round2(principal * Math.pow(1 + rate / 100, years));
}

// KVP: lump sum doubles in a fixed period. We approximate using compound at given rate.
export function kvpMaturityAmount(principal: number, rate: number, termMonths: number): number {
  const years = termMonths / 12;
  return round2(principal * Math.pow(1 + rate / 100, years));
}

// MIS: lump sum, monthly interest payout. Maturity = principal returned; total = principal + monthly interest * months.
// "Maturity amount" here = principal (returned at end). We display principal as maturity.
export function misMaturityAmount(principal: number, rate: number, _termMonths: number): number {
  return round2(principal);
}

// SCSS: Senior Citizen Savings Scheme — quarterly compounded interest, 5 years, paid out quarterly.
// Maturity = principal returned.
export function scssMaturityAmount(principal: number, _rate: number, _termMonths: number): number {
  return round2(principal);
}

// SSS: Sukanya Samriddhi — yearly contribution, compounded yearly at rate.
export function sssMaturityAmount(annualContribution: number, rate: number, termMonths: number): number {
  const years = Math.max(termMonths / 12, 1);
  const r = rate / 100;
  if (r === 0) return round2(annualContribution * years);
  const amount = annualContribution * (((Math.pow(1 + r, years) - 1) / r) * (1 + r));
  return round2(amount);
}

// BOND: lump sum, compounding per chosen frequency.
export function bondMaturityAmount(principal: number, rate: number, termMonths: number, compounding: Compounding = 'yearly'): number {
  const years = termMonths / 12;
  return round2(principal * compoundFactor(rate, compounding, years));
}

// TBILL: Treasury bill — discount instrument. Issued at discount, redeemed at face value.
// "principal" = face value, "interest_rate" = annualized yield. Price = face / (1 + y * t/365).
// Maturity amount = face value (principal). Gain = principal - price.
export function tbillMaturityAmount(principal: number, _rate: number, _termMonths: number): number {
  return round2(principal);
}

// OTHER: generic lump sum compound at chosen compounding.
export function otherMaturityAmount(principal: number, rate: number, termMonths: number, compounding: Compounding = 'yearly'): number {
  const years = termMonths / 12;
  return round2(principal * compoundFactor(rate, compounding, years));
}

export function maturityAmount(inv: {
  category: InvestmentCategory;
  principal: number;
  interest_rate: number;
  term_months: number;
  compounding?: Compounding;
}): number {
  const comp = inv.compounding ?? 'yearly';
  switch (inv.category) {
    case 'FD':
      return fdMaturityAmount(inv.principal, inv.interest_rate, inv.term_months, comp);
    case 'RD':
      return rdMaturityAmount(inv.principal, inv.interest_rate, inv.term_months);
    case 'PPF':
      return ppfMaturityAmount(inv.principal, inv.interest_rate, inv.term_months);
    case 'NSC':
      return nscMaturityAmount(inv.principal, inv.interest_rate, inv.term_months);
    case 'KVP':
      return kvpMaturityAmount(inv.principal, inv.interest_rate, inv.term_months);
    case 'MIS':
      return misMaturityAmount(inv.principal, inv.interest_rate, inv.term_months);
    case 'SCSS':
      return scssMaturityAmount(inv.principal, inv.interest_rate, inv.term_months);
    case 'SSS':
      return sssMaturityAmount(inv.principal, inv.interest_rate, inv.term_months);
    case 'BOND':
      return bondMaturityAmount(inv.principal, inv.interest_rate, inv.term_months, comp);
    case 'TBILL':
      return tbillMaturityAmount(inv.principal, inv.interest_rate, inv.term_months);
    case 'OTHER':
    default:
      return otherMaturityAmount(inv.principal, inv.interest_rate, inv.term_months, comp);
  }
}

// Total amount invested SO FAR across the life of the instrument.
// For lump-sum types (FD, NSC, KVP, MIS, SCSS, BOND, TBILL, OTHER) = principal (paid up front).
// For recurring types (RD, PPF, SSS): if paid_installments is tracked, use that — it reflects
// what's actually been deposited so far, not the full committed amount. Older investments
// created before installment tracking existed have paid_installments = null, so they fall
// back to the original (less accurate) full-term estimate rather than suddenly changing.
export function totalInvested(inv: {
  category: InvestmentCategory;
  principal: number;
  term_months: number;
  paid_installments?: number | null;
}): number {
  switch (inv.category) {
    case 'RD':
      if (inv.paid_installments != null) {
        return round2(inv.principal * inv.paid_installments);
      }
      return round2(inv.principal * inv.term_months);
    case 'PPF':
    case 'SSS': {
      if (inv.paid_installments != null) {
        return round2(inv.principal * inv.paid_installments);
      }
      return round2(inv.principal * Math.max(Math.round(inv.term_months / 12), 1));
    }
    default:
      return round2(inv.principal);
  }
}

// Number of installment periods expected over the full term.
// RD = one per month. PPF/SSS = one per year.
export function expectedInstallmentCount(inv: { category: InvestmentCategory; term_months: number }): number {
  if (inv.category === 'RD') return inv.term_months;
  if (inv.category === 'PPF' || inv.category === 'SSS') return Math.max(Math.round(inv.term_months / 12), 1);
  return 0;
}

export function buildInvestmentInput(input: Omit<InvestmentInput, 'maturity_date' | 'maturity_amount'>): InvestmentInput {
  const maturity_date = addMonths(input.start_date, input.term_months);
  const maturity_amount = maturityAmount({
    category: input.category,
    principal: input.principal,
    interest_rate: input.interest_rate,
    term_months: input.term_months,
    compounding: input.compounding,
  });
  return { ...input, maturity_date, maturity_amount };
}

export function isMatured(inv: { maturity_date: string }): boolean {
  return daysUntil(inv.maturity_date) < 0;
}

// Indian financial year: April 1 – March 31. Returns a label like "2025-26".
export function financialYearOf(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  const year = d.getFullYear();
  const month = d.getMonth(); // 0 = Jan
  const startYear = month >= 3 ? year : year - 1; // April (index 3) onward = same FY start
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
}

export function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  const diff = target.getTime() - today.getTime();
  return Math.round(diff / (1000 * 60 * 60 * 24));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatCurrency(amount: number): string {
  return '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export interface CategoryMeta {
  key: InvestmentCategory;
  label: string;
  short: string;
  description: string;
  isRecurring: boolean;
  principalLabel: string;
  defaultRate: number;
  defaultTermMonths: number;
  color: string;
  icon: string; // lucide icon name handled in UI
  group: 'Bank' | 'Post Office' | 'Government' | 'Other';
}

export const CATEGORIES: CategoryMeta[] = [
  {
    key: 'FD',
    label: 'Fixed Deposit',
    short: 'FD',
    description: 'Lump sum deposit at a bank, compounded interest',
    isRecurring: false,
    principalLabel: 'Deposit Amount',
    defaultRate: 7,
    defaultTermMonths: 12,
    color: '#3B82F6',
    icon: 'Landmark',
    group: 'Bank',
  },
  {
    key: 'RD',
    label: 'Recurring Deposit',
    short: 'RD',
    description: 'Monthly installments at a bank',
    isRecurring: true,
    principalLabel: 'Monthly Installment',
    defaultRate: 6.5,
    defaultTermMonths: 12,
    color: '#10B981',
    icon: 'Repeat',
    group: 'Bank',
  },
  {
    key: 'PPF',
    label: 'Public Provident Fund',
    short: 'PPF',
    description: '15-year government savings scheme, yearly contributions',
    isRecurring: true,
    principalLabel: 'Yearly Contribution',
    defaultRate: 7.1,
    defaultTermMonths: 180,
    color: '#6366F1',
    icon: 'PiggyBank',
    group: 'Post Office',
  },
  {
    key: 'NSC',
    label: 'National Savings Certificate',
    short: 'NSC',
    description: '5-year post office certificate, compounded yearly',
    isRecurring: false,
    principalLabel: 'Deposit Amount',
    defaultRate: 7.7,
    defaultTermMonths: 60,
    color: '#F59E0B',
    icon: 'Award',
    group: 'Post Office',
  },
  {
    key: 'KVP',
    label: 'Kisan Vikas Patra',
    short: 'KVP',
    description: 'Lump sum doubling scheme',
    isRecurring: false,
    principalLabel: 'Deposit Amount',
    defaultRate: 7.5,
    defaultTermMonths: 115,
    color: '#84CC16',
    icon: 'Sprout',
    group: 'Post Office',
  },
  {
    key: 'MIS',
    label: 'Monthly Income Scheme',
    short: 'MIS',
    description: 'Lump sum with monthly interest payout',
    isRecurring: false,
    principalLabel: 'Deposit Amount',
    defaultRate: 7.4,
    defaultTermMonths: 60,
    color: '#EC4899',
    icon: 'CalendarDays',
    group: 'Post Office',
  },
  {
    key: 'SCSS',
    label: 'Senior Citizen Savings Scheme',
    short: 'SCSS',
    description: '5-year scheme for seniors, quarterly payout',
    isRecurring: false,
    principalLabel: 'Deposit Amount',
    defaultRate: 8.2,
    defaultTermMonths: 60,
    color: '#06B6D4',
    icon: 'HeartHandshake',
    group: 'Post Office',
  },
  {
    key: 'SSS',
    label: 'Sukanya Samriddhi',
    short: 'SSS',
    description: 'Girl child savings, yearly contributions',
    isRecurring: true,
    principalLabel: 'Yearly Contribution',
    defaultRate: 8.2,
    defaultTermMonths: 240,
    color: '#A855F7',
    icon: 'Baby',
    group: 'Post Office',
  },
  {
    key: 'BOND',
    label: 'Bond',
    short: 'BOND',
    description: 'Lump sum bond, compounded',
    isRecurring: false,
    principalLabel: 'Face Value',
    defaultRate: 7.5,
    defaultTermMonths: 60,
    color: '#F97316',
    icon: 'FileText',
    group: 'Government',
  },
  {
    key: 'TBILL',
    label: 'Treasury Bill',
    short: 'T-Bill',
    description: 'Discount instrument, redeemed at face value',
    isRecurring: false,
    principalLabel: 'Face Value',
    defaultRate: 6.8,
    defaultTermMonths: 3,
    color: '#0EA5E9',
    icon: 'Receipt',
    group: 'Government',
  },
  {
    key: 'OTHER',
    label: 'Other Debt Investment',
    short: 'Other',
    description: 'Any other debt instrument',
    isRecurring: false,
    principalLabel: 'Principal',
    defaultRate: 7,
    defaultTermMonths: 12,
    color: '#94A3B8',
    icon: 'CircleDollarSign',
    group: 'Other',
  },
];

export function categoryMeta(key: InvestmentCategory): CategoryMeta {
  return CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[0];
}
