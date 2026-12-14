let chromium;
try { ({ chromium } = require('playwright')); }
catch { ({ chromium } = require('playwright-core')); }
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const password = process.env.SAVINGS_PASSWORD || '';
const source = process.env.SAVINGS_SOURCE || '';
const expectFile = process.env.SAVINGS_EXPECT || '';
const shots = process.env.SHOT_DIR || '/opt/cursor/artifacts';

const close = (actual, expected, label) => {
  assert.ok(Math.abs(Number(actual) - Number(expected)) < 0.001, `${label}: ${actual} != ${expected}`);
};

(async () => {
  fs.mkdirSync(shots, { recursive: true });
  const executablePath = ['/usr/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find((item) => fs.existsSync(item));
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:8000/index.html', { waitUntil: 'networkidle' });

  await page.locator('#tripDays').fill('5');
  await page.locator('input[name=tier][value=standard]').check();
  await page.locator('input[name=insurer][value=zurich]').check({ force: true });
  await page.waitForTimeout(200);
  const travel = await page.locator('#grandTotal').innerText();
  assert.match(travel, /380/, travel);
  await page.screenshot({ path: path.join(shots, 'travel-quote.png') });

  await page.locator('[data-product=home]').click();
  assert.equal(await page.locator('#homeQuote .grand-total strong').innerText(), 'HK$ 1,323.00');
  await page.locator('[data-product=helper]').click();
  assert.equal(await page.locator('#helperQuote .grand-total strong').innerText(), 'HK$ 946.00');
  assert.equal(await page.locator('.message-card').count(), 5);

  await page.locator('[data-product=accident]').click();
  assert.equal(await page.locator('#accidentY1').innerText(), 'HK$1,570');
  assert.equal(await page.locator('#accidentY2').innerText(), 'HK$1,570');
  await page.screenshot({ path: path.join(shots, 'accident-adult.png') });

  const card = () => page.locator('.person-card').first();
  await card().locator('select[data-field=occ]').selectOption('5');
  assert.equal(await card().locator('select[data-field=dOpt] option').count(), 2);
  assert.equal(await card().locator('select[data-field=hOpt] option').count(), 2);
  await card().locator('input[data-field=weekOn]').check();
  assert.equal(await page.locator('#accidentY1').innerText(), 'HK$6,350');

  await card().locator('input[data-field=weekOn]').uncheck();
  await card().locator('select[data-field=occ]').selectOption('1');
  await card().locator('select[data-field=dOpt]').selectOption('1');
  await card().locator('select[data-field=hOpt]').selectOption('1');
  await page.locator('#accidentAdd').click();
  await page.locator('.person-card').nth(1).locator('select[data-field=type]').selectOption('juvenile');
  await page.locator('.person-card').nth(1).locator('select[data-field=plan]').selectOption('A');
  await page.locator('#accidentAdd').click();
  await page.locator('.person-card').nth(2).locator('select[data-field=type]').selectOption('elder');
  await page.locator('.person-card').nth(2).locator('select[data-field=plan]').selectOption('A');
  await page.locator('.person-card').nth(2).locator('select[data-field=ec]').selectOption('1-2');
  await page.locator('input[name=accidentOffer][value="0.9"]').check({ force: true });
  await page.locator('input[name=accidentNcd][value="0.1"]').check({ force: true });
  assert.equal(await page.locator('#accidentY1').innerText(), 'HK$2,850');
  assert.equal(await page.locator('#accidentY2').innerText(), 'HK$2,850');
  const personPremiums = await page.locator('.accident-sheet[data-sheet=person] .accident-person-y1').allInnerTexts();
  assert.deepEqual(personPremiums, ['HK$601', 'HK$597', 'HK$1,652']);
  await page.screenshot({ path: path.join(shots, 'accident-family.png'), fullPage: true });

  while (await page.locator('.person-card').count() > 1) {
    await page.locator('.person-card').last().locator('button[data-field=remove]').click();
  }
  await page.locator('input[name=accidentOffer][value="1"]').check({ force: true });
  await page.locator('input[name=accidentNcd][value="0"]').check({ force: true });
  await card().locator('select[data-field=type]').selectOption('juvenile');
  await card().locator('select[data-field=plan]').selectOption('B');
  assert.equal(await page.locator('#accidentY1').innerText(), 'HK$1,500');
  await card().locator('select[data-field=type]').selectOption('elder');
  await card().locator('select[data-field=plan]').selectOption('B');
  await card().locator('select[data-field=ec]').selectOption('3-5');
  assert.equal(await page.locator('#accidentY1').innerText(), 'HK$5,040');
  assert.equal(await page.locator('#accidentY2').innerText(), 'HK$5,040');

  const wa = await page.locator('#accidentWa').inputValue();
  assert.match(wa, /5,040/);
  assert.match(wa, /隨心保/);
  await page.locator('[data-tone=warm]').click();
  assert.match(await page.locator('#accidentWa').inputValue(), /Hello/);
  assert.equal(await page.locator('.message-card').count(), 5);

  await page.locator('[data-product=savings]').click();
  assert.equal(await page.locator('#savingsPassword').isVisible(), true);
  assert.equal(await page.locator('#savSummary').count(), 0);
  assert.equal(await page.locator('#messages').isVisible(), false);
  await page.screenshot({ path: path.join(shots, 'savings-locked.png') });
  await page.locator('#savingsPassword').fill('not-the-password');
  await page.locator('#savingsUnlock').click();
  await page.locator('#savingsError').waitFor({ state: 'visible', timeout: 20000 });
  assert.match(await page.locator('#savingsError').innerText(), /不正確/);
  await page.screenshot({ path: path.join(shots, 'savings-wrong.png') });

  assert.ok(password, 'SAVINGS_PASSWORD is required for the unlock check');
  await page.locator('#savingsPassword').fill(password);
  await page.locator('#savingsUnlock').click();
  await page.locator('#savSummary').waitFor({ state: 'visible', timeout: 20000 });
  const expected = JSON.parse(fs.readFileSync(expectFile, 'utf8'));

  async function readSummary() {
    return page.locator('#savSummary').evaluate((node) => ({ ...node.dataset }));
  }
  let data = await readSummary();
  close(data.paid, expected.rf500.paid, 'rf default paid');
  close(data.surrender, expected.rf500.surrender, 'rf default surrender');
  await page.locator('#savAmount').fill('300000');
  await page.locator('#savAmount').dispatchEvent('input');
  data = await readSummary();
  close(data.paid, expected.rf300.paid, 'rf 300 paid');
  close(data.annual, expected.rf300.annual, 'rf 300 annual');
  close(data.cumulative, expected.rf300.cumulative, 'rf 300 cumulative');
  close(data.surrender, expected.rf300.surrender, 'rf 300 surrender');
  close(data.total, expected.rf300.total, 'rf 300 total');
  close(data.guaranteed, expected.rf300.guaranteed, 'rf 300 guaranteed');
  close(data.dayone, expected.rf300.dayOne, 'rf day one');
  assert.match(await page.locator('#savSummary').innerText(), /291,000/);
  assert.match(await page.locator('#savSummary').innerText(), /325,643\.10/);
  const chars = (...codes) => String.fromCharCode(...codes);
  const publicOffer = chars(0x516c, 0x958b);
  assert.match(await page.locator('#savCaveat').innerText(), new RegExp(publicOffer));
  assert.match(await page.locator('#savChart svg').count() ? 'chart' : '', /chart/);
  assert.ok(await page.locator('#savTable tbody tr').count() >= 20);
  await page.screenshot({ path: path.join(shots, 'savings-rf.png'), fullPage: true });

  await page.locator('#savModeAccum').click();
  await page.locator('#savAmount').fill('1000000');
  await page.locator('#savAmount').dispatchEvent('input');
  await page.locator('#savYear').fill('15');
  await page.locator('#savYear').dispatchEvent('input');
  data = await readSummary();
  close(data.paid, expected.rfAccum.paid, 'accum paid');
  close(data.surrender, expected.rfAccum.surrender, 'accum surrender');
  close(data.guaranteed, expected.rfAccum.guaranteed, 'accum guaranteed');
  close(data.nonguaranteed, expected.rfAccum.nonGuaranteed, 'accum ng');

  await page.locator('[data-sav-product=sj]').click();
  await page.locator('#savPayWrap [data-pay="2"]').click();
  await page.locator('#savPlan').selectOption('2y5');
  await page.locator('#savAmount').fill('1000000');
  await page.locator('#savAmount').dispatchEvent('input');
  await page.locator('#savYear').fill('10');
  await page.locator('#savYear').dispatchEvent('input');
  data = await readSummary();
  close(data.surrender, expected.sj2.surrender, 'sj surrender');
  close(data.cumulative, expected.sj2.cumulative, 'sj cumulative');
  close(data.paid, expected.sj2.paid, 'sj paid');
  close(data.annual, expected.sj2.annual, 'sj annual');
  const productTwo = chars(0x842c, 0x5e74, 0x9752);
  assert.match(await page.locator('#savWa').inputValue(), new RegExp(productTwo));
  assert.match(await page.locator('#savCaveat').innerText(), new RegExp(chars(0x7b2c, 0x56db, 0x5b63)));
  await page.screenshot({ path: path.join(shots, 'savings-sj.png'), fullPage: true });

  await page.locator('[data-sav-product=sj3]').click();
  data = await readSummary();
  close(data.paid, expected.sj3five.paid, 'sj3 five paid');
  close(data.surrender, expected.sj3five.surrender, 'sj3 five surrender');
  close(data.annual, expected.sj3five.annual, 'sj3 five annual');
  await page.locator('#savPayWrap [data-pay="2"]').click();
  await page.locator('#savPlan').selectOption('2y5');
  await page.locator('#savYear').fill('10');
  await page.locator('#savYear').dispatchEvent('input');
  data = await readSummary();
  close(data.paid, expected.sj3.paid, 'sj3 paid');
  close(data.annual, expected.sj3.annual, 'sj3 annual');
  close(data.cumulative, expected.sj3.cumulative, 'sj3 cumulative');
  close(data.guaranteed, expected.sj3.guaranteed, 'sj3 guaranteed');
  close(data.nonguaranteed, expected.sj3.nonGuaranteed, 'sj3 ng');
  close(data.surrender, expected.sj3.surrender, 'sj3 surrender');
  close(data.total, expected.sj3.total, 'sj3 total');
  const caveat = await page.locator('#savCaveat').innerText();
  assert.match(caveat, /1:1/);
  assert.match(caveat, new RegExp(chars(0x4eba, 0x6c11, 0x5e63)));
  assert.match(caveat, new RegExp(chars(0x4e0d, 0x662f, 0x6e2f, 0x5e63, 0x6b63, 0x5f0f, 0x5efa, 0x8b70, 0x66f8)));
  assert.match(await page.locator('#savSummary').innerText(), /965,173\.91/);
  await page.screenshot({ path: path.join(shots, 'savings-sj3.png'), fullPage: true });

  await page.locator('#savLock').click();
  assert.equal(await page.locator('#savingsPassword').isVisible(), true);
  assert.equal(await page.locator('#savSummary').count(), 0);

  if (source && password) {
    const sj3 = JSON.parse(fs.readFileSync(path.join(source, 'lib/sj3-data.json'), 'utf8'));
    const rf = JSON.parse(fs.readFileSync(path.join(source, 'lib/rf-data.json'), 'utf8'));
    const needles = [
      password,
      String(sj3.premiums['2'].paid),
      String(sj3.premiums['5'].paid),
      String(sj3.series['2yAccum'][119][3]),
      String(rf.accum[14][3]),
      chars(0x7a4d, 0x5b58, 0x751f, 0x606f),
      chars(0x842c, 0x5e74, 0x9752),
      chars(0x6c38, 0x8b7d, 0x50b3, 0x627f),
      chars(0x661f, 0x6cb3, 0x5c0a, 0x4eab),
    ];
    const files = [
      'index.html', 'workspace.js', 'workspace.css', 'accident.js', 'savings-gate.js',
      'README.md', 'build-standalone.py', 'scripts/encrypt-savings.mjs', 'data/savings.enc.json', '.gitignore',
    ];
    for (const file of files) {
      const text = fs.readFileSync(path.join(root, file), 'utf8');
      for (const needle of needles) {
        assert.equal(text.includes(needle), false, `${file} contains a savings plaintext marker`);
      }
    }
  }

  assert.deepEqual(errors, [], errors.join('\n'));
  await browser.close();
  console.log('PASS addons');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
