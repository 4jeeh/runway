import { money } from '../core/currency.js';
import { duration } from '../core/exporter.js';

const ns = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, text) {
  const el = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  if (text) el.textContent = text;
  return el;
}

function scale(peak, currency) {
  const rough = peak / 5;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n * power >= rough) * power;
  const [factor, suffix] = [[1e12, ' T'], [1e9, ' M'], [1e6, ' jt'], [1e3, ' rb']]
    .find(([n]) => step >= n && peak >= 10000) ?? [1, ''];
  const format = n => {
    const value = n / factor;
    return money(value, currency).replace(/([.,]\d)0$/, (s, part) => Number.isInteger(value) ? s : part) + suffix;
  };
  const intervals = Math.ceil(peak / step);
  const ticks = Array.from({length: intervals + 1}, (_, i) => i * step);
  return { max: step * intervals, labels: ticks.map(n => n ? format(n) : '0') };
}

function axis(svgNode, width, height, peak, currency, months) {
  const { max, labels } = scale(peak, currency);
  const left = 12 + Math.max(...labels.map(s => s.length)) * 7;
  const right = width - 16;
  const bottom = height - 32;
  const x = month => left + (right - left) * month / months;
  const y = amount => bottom - (bottom - 14) * amount / max;
  labels.forEach((label, i) => {
    const yy = y(max * i / (labels.length - 1));
    svgNode.append(
      svg('line', { x1: left, x2: right, y1: yy, y2: yy, class: i ? 'grid' : 'axis' }),
      svg('text', { x: left - 10, y: yy + 4, 'text-anchor': 'end' }, label)
    );
  });
  const step = months / (width < 440 ? 3 : 6);
  for (let i = 0; i <= months; i += step) {
    svgNode.append(svg('text', { x: x(i), y: height - 5, 'text-anchor': 'middle' }, i ? String(i) : 'Kini'));
  }
  return { left, right, bottom, x, y };
}

function line(graph, report, coords, style, fill, labelLift) {
  const { x, y, bottom, left, right } = coords;
  const end = report.projection.at(-1);
  const zero = report.runway.depletionMonth;
  const depleted = zero !== null && zero <= end.month;
  const xEnd = x(depleted ? zero : end.month);
  const yEnd = y(depleted ? 0 : end.balance);
  const d = 'M ' + left + ' ' + y(report.cashReserve) + ' L ' + xEnd + ' ' + yEnd;
  if (fill) graph.append(svg('path', { d: d + ' V ' + bottom + ' H ' + left + ' Z', class: 'area' }));
  graph.append(svg('path', { d, class: style + ' series' }));
  if (depleted) {
    const label = (right < 450 ? '' : 'Habis ') + duration(zero).replace('bulan', 'bln');
    const anchor = xEnd < left + 60 ? 'start' : xEnd > right - 60 ? 'end' : 'middle';
    const tx = anchor === 'start' ? xEnd + 5 : anchor === 'end' ? xEnd - 5 : xEnd;
    graph.append(svg('line', { x1: xEnd, x2: xEnd, y1: bottom - labelLift, y2: bottom, class: 'stem ' + style }),
      svg('text', { x: tx, y: bottom - labelLift - 6, 'text-anchor': anchor, class: style + ' end-label' }, label));
  }
  graph.append(svg('circle', {cx: xEnd, cy: yEnd, r: 5, class: style + ' point'}));
  return xEnd;
}

export function balanceText(point, currency) {
  return point.shortfall ? 'Kurang ' + money(point.shortfall, currency) : money(point.balance, currency);
}

export function setupChart() {
  const graph = document.querySelector('#chart');
  const range = document.querySelector('#cursor');
  const tip = document.querySelector('#tooltip');
  const view = graph.parentElement;
  let result, coords, marker;
  const hide = () => {
    tip.hidden = true;
    marker?.setAttribute('visibility', 'hidden');
  };
  function show(month) {
    const { current, alternative } = result;
    range.value = month;
    const px = coords.x(month);
    marker.replaceChildren(svg('line', {x1: px, x2: px, y1: 8, y2: coords.bottom, class: 'guide'}));
    const title = document.createElement('strong');
    title.textContent = month ? 'Bulan ke-' + month : 'Saat ini';
    tip.replaceChildren(title);
    for (const [report, label, cls] of [[current, 'Awal', 'base'], [alternative, 'Simulasi', 'sim']]) {
      const p = report.projection[month];
      const row = document.createElement('div');
      row.textContent = label + ' · ' + balanceText(p, report.currency);
      tip.append(row);
      if (!p.shortfall) marker.append(svg('circle', {cx: px, cy: coords.y(p.balance), r: 5, class: cls + ' point'}));
    }
    marker.setAttribute('visibility', 'visible');
    range.setAttribute('aria-valuetext', Array.from(tip.children, el => el.textContent).join('. '));
    tip.hidden = false;
    tip.style.left = Math.max(0, Math.min(px + 12, view.clientWidth - tip.offsetWidth)) + 'px';
  }
  function draw() {
    if (!result || !view.clientWidth) return;
    const { current, alternative } = result;
    const width = view.clientWidth;
    const height = view.clientHeight;
    const months = current.projection.length - 1;
    range.max = months;
    graph.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    graph.replaceChildren();
    const peak = Math.max(current.cashReserve, current.projection.at(-1).balance, alternative.projection.at(-1).balance);
    coords = axis(graph, width, height, Math.max(peak, 1), current.currency, months);
    const identical = current.netCashflow === alternative.netCashflow || !peak;
    document.querySelector('.legend').classList.toggle('same', identical);
    document.querySelector('#alt-label').textContent = identical ? 'Proyeksi saldo sama' : 'Simulasi';
    if (!peak) {
      graph.replaceChildren(svg('text', { x: width / 2, y: height / 2, 'text-anchor': 'middle' }, 'Saldo tetap nol selama ' + months + ' bulan.'));
    }
    const end = line(graph, alternative, coords, 'sim', true, 30);
    if (!identical) {
      const near = Math.abs(end - coords.x(current.runway.depletionMonth ?? months)) < (width < 450 ? 88 : 122);
      line(graph, current, coords, 'base', false, near ? 61 : 30);
    }
    graph.append(svg('circle', { cx: coords.left, cy: coords.y(current.cashReserve), r: 5, class: 'sim point' }));
    marker = svg('g', {});
    graph.append(marker);
    range.style.left = coords.left + 'px';
    range.style.width = coords.right - coords.left + 'px';
    range.removeAttribute('aria-valuetext');
    if (document.activeElement === range) show(Number(range.value));
    else hide();
  }
  view.addEventListener('pointermove', e => {
    if (!coords || e.pointerType !== 'mouse') return;
    const px = e.clientX - view.getBoundingClientRect().left;
    if (px < coords.left || px > coords.right) return hide();
    show(Math.round((px - coords.left) * range.max / (coords.right - coords.left)));
  });
  view.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') hide();
  });
  document.addEventListener('pointerdown', event => {
    if (!view.contains(event.target)) hide();
  });
  for (const event of ['input', 'focus', 'pointerdown']) range.addEventListener(event, () => show(Number(range.value)));
  range.addEventListener('blur', hide);
  range.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  new ResizeObserver(draw).observe(view);
  return data => { result = data; draw(); };
}
