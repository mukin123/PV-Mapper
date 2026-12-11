// Layout, yield, electrical part and finances for one field with default settings.
// Reference values (default settings, 2026-12): 20 586 panels, 11,94 MWp, ~1570 kWh/kWp (with test weather),
// 100 inverters. The checks allow some tolerance, so small tuning does not break them,
// but a big jump (e.g. half the panels disappear) fails.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, tileNum, waitForLayout, goTab, bgNum } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

const near = (v, ref, pct) => { expect(v).toBeGreaterThan(ref * (1 - pct / 100)); expect(v).toBeLessThan(ref * (1 + pct / 100)); };

test.beforeEach(async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

test('layout gives panel count and MWp that agree with the panel power', async ({ page }) => {
  const count = await tileNum(page, 'sCount');
  const mwp = await tileNum(page, 'sPower');
  near(count, 20586, 10);
  near(mwp, 11.94, 10);
  const wp = bgNum(await page.locator('#panelName').textContent()); // e.g. "N-type 580 Wp"
  expect(Math.abs(count * wp / 1e6 - mwp)).toBeLessThan(0.02);
});

test('bigger setback from the border gives fewer panels', async ({ page }) => {
  const before = await tileNum(page, 'sCount');
  await goTab(page, 'terrain');
  const m = page.locator('#margin');
  await m.fill(String(bgNum(await m.inputValue()) + 20));
  await m.dispatchEvent('change');
  await expect.poll(() => tileNum(page, 'sCount')).toBeLessThan(before);
});

test('mounting types all give a layout', async ({ page }) => {
  // The mounting type is normally set by picking a table in the library; here we set it directly the same way.
  for (const mode of ['ew', 'track', 'fixed']) {
    await page.evaluate(m => { const s = document.getElementById('mode'); s.value = m; s.dispatchEvent(new Event('change')); }, mode);
    await expect.poll(() => tileNum(page, 'sCount')).toBeGreaterThan(5000);
  }
});

test('yield is calculated and is realistic', async ({ page }) => {
  await expect(page.locator('#sSpec')).toHaveText(/\d/);
  const spec = await tileNum(page, 'sSpec');
  expect(spec).toBeGreaterThan(1200);
  expect(spec).toBeLessThan(1900);
  const mwh = await tileNum(page, 'sYield');
  const mwp = await tileNum(page, 'sPower');
  expect(Math.abs(mwh - mwp * spec) / mwh).toBeLessThan(0.02);
  await expect(page.locator('#kpiTxt')).toContainText('MWh');
});

test('electrical part: inverters and strings', async ({ page }) => {
  await goTab(page, 'elec');
  const elec = await page.locator('#elecOut').innerText();
  const nInv = bgNum(elec.match(/(\d[\d\s ]*)\s*бр/)[1]);
  near(nInv, 100, 15);
  const dcac = bgNum(elec.match(/DC\/AC\s*([\d,]+)/)[1]);
  expect(dcac).toBeGreaterThan(1);
  expect(dcac).toBeLessThan(1.6);
  const str = await page.locator('#strOut').innerText();
  expect(str).toMatch(/ПАНЕЛИ В СТРИНГ/i);
  const voc = bgNum(str.match(/(\d+)\s*V\s*\n?\s*≤\s*(\d+)/)[1]);
  const vmax = bgNum(str.match(/≤\s*(\d+)\s*V/)[1]);
  expect(voc).toBeLessThanOrEqual(vmax); // string voltage must stay under the inverter limit
});

// The yield is refined in steps (weather, then PVGIS); wait until it stops changing.
async function stableYield(page) {
  let prev = NaN;
  await expect.poll(async () => {
    const v = await tileNum(page, 'sYield');
    const same = v === prev;
    prev = v;
    return same;
  }, { intervals: [1500] }).toBe(true);
  return prev;
}

// Inverter count in "Ел. част" must match the count in the "Стрингове" card.
async function invCounts(page) {
  await goTab(page, 'elec');
  const elec = await page.locator('#elecOut').innerText();
  const str = (await page.locator('#strOut').innerText()).replace(/\s+/g, ' ');
  const nElec = bgNum(elec.match(/(\d[\d\s\u00a0]*)\s*бр/)[1]);
  const m = str.match(/(\d+) инв\. × \d+(?: \+ (\d+) × \d+)?/);
  const nStr = m ? +m[1] + (+m[2] || 0) : bgNum(str.match(/СТРИНГОВЕ НА ИНВЕРТОР[^\d]*\d+/i) ? NaN : NaN);
  return { nElec, nStr, elec };
}

test('inverter count is the same in the electrical and the strings cards', async ({ page }) => {
  const a = await invCounts(page);
  expect(a.nStr).toBe(a.nElec);
  const ratio = page.locator('#fInv input').nth(0); // DC/AC target
  await ratio.fill('1.2');
  await ratio.dispatchEvent('change');
  await expect.poll(async () => (await invCounts(page)).nElec).not.toBe(a.nElec);
  const b = await invCounts(page);
  expect(b.nStr).toBe(b.nElec);
});

test('fewer inverters set by hand give clipping and less yield', async ({ page }) => {
  const before = await stableYield(page);
  await goTab(page, 'elec');
  const n = page.locator('#fInv input').nth(1); // number of inverters (0 = auto)
  await n.fill('70');
  await n.dispatchEvent('change');
  await expect(page.locator('#elecOut')).toContainText('70 бр');
  await expect.poll(() => tileNum(page, 'sYield')).toBeLessThan(before * 0.98); // DC/AC 1,7 must clip
  const clip = bgNum((await page.locator('#elecOut').innerText()).match(/КЛИПИНГ\s*([\d,]+)/i)[1]);
  expect(clip).toBeGreaterThan(1);
});

test('finances show CAPEX, NPV and IRR', async ({ page }) => {
  await goTab(page, 'fin');
  const fin = await page.locator('#finOut').innerText();
  expect(fin).toMatch(/CAPEX/i);
  expect(fin).toMatch(/NPV/);
  expect(fin).toMatch(/IRR/);
  expect(fin).not.toMatch(/NaN|undefined|Infinity/);
});
