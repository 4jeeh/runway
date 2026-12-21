import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { generateTextAuditReport, exportSimulation } from '../src/core/exporter.js';
import { createPlan, changeCurrency, simulate, updateAmount, changeExpense } from '../src/core/simulator.js';
import { SIMULATION_SCENARIOS } from '../src/core/scenarios.js';

test('Data sendiri dimulai tanpa angka contoh dan diberi label dalam ekspor', () => {
  const empty = createPlan('EMPTY');
  assert.equal(empty.expenses.length, 0);
  assert.equal(empty.cashReserve, 0);
  assert.equal(empty.monthlyIncome, 0);
  assert.match(exportSimulation(simulate(empty)), /^Data sendiri/);
});

test('Semua preset memakai laporan dasar yang sama di web, teks, dan CLI', () => {
  const cli = execFileSync(process.execPath, ['src/cli.js'], { encoding: 'utf8' });
  for (const id of Object.keys(SIMULATION_SCENARIOS)) {
    const plan = createPlan(id);
    const result = simulate(plan);
    const text = generateTextAuditReport(result.current);
    assert.ok(cli.includes(text));
    assert.ok(exportSimulation(result).includes(text));
    assert.equal(result.current.status, result.alternative.status);
    assert.doesNotMatch(text, /undefined|Infinity|NaN|INFINITE|null/);
  }
});

test('Nama, jenis, dan nominal kategori pada contoh defisit terjaga', () => {
  const { expenses } = createPlan('DEFICIT_USD');
  for (const [category, amount, bucket] of [
    ['Makan dan hiburan', 780, 'WANTS'], ['Langganan digital', 340, 'WANTS'],
    ['Transportasi', 390, 'NEEDS'],
  ]) {
    const item = expenses.find(e => e.category === category);
    assert.equal(item.amount, amount);
    assert.equal(item.bucket, bucket);
  }
});

test('Pergantian mata uang tidak mengubah dana, pembulatan, atau status', () => {
  let plan = createPlan('ACADEMIC_IDR');
  const initial = simulate(plan);
  for (let i = 0; i < 50; i++) {
    for (const code of ['USD', 'EUR', 'IDR']) {
      plan = changeCurrency(plan, code);
      assert.deepEqual(simulate(plan).current.runway, initial.current.runway);
    }
  }
  assert.deepEqual(simulate(plan), initial);
  plan = updateAmount(changeCurrency(plan, 'EUR'), 'monthlyIncome', 10.21);
  const roundTrip = changeCurrency(changeCurrency(plan, 'IDR'), 'EUR');
  assert.equal(simulate(roundTrip).current.monthlyIncome, 10.21);
  assert.equal(simulate(changeCurrency(plan, 'IDR')).current.cashReserve, 19500000);
});

test('Penghematan 10%, lalu tanpa pemasukan, tidak mengubah data awal', () => {
  const plan = createPlan('DEFICIT_USD');
  const original = structuredClone(plan);
  const result = simulate({ ...plan, cut: 10 });
  assert.equal(result.current.runway.netMonths, 6);
  assert.equal(result.alternative.runway.netMonths, 12);
  assert.equal(result.alternative.netBurnRate, 400);
  assert.equal(result.alternative.projection[6].balance, 2400);
  assert.match(exportSimulation(result), /12 bulan/);
  const loss = simulate({ ...plan, incomeChange: -100 });
  assert.equal(loss.alternative.runway.netMonths, result.current.runway.grossMonths);
  assert.doesNotMatch(exportSimulation(loss), /undefined|Infinity|NaN|INFINITE|null/);
  assert.deepEqual(plan, original);
  assert.throws(() => simulate({ ...plan, cut: 110 }));
  assert.throws(() => simulate({ ...plan, incomeChange: -101 }));
});

test('Ubah, tambah, dan hapus kategori tanpa mengubah preset', () => {
  const plan = createPlan('DEFICIT_USD');
  const added = changeExpense(plan, null, { category: 'Bensin', amount: 25, bucket: 'NEEDS' });
  assert.equal(simulate(added).current.grossBurnRate, 4025);
  const edited = changeExpense(added, 6, { ...added.expenses[6], amount: 50 });
  assert.equal(simulate(edited).current.grossBurnRate, 4050);
  assert.deepEqual(changeExpense(edited, 6, null).expenses, plan.expenses);
  assert.equal(createPlan('DEFICIT_USD').expenses.length, 6);
});
