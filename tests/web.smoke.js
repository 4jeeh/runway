import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { preview } from 'vite';
import { createPlan, simulate } from '../src/core/simulator.js';
import { SIMULATION_SCENARIOS } from '../src/core/scenarios.js';
import { exportSimulation } from '../src/core/exporter.js';

let browser, server, url;
before(async () => {
  server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
  url = server.resolvedUrls.local[0];
  browser = await chromium.launch({ channel: process.env.RUNWAY_BROWSER || 'chrome' });
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function open(t, width) {
  const context = await browser.newContext({
    viewport: { width, height: width < 450 ? 844 : 900 },
    reducedMotion: 'reduce',
    hasTouch: width < 450,
  });
  const page = await context.newPage();
  const errors = [];
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (['warning', 'error'].includes(msg.type())) errors.push(msg.text());
  });
  page.setDefaultTimeout(5000);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector('#chart .series');
  return page;
}

async function checkLayout(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.equal(overflow, 0);
  assert.doesNotMatch(await page.innerText('body'), /NaN|Infinity|undefined|null/);
}

async function checkAxe(page) {
  const { violations } = await new AxeBuilder({page}).analyze();
  assert.deepEqual(violations.map(v => [v.id, v.nodes.map(n => n.target)]), []);
}

for (const width of [320, 390, 768, 1024, 1440]) {
  test('Lebar halaman, aksesibilitas, dan nominal besar ' + width + 'px', async t => {
    const page = await open(t, width);
    await checkLayout(page);
    await checkAxe(page);
    assert.equal(await page.locator('#chart .series').count(), 2);
    await page.selectOption('#scenario-select', 'ACADEMIC_IDR');
    await page.fill('#input-reserve', '999999999999,99');
    await page.fill('#input-income', '400000000000');
    await page.selectOption('#months', '36');
    await page.click('[data-view="balances"]');
    assert.equal(await page.locator('#monthly tr').count(), 37);
    await checkLayout(page);
    await page.click('[data-view="budget"]');
    await checkLayout(page);
  });
}

test('Grafik, perubahan arus kas, nol, validasi, dan undo dengan papan ketik', async t => {
  const page = await open(t, 1024);
  const text = id => page.innerText(id);
  assert.match(await text('#insight'), /6 bulan lebih lama/);
  await page.focus('#cursor');
  await page.keyboard.press('ArrowRight');
  assert.match(await text('#tooltip'), /Bulan ke-1.*Awal · \$4,000.*Simulasi · \$4,400/s);
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#tooltip'));
  await page.click('#reset-sim');
  await page.check('#stop-income');
  assert.match(await text('#runway'), /1,2/);
  await page.click('#undo-btn');
  assert.ok(!await page.isChecked('#stop-income'));
  await page.press('#income-change', 'End');
  assert.match(await text('#insight'), /bertambah/);
  await page.press('#cut', 'End');
  assert.match(await text('#metrics'), /Tanpa pengeluaran/);
  await page.click('#reset-sim');
  await page.fill('#input-income', '-10');
  assert.ok(await page.isDisabled('#export-txt-btn'));
  assert.ok(await page.isVisible('#error-income'));
  await page.fill('#input-income', '0');
  await page.fill('#input-reserve', '0');
  assert.ok(await page.isEnabled('#export-txt-btn'));
  await page.click('[data-view="budget"]');
  assert.match(await text('#allocation'), /Isi pemasukan/);
  await checkLayout(page);
  await page.click('#reset-data');
  assert.equal(await page.inputValue('#input-reserve'), '4,800');
  await page.selectOption('#scenario-select', 'EMPTY');
  assert.equal(await page.innerText('#gross'), '0');
  assert.match(await page.textContent('#chart'), /Saldo tetap nol/);
  await page.click('#undo-btn');
  assert.equal(await page.innerText('#gross'), '4,000');
});

test('Sentuhan, kategori, teks aman, duplikat, hapus, acuan, dan daftar kosong', async t => {
  const page = await open(t, 390);
  await page.tap('#cursor');
  assert.ok(await page.isVisible('#tooltip'));
  assert.match(await page.innerText('#tooltip'), /Bulan ke-6/);
  await page.tap('#expense-jump');
  assert.ok(await page.isHidden('#tooltip'));
  await page.tap('#add');
  await checkAxe(page);
  await page.fill('#expense-category', '  SEWA apartemen ');
  await page.fill('#expense-amount', '10.50');
  await page.click('#edit-form button.primary');
  assert.match(await page.innerText('#form-error'), /sudah digunakan/);
  await page.fill('#expense-category', '<b>Internet</b>');
  await page.tap('#edit-form button.primary');
  assert.equal(await page.locator('#items b').count(), 0);
  assert.match(await page.innerText('#items'), /<b>Internet<\/b>/);
  assert.equal(await page.innerText('#gross'), '4,010.50');
  await page.click('[data-edit="6"]');
  await page.fill('#expense-amount', '120');
  await page.selectOption('#expense-bucket', 'WANTS');
  await page.click('#edit-form button.primary');
  assert.equal(await page.innerText('#gross'), '4,120');
  await page.click('[data-trash="6"]');
  assert.equal(await page.innerText('#gross'), '4,000');
  await page.tap('[data-view="budget"]');
  await page.click('#edit-targets');
  await page.fill('#needs', '60');
  await page.click('#edit-form button.primary');
  assert.match(await page.innerText('#form-error'), /total 100/);
  await page.fill('#wants', '20');
  await page.click('#edit-form button.primary');
  assert.match(await page.innerText('#allocation'), /Acuan 60%/);
  await checkAxe(page);
  await page.tap('[data-view="expenses"]');
  for (let i = 0; i < 6; i++) await page.locator('[data-trash]').first().click();
  assert.match(await page.innerText('#items'), /Belum ada/);
  await checkLayout(page);
});

test('Laporan unduhan sama dengan mesin, termasuk setelah konversi berulang', async t => {
  const page = await open(t, 1440);
  async function checkExport(plan) {
    const pending = page.waitForEvent('download');
    await page.click('#export-txt-btn');
    const stream = await (await pending).createReadStream();
    assert.equal(Buffer.concat(await stream.toArray()).toString(), exportSimulation(simulate(plan)));
  }
  await checkExport({ ...createPlan(), cut: 10 });
  for (const id of Object.keys(SIMULATION_SCENARIOS)) {
    await page.selectOption('#scenario-select', id);
    await checkExport(createPlan(id));
  }
  await page.selectOption('#scenario-select', 'ACADEMIC_IDR');
  for (let i = 0; i < 3; i++) {
    for (const code of ['USD', 'EUR', 'IDR']) await page.selectOption('#currency-select', code);
  }
  assert.equal(await page.inputValue('#input-income'), '6.500.000');
  assert.equal(await page.innerText('#gross'), '4.500.000');
  await checkExport(createPlan('ACADEMIC_IDR'));
});
