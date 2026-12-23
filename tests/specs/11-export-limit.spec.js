// Grid export limit (elec.gridLim): hourly cut above the limit, shown as a loss step and in the Electrical tiles.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab, tileNum, bgNum } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

async function stableSpec(page) {
  let prev = NaN, cur = NaN;
  for (let i = 0; i < 20; i++) { cur = await tileNum(page, 'sSpec'); if (cur === prev) return cur; prev = cur; await page.waitForTimeout(1000); }
  return cur;
}

test.beforeEach(async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await expect(page.locator('#sSpec')).toHaveText(/\d/);
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

test('export limit lowers the yield and shows the lost energy', async ({ page }) => {
  const base = await stableSpec(page);
  const mwp = await tileNum(page, 'sPower');
  await goTab(page, 'elec');
  const inp = page.locator('#fInv input[data-path="gridLim"]');
  await expect(inp).toBeVisible();
  await inp.fill(String(Math.round(mwp * 0.5 * 10) / 10));
  await inp.dispatchEvent('change');
  const tile = page.locator('#elecOut .tile', { hasText: 'Ограничение към мрежата' });
  await expect(tile).toBeVisible();
  await expect.poll(async () => bgNum(await tile.locator('b').innerText())).toBeGreaterThan(1);
  const lim = await stableSpec(page);
  expect(lim).toBeLessThan(base * 0.99);
  // no limit again -> back to the base yield, tile gone
  await inp.fill('0'); await inp.dispatchEvent('change');
  await expect(tile).toHaveCount(0);
  await expect.poll(() => tileNum(page, 'sSpec')).toBe(base);
});

const SUBK = ['plots', 'plotInfo', 'zones', 'facets', 'prm', 'sel', 'elec', 'roads', 'terr', 'ss', 'tpPos', 'tpExtra', 'gatePos', 'poi', 'loss'];

test('with two PV subobjects the limit is one for the whole project', async ({ page }) => {
  // two identical PV subobjects -> limit = 0.5 x one subobject's MWp cuts a lot more than within one subobject
  const mwp = await tileNum(page, 'sPower');
  // the app may still save its own state right after our write; retry until the reload shows both subobjects
  const subB = page.locator('#subSel option', { hasText: /^B/ });
  for (let k = 0; k < 4 && (await subB.count()) === 0; k++) {
  await page.waitForTimeout(500);
  await page.evaluate(({ SUBK }) => {
    const s = JSON.parse(localStorage.getItem('pvplaner.v2'));
    const st = {}; SUBK.forEach(k => { if (s[k] !== undefined) st[k] = JSON.parse(JSON.stringify(s[k])); });
    s.subs = [{ name: 'A', state: st }, { name: 'B', state: JSON.parse(JSON.stringify(st)) }]; s.subIdx = 0;
    localStorage.setItem('pvplaner.v2', JSON.stringify(s));
    // the old page may still save its own state before it unloads; keep the seeded state
    { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { return k === 'pvplaner.v2' ? undefined : o.call(this, k, v); }; }
  }, { SUBK });
  await page.reload(); await waitForLayout(page); await expect(page.locator('#sSpec')).toHaveText(/\d/);
  }
  await expect(subB).toHaveCount(1);
  const spec = await stableSpec(page);
  await goTab(page, 'elec');
  const inp = page.locator('#fInv input[data-path="gridLim"]');
  await expect(inp).toHaveAttribute('data-path', 'gridLim');
  await inp.fill(String(Math.round(mwp * 10) / 10)); await inp.dispatchEvent('change');
  // the subobject's own yield is not cut; the project total is
  await page.waitForTimeout(1500);
  expect(await tileNum(page, 'sSpec')).toBe(spec);
  await page.locator('#subAll').dispatchEvent('click');
  const note = page.locator('#subSum #subGridLim');
  await expect(note).toContainText('MWh/г (−', { timeout: 90000 });
  const pct = bgNum((await note.innerText()).split('(−')[1]);
  expect(pct).toBeGreaterThan(1);
  const tile = page.locator('#elecOut .tile', { hasText: 'Ограничение към мрежата' });
  await expect(page.locator('#tabs [data-go="elec"]')).toHaveCount(1, { timeout: 30000 }); // recalculation overlay gone
  await goTab(page, 'elec');
  await expect(tile).toContainText('целия проект');
});
