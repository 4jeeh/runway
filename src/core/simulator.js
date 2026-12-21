import { SIMULATION_SCENARIOS } from './scenarios.js';
import { getCurrencyConfig, scaleAmount } from './currency.js';
import { analyzeFinancialLedger, RULE_50_30_20_TARGETS } from './runwayEngine.js';

export function createPlan(id = 'DEFICIT_USD', emptyCurrency = 'IDR') {
  const preset = id === 'EMPTY' ? {
    id, name: 'Data sendiri', currency: emptyCurrency, monthlyIncome: 0, cashReserve: 0, expenses: [],
  } : SIMULATION_SCENARIOS[id];
  if (!preset) throw new RangeError('Pilih contoh yang tersedia.');
  const { currency } = preset;
  return {
    ...preset, expenses: preset.expenses.map(item => ({ ...item, currency })),
    incomeCurrency: currency, reserveCurrency: currency, modified: false,
    targets: RULE_50_30_20_TARGETS, months: 12, incomeChange: 0, cut: 0,
  };
}

export function changeCurrency(plan, code) {
  return { ...plan, currency: getCurrencyConfig(code).code };
}

export function updateAmount(plan, key, amount) {
  if (!['monthlyIncome', 'cashReserve'].includes(key)) throw new Error('Kolom tidak dikenal.');
  const source = key === 'monthlyIncome' ? 'incomeCurrency' : 'reserveCurrency';
  return { ...plan, [key]: amount, [source]: plan.currency, modified: true };
}

export function changeExpense(plan, index, item) {
  const expenses = plan.expenses.slice();
  if (item === null) expenses.splice(index, 1);
  else expenses[index ?? expenses.length] = { currency: plan.currency, ...item };
  return { ...plan, expenses, modified: true };
}

export function simulate(plan) {
  const { cut, incomeChange } = plan;
  if (![cut, incomeChange].every(Number.isInteger) || cut < 0 || cut > 100 ||
      incomeChange < -100 || incomeChange > 100) {
    throw new RangeError('Perubahan di luar batas simulasi.');
  }
  const current = analyzeFinancialLedger(plan);
  const alternative = !cut && !incomeChange ? current : analyzeFinancialLedger({
    ...plan,
    monthlyIncome: scaleAmount(plan.monthlyIncome, 100 + incomeChange),
    expenses: plan.expenses.map(item => ({ ...item, amount: scaleAmount(item.amount, 100 - cut) })),
  });
  return { current, alternative, cut, incomeChange, name: plan.name,
    isExample: plan.id !== 'EMPTY', modified: plan.modified };
}
