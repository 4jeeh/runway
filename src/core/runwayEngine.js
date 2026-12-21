import { cents, fromUnits, getCurrencyConfig, toUnits } from './currency.js';

export const DAYS_PER_MONTH = 30;

export const BUCKET_TYPES = Object.freeze({
  NEEDS: 'NEEDS',
  WANTS: 'WANTS',
  SAVINGS: 'SAVINGS',
});

export const RULE_50_30_20_TARGETS = Object.freeze({
  NEEDS: 50.0,
  WANTS: 30.0,
  SAVINGS: 20.0,
});

const NEEDS_KEYWORDS = [
  'sewa', 'kos', 'makan', 'listrik', 'transportasi', 'kesehatan',
  'housing',
  'rent',
  'dorm',
  'mortgage',
  'utilities',
  'electric',
  'water',
  'internet',
  'groceries',
  'food',
  'meals',
  'transit',
  'transport',
  'commute',
  'fuel',
  'tuition',
  'academic',
  'books',
  'healthcare',
  'medical',
  'insurance',
  'debt',
  'loan',
];

const SAVINGS_KEYWORDS = [
  'tabungan', 'darurat',
  'saving',
  'savings',
  'emergency',
  'reserve',
  'invest',
  'investment',
  'etf',
  'index',
  'treasury',
  'pension',
  'retirement',
];

/**
 * Infer 50/30/20 bucket classification ('NEEDS' | 'WANTS' | 'SAVINGS') from category label.
 * @param {string} category - Expense category name
 * @param {string} [explicitBucket] - Optional explicit override
 * @returns {'NEEDS' | 'WANTS' | 'SAVINGS'}
 */
export function classifyCategoryBucket(category, explicitBucket) {
  if (explicitBucket) {
    const upper = String(explicitBucket).trim().toUpperCase();
    if (BUCKET_TYPES[upper]) {
      return BUCKET_TYPES[upper];
    }
  }
  const lower = String(category || '').trim().toLowerCase();
  if (SAVINGS_KEYWORDS.some((kw) => lower.includes(kw))) {
    return BUCKET_TYPES.SAVINGS;
  }
  if (NEEDS_KEYWORDS.some((kw) => lower.includes(kw))) {
    return BUCKET_TYPES.NEEDS;
  }
  return BUCKET_TYPES.WANTS;
}

/**
 * Check if a category already exists in the ledger (case-insensitive).
 * @param {Array<{category: string}>} expenses - Existing expense items
 * @param {string} category - Candidate category name
 * @returns {boolean}
 */
export function isDuplicateCategory(expenses, category) {
  const target = String(category || '').trim().toLowerCase();
  if (!target) return false;
  return expenses.some((item) => String(item.category || '').trim().toLowerCase() === target);
}


export const labels = { NEEDS: 'Kebutuhan', WANTS: 'Keinginan', SAVINGS: 'Tabungan' };

export function normalizeExpenseItem(item) {
  const category = typeof item?.category === 'string' ? item.category.trim().replace(/\s+/g, ' ') : '';
  if (!category || category.length > 80) throw new Error('Isi nama kategori dengan 1 sampai 80 karakter.');
  return {
    category,
    amount: Number(cents(item.amount)) / 100,
    bucket: classifyCategoryBucket(category, item.bucket),
  };
}

function percent(n, d) {
  if (d === 0n) return null;
  const magnitude = n < 0n ? -n : n;
  const rounded = (magnitude * 10000n + d / 2n) / d;
  return Number(n < 0n ? -rounded : rounded) / 100;
}

function horizon(reserve, gross, burn) {
  const months = rate => rate ? Number(reserve) / Number(rate) : Infinity;
  const roundedRatio = (rate, factor) => Number((reserve * BigInt(factor) + rate / 2n) / rate);
  const days = rate => rate ? roundedRatio(rate, DAYS_PER_MONTH) : Infinity;
  const rounded = rate => rate ? roundedRatio(rate, 100) / 100 : Infinity;
  return {
    grossMonths: rounded(gross), grossDays: days(gross),
    netMonths: rounded(burn), netDays: days(burn),
    depletionMonth: burn ? months(burn) : null,
    primaryMonths: rounded(burn || gross), primaryDays: days(burn || gross),
    primaryMode: burn ? 'DEFICIT_DEPLETION_HORIZON' : 'ZERO_INCOME_AUTONOMY',
  };
}

function allocation(income, totals, targets, cashflow, value) {
  const keys = Object.keys(BUCKET_TYPES);
  if (!keys.every(key => Number.isInteger(targets[key]) && targets[key] >= 0) ||
      keys.reduce((sum, key) => sum + targets[key], 0) !== 100) {
    throw new RangeError('Gunakan persentase bulat dengan total 100%.');
  }
  return Object.fromEntries(keys.map(bucket => {
    const savings = bucket === 'SAVINGS';
    const actual = totals[bucket] + (savings && cashflow > 0n ? cashflow : 0n);
    const targetPct = targets[bucket];
    const target = (income * BigInt(targetPct) + 50n) / 100n;
    const actualPct = percent(actual, income);
    const met = savings ? actual >= target && cashflow >= 0n : actual <= target;
    const status = !income ? 'UNAVAILABLE' : met ? 'OPTIMAL' :
      savings ? 'DEFICIT_OR_UNDERSAVED' : 'OVERBUDGET';
    return [bucket.toLowerCase(), {
      bucket, label: labels[bucket], amount: value(actual), actualPct, targetPct,
      targetAmount: value(target), varianceAmount: value(actual - target),
      variancePct: actualPct === null ? null : Number((actualPct - targetPct).toFixed(2)), status,
    }];
  }));
}

function projection(reserve, flow, months, value) {
  if (!Number.isInteger(months) || months < 1 || months > 120) {
    throw new RangeError('Pilih periode 1 sampai 120 bulan.');
  }
  return Array.from({length: months + 1}, (_, month) => {
    const total = reserve + BigInt(month) * flow;
    return { month, balance: total > 0n ? value(total) : 0, shortfall: total < 0n ? value(-total) : 0 };
  });
}

export function analyzeFinancialLedger(input = {}) {
  const { monthlyIncome = 0, cashReserve = 0, expenses = [], months = 12,
    targets = RULE_50_30_20_TARGETS } = input;
  const currency = getCurrencyConfig(input.currency).code;
  const value = amount => fromUnits(amount, currency);
  const income = toUnits(monthlyIncome, input.incomeCurrency ?? currency);
  const reserve = toUnits(cashReserve, input.reserveCurrency ?? currency);
  const names = new Set();
  const totals = { NEEDS: 0n, WANTS: 0n, SAVINGS: 0n };
  const entries = expenses.map((raw, index) => {
    const item = normalizeExpenseItem(raw);
    const key = item.category.toLowerCase();
    if (names.has(key)) throw new Error('Nama kategori sudah digunakan.');
    names.add(key);
    const units = toUnits(item.amount, raw.currency ?? currency);
    totals[item.bucket] += units;
    return { ...item, units, sourceIndex: index };
  });
  const gross = totals.NEEDS + totals.WANTS + totals.SAVINGS;
  const cashflow = income - gross;
  const burn = cashflow < 0n ? -cashflow : 0n;
  const sorted = entries
    .sort((a, b) => Number(b.units - a.units))
    .map(({category, bucket, units, sourceIndex}, i) => ({
      category, bucket, sourceIndex, index: i + 1, amount: value(units),
      shareOfExpenses: percent(units, gross), shareOfIncome: percent(units, income),
    }));
  const rule503020 = allocation(income, totals, targets, cashflow, value);
  return {
    currency, monthlyIncome: value(income), cashReserve: value(reserve),
    grossBurnRate: value(gross), dailyBurnRate: fromUnits(gross, currency, DAYS_PER_MONTH),
    netBurnRate: value(burn), dailyNetBurnRate: fromUnits(burn, currency, DAYS_PER_MONTH),
    netCashflow: value(cashflow), expenseRatio: percent(gross, income), margin: percent(cashflow, income),
    status: burn ? 'DEFICIT' : cashflow > 0n ? 'SURPLUS' : 'BREAKEVEN',
    runway: horizon(reserve, gross, burn), rule503020,
    savingsRate: percent(totals.SAVINGS + cashflow, income), savingsTransfers: value(totals.SAVINGS),
    expenses: sorted, highestExpense: gross ? sorted[0] : null,
    projection: projection(reserve, cashflow, months, value),
  };
}
