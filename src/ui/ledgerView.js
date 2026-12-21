import { formatCurrency, getCurrencyConfig, money, rateNote } from '../core/currency.js';
import { duration, number, pct, summary, withoutIncome } from '../core/exporter.js';
import { labels } from '../core/runwayEngine.js';
import { balanceText, setupChart } from './chart.js';

export const byId = id => document.getElementById(id);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function icon(name) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  node.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(node.namespaceURI, 'use');
  use.setAttribute('href', '#' + name);
  node.append(use);
  return node;
}

export function inputValue(amount, currency) {
  return formatCurrency(amount, currency, { hideSymbol: true, decimals: Number.isInteger(amount) ? 0 : 2 });
}

function renderInputs(plan, current) {
  const { currency } = plan;
  const name = byId('scenario-select');
  name.value = plan.id;
  for (const option of name.options) {
    if (option.value === 'EMPTY') {
      option.textContent = option.selected ? 'Data sendiri' : 'Mulai dari nol';
      continue;
    }
    option.textContent = (option.selected && plan.modified ? 'Diubah · ' : 'Contoh · ') + option.dataset.name;
  }
  const reset = byId('reset-data');
  reset.title = plan.id === 'EMPTY' ? 'Kosongkan data' : 'Pulihkan data contoh';
  reset.setAttribute('aria-label', reset.title);
  byId('currency-select').value = currency;
  document.querySelectorAll('.amount span:first-child').forEach(span => span.textContent = getCurrencyConfig(currency).symbol);
  for (const [key, amount] of [['income',current.monthlyIncome], ['reserve',current.cashReserve]]) {
    const field = byId('input-' + key);
    if (document.activeElement !== field && !field.hasAttribute('aria-invalid')) field.value = inputValue(amount, currency);
  }
  byId('gross').textContent = inputValue(current.grossBurnRate, currency);
  byId('months').value = plan.months;
  byId('income-pct').textContent = (plan.incomeChange > 0 ? '+' : '') + pct(plan.incomeChange);
  byId('stop-income').checked = plan.incomeChange === -100;
  byId('cut-pct').textContent = pct(plan.cut);
  for (const [id, value] of [['income-change', plan.incomeChange], ['cut', plan.cut]]) {
    const el = byId(id);
    el.value = value;
    el.setAttribute('aria-valuetext', pct(value));
    el.parentElement.style.setProperty('--fill', (value - el.min) / (el.max - el.min) * 100 + '%');
  }
}

function horizon(report) {
  const months = report.runway.depletionMonth;
  const node = element('span', undefined, 'horizon');
  if (months === null) {
    node.textContent = 'Tidak berkurang';
    node.classList.add('stable');
  } else {
    const value = duration(months).replace(' bulan', '');
    node.append(element('strong', value), element('span', 'bulan'));
    if (value.length > 5) node.classList.add('long');
  }
  return node;
}

function renderPrimary({ current, alternative, cut, incomeChange }) {
  const { currency } = current;
  const runway = byId('runway');
  const changed = current.netCashflow !== alternative.netCashflow;
  const before = current.runway.depletionMonth;
  const after = alternative.runway.depletionMonth;
  const compare = changed && (before !== null || after !== null);
  runway.replaceChildren(element('span', 'Kondisi awal', 'sr'), horizon(current));
  if (compare) runway.append(icon('arrow'), element('span', 'Simulasi', 'sr'), horizon(alternative));
  const delta = alternative.netCashflow - current.netCashflow;
  let message = summary(alternative);
  if (changed) {
    const change = incomeChange || !cut ? 'Arus kas ' + (delta > 0 ? 'naik ' : 'turun ') : 'Hemat ';
    message = change + money(Number(Math.abs(delta).toFixed(2)), currency) + ' per bulan. ';
    if (before !== null && after !== null && Math.abs(after - before) >= 0.01) {
      message += 'Dana bertahan ' + duration(Math.abs(after - before)) + (after > before ? ' lebih lama.' : ' lebih singkat.');
    } else message += summary(alternative);
  }
  byId('insight').textContent = message;
  byId('current-summary').textContent = 'Simulasi · ' + duration(after ?? Infinity);
  byId('saving-hint').textContent = cut ?
    'Pengeluaran simulasi ' + money(alternative.grossBurnRate, currency) + ' per bulan.' :
    'Penghematan berlaku untuk semua kategori.';
  const metrics = byId('metrics');
  metrics.replaceChildren();
  for (const [title, getter] of [
    ['Pengeluaran per bulan', r => money(r.grossBurnRate, currency)],
    ['Arus kas per bulan', r => money(r.netCashflow, currency, true)],
    ['Tanpa pemasukan', withoutIncome],
  ]) {
    const pair = element('div');
    const data = element('dd');
    const tone = title.startsWith('Arus') ? alternative.status.toLowerCase() : '';
    data.append(element('strong', getter(alternative), tone));
    data.append(element('span', 'Awal ' + getter(current)));
    pair.append(element('dt', title), data);
    metrics.append(pair);
  }
  byId('context').textContent = 'Pemasukan simulasi ' + money(alternative.monthlyIncome, currency) +
    ' per bulan. ' + summary(alternative) + ' Pengeluaran rata-rata ' + money(alternative.dailyBurnRate, currency) + ' per hari.';
}

function renderExpenses(current) {
  const list = byId('items');
  list.replaceChildren();
  if (!current.expenses.length) list.append(element('li', 'Belum ada pengeluaran. Tambahkan kategori pertama.', 'empty'));
  for (const item of current.expenses) {
    const row = element('li');
    const category = element('div', item.category, 'category');
    category.append(element('span', labels[item.bucket]));
    const bar = element('div', undefined, 'track');
    const fill = element('div');
    fill.style.width = (item.shareOfExpenses ?? 0) + '%';
    bar.append(fill);
    row.append(category, bar, element('span', pct(item.shareOfExpenses), 'share'),
      element('strong', money(item.amount, current.currency), 'sum'));
    for (const [action, title] of [['edit', 'Ubah'], ['trash','Hapus']]) {
      const btn = element('button', undefined, 'icon');
      btn.type = 'button';
      btn.dataset[action] = item.sourceIndex;
      btn.title = title + ' ' + item.category;
      btn.setAttribute('aria-label', btn.title);
      btn.append(icon(action));
      row.append(btn);
    }
    list.append(row);
  }
  byId('total').textContent = 'Total ' + money(current.grossBurnRate, current.currency) +
    (current.expenseRatio === null ? '' : ' · ' + pct(current.expenseRatio) + ' dari pemasukan');
}

function renderBudget(current) {
  const container = byId('allocation');
  const rules = Object.values(current.rule503020);
  byId('net-savings').textContent = current.savingsRate === null ? '' :
    'Tabungan bersih ' + pct(current.savingsRate) + ' dari pemasukan, setelah memperhitungkan surplus atau defisit.';
  const max = Math.max(100, ...rules.map(r => r.actualPct ?? 0));
  container.replaceChildren();
  if (current.expenseRatio === null) container.append(element('p', 'Isi pemasukan untuk membandingkan persentase.'));
  for (const rule of rules) {
    const row = element('div', undefined, 'budget-row');
    row.append(element('strong', rule.label), element('span', money(rule.amount, current.currency)));
    const track = element('div', undefined, 'track');
    const fill = element('div');
    fill.style.width = (rule.actualPct ?? 0) / max * 100 + '%';
    const target = element('i');
    target.style.left = rule.targetPct / max * 100 + '%';
    track.append(fill, target);
    row.append(track, element('span', 'Aktual ' + pct(rule.actualPct)), element('span', 'Acuan ' + pct(rule.targetPct)));
    container.append(row);
  }
}

function renderBalances({current, alternative}) {
  byId('monthly').replaceChildren(...current.projection.map((point, i) => {
    const row = element('tr');
    const label = element('th', i ? number(i) : 'Kini');
    label.scope = 'row';
    row.append(label, element('td', balanceText(point, current.currency)),
      element('td', balanceText(alternative.projection[i], current.currency)));
    return row;
  }));
}

export function setupView() {
  const plot = setupChart();
  let last;
  byId('rate').textContent = rateNote;
  return function render(plan, result) {
    renderInputs(plan, result.current);
    renderPrimary(result);
    plot(result);
    if (last?.expenses !== plan.expenses || last.currency !== plan.currency ||
        last.monthlyIncome !== plan.monthlyIncome || last.incomeCurrency !== plan.incomeCurrency) {
      renderExpenses(result.current);
    }
    if (!byId('budget').hidden) renderBudget(result.current);
    if (!byId('balances').hidden) renderBalances(result);
    last = plan;
  };
}
