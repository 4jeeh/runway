import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeFinancialLedger as analyze } from '../src/core/runwayEngine.js';
import { SIMULATION_SCENARIOS as presets } from '../src/core/scenarios.js';
import { formatCurrency } from '../src/core/currency.js';
import { parseInput } from '../src/ui/input.js';

const expense = (amount, category = 'Rent') => ({ category, amount });
const plan = (monthlyIncome, cashReserve, ...values) =>
  analyze({ monthlyIncome, cashReserve, expenses: values.map((n, i) => expense(n, 'Item ' + i)) });

test('Tabungan bersih memperhitungkan defisit sekalipun ada transfer', () => {
  const report = analyze({ monthlyIncome: 100, expenses: [
    expense(110), { category: 'ETF', amount: 20, bucket: 'SAVINGS' },
  ] });
  assert.equal(report.rule503020.savings.actualPct, 20);
  assert.equal(report.savingsRate, -10);
  assert.equal(report.savingsTransfers, 20);
});

test('Pembulatan setengah ke atas untuk rata-rata dan durasi', () => {
  assert.equal(plan(0, 1, .45).dailyBurnRate, .02);
  assert.equal(plan(0, 107, 40).runway.netMonths, 2.68);
  assert.equal(plan(0, 107, 40).runway.grossMonths, 2.68);
});

test('Pemisah sesuai mata uang, dengan input desimal dan grup ribuan yang valid', () => {
  assert.equal(parseInput('12.345,67', 'IDR'), 12345.67);
  assert.equal(parseInput('12,345.67', 'USD'), 12345.67);
  assert.equal(parseInput('0,05', 'EUR'), .05);
  for (const raw of ['-', '-1', '100,0,0', '1e6', '1.2', '0,005', ' ']) {
    assert.throws(() => parseInput(raw, 'IDR'));
  }
});

test('Pemasukan nol tidak punya penyebut untuk rasio dan anggaran', () => {
  const r = plan(0, 100, 30);
  assert.equal(r.expenseRatio, null);
  assert.equal(r.savingsRate, null);
  assert.equal(r.rule503020.wants.actualPct, null);
  assert.equal(r.expenses[0].shareOfIncome, null);
  assert.equal(r.runway.netMonths, 3.33);
  assert.equal(r.runway.netMonths, r.runway.grossMonths);
  assert.equal(r.projection[4].balance, 0);
  assert.equal(r.projection[4].shortfall, 20);
});

test('Tanpa pengeluaran, saldo nol dan titik impas', () => {
  const empty = plan(0, 0);
  assert.equal(empty.status, 'BREAKEVEN');
  assert.equal(empty.runway.grossMonths, Infinity);
  assert.equal(empty.highestExpense, null);
  assert.equal(plan(10, 0).projection[12].balance, 120);
  assert.equal(plan(200, 0, 100).runway.grossMonths, 0);
  assert.equal(plan(0, 0, 50).runway.netMonths, 0);
  assert.equal(plan(100, 80, 100).projection[12].balance, 80);
});

test('Satu sen, pembulatan desimal, dan komposisi kategori', () => {
  assert.equal(plan(.3, 0, .1, .2).status, 'BREAKEVEN');
  assert.equal(plan(1.005, 0).monthlyIncome, 1.01);
  assert.equal(plan(100, 10, 100.001).status, 'BREAKEVEN');
  assert.equal(plan(100, 1, 100.01).runway.netMonths, 100);
  assert.deepEqual(plan(10, 10, 20, 60).expenses.map(x => x.shareOfExpenses), [75, 25]);
});

test('Presisi nominal besar dan batas aman', () => {
  assert.equal(plan(999999999999.99, 0, 1000000000000).netCashflow, -.01);
  assert.throws(() => plan(1e21, 0));
  assert.throws(() => plan(1, 1, 1e308, 1e308));
  assert.throws(() => formatCurrency(NaN));
});

test('Tolak nilai tidak valid di domain, termasuk duplikat dan mata uang asing', () => {
  for (const value of [-1, '', ' ', true, '12x', NaN, Infinity, null]) {
    assert.throws(() => plan(value, 10));
    assert.throws(() => plan(1, value));
    assert.throws(() => plan(1, 1, value));
  }
  assert.throws(() => analyze({ expenses: [expense(1), expense(0, ' rent ')] }));
  assert.throws(() => analyze({ currency: 'JPY' }));
});

test('Proyeksi memakai arus kas bertanda dan berhenti di nol', () => {
  const r = analyze(presets.DEFICIT_USD);
  assert.equal(r.projection[0].balance, r.cashReserve);
  assert.equal(r.projection[6].balance, 0);
  assert.equal(r.projection[7].shortfall, 800);
  for (const p of r.projection) {
    assert.equal(p.balance - p.shortfall, r.cashReserve + p.month * r.netCashflow);
  }
  assert.equal(plan(100, 105, 130).runway.depletionMonth, 3.5);
});

test('Sasaran anggaran dapat diubah dan harus berjumlah 100', () => {
  const input = { ...presets.SURPLUS_USD, targets: { NEEDS: 40, WANTS: 25, SAVINGS: 35 } };
  const r = analyze(input);
  assert.equal(r.rule503020.needs.status, 'OVERBUDGET');
  assert.equal(r.rule503020.savings.targetAmount, 1750);
  assert.equal(r.savingsRate, 40);
  assert.throws(() => analyze({ ...input, targets: { NEEDS: 40, WANTS: 25, SAVINGS: 20 } }));
});
