import { money, rateNote } from './currency.js';
import { labels } from './runwayEngine.js';

const decimal = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
export const number = value => decimal.format(value);
export const pct = value => value === null ? '—' : number(value) + '%';

export function duration(months) {
  if (!Number.isFinite(months)) return 'Tidak berkurang';
  if (months > 0 && months < 0.01) return '< 0,01 bulan';
  return number(months) + ' bulan';
}

export function withoutIncome(report) {
  if (!Number.isFinite(report.runway.grossMonths)) return 'Tanpa pengeluaran';
  if (!report.runway.grossMonths && report.cashReserve > 0) return '< 0,01 bulan';
  return duration(report.runway.grossMonths);
}

export function summary(r) {
  const amount = money(Math.abs(r.netCashflow), r.currency);
  if (r.status === 'SURPLUS') return 'Saldo bertambah ' + amount + ' per bulan.';
  if (r.status === 'BREAKEVEN') return 'Pemasukan dan pengeluaran seimbang. Saldo tetap.';
  if (r.runway.depletionMonth === 0) return 'Saldo sudah nol. Kekurangan ' + amount + ' per bulan.';
  return 'Saldo berkurang ' + amount + ' per bulan.';
}

export function generateTextAuditReport(r) {
  const m = n => money(n, r.currency);
  const rules = Object.values(r.rule503020);
  const rows = [
    'Runway · Laporan arus kas (' + r.currency + ')', summary(r),
    'Saldo awal             ' + m(r.cashReserve),
    'Pemasukan bulanan      ' + m(r.monthlyIncome),
    'Pengeluaran bulanan    ' + m(r.grossBurnRate),
    'Pengeluaran per hari   ' + m(r.dailyBurnRate),
    'Arus kas bersih        ' + money(r.netCashflow, r.currency, true),
    'Pemakaian cadangan     ' + m(r.netBurnRate) + ' per bulan',
    'Daya tahan dana        ' + duration(r.runway.depletionMonth ?? Infinity),
    'Tanpa pemasukan        ' + withoutIncome(r),
    'Porsi pengeluaran      ' + pct(r.expenseRatio),
    'Tabungan bersih        ' + pct(r.savingsRate) + ' dari pemasukan',
    '', 'Pengeluaran bulanan | Kelompok | Nominal | Porsi pengeluaran | Porsi pemasukan',
    ...r.expenses.map(e => [e.category, labels[e.bucket], m(e.amount), pct(e.shareOfExpenses),
      pct(e.shareOfIncome)].join(' | ')),
    '', 'Acuan anggaran ' + rules.map(b => b.targetPct).join('/'),
    'Kelompok | Nominal | Aktual | Acuan',
    ...rules.map(b => [b.label, m(b.amount), pct(b.actualPct), pct(b.targetPct)].join(' | ')),
    'Alokasi tabungan mencakup transfer dan sisa pemasukan positif. Tabungan bersih memperhitungkan defisit.',
    '', 'Bulan | Saldo | Kekurangan kumulatif',
    ...r.projection.map(p => [p.month, m(p.balance), m(p.shortfall)].join(' | ')),
    '', 'Estimasi memakai arus kas tetap, 30 hari per bulan. Persentase tanpa dasar ditandai —.',
    rateNote, 'Nominal ditampilkan dalam mata uang pilihan dan dibulatkan hingga dua desimal.',
  ];
  return rows.join('\n');
}

export function exportSimulation(result) {
  const { current, alternative, incomeChange, cut, name, modified } = result;
  const sections = [
    result.isExample ? (modified ? 'Data diubah dari contoh ' : 'Contoh ') + name : name,
    'Kondisi awal', generateTextAuditReport(current),
  ];
  if (cut || incomeChange) sections.push(
    'Simulasi · Perubahan pemasukan ' + pct(incomeChange) + ', penghematan ' + pct(cut),
    generateTextAuditReport(alternative)
  );
  return sections.join('\n\n');
}
