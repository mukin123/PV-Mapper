// BESS in the finance model: a project with a PV subobject and a placed BESS subobject (utility system).
// The BESS subobject is added straight into the saved project (same shape the app saves), so the test
// does not depend on the BESS auto-layout.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab, bgNum, tileNum } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

const SUBK = ['plots', 'plotInfo', 'zones', 'facets', 'prm', 'sel', 'elec', 'roads', 'terr', 'ss', 'tpPos', 'tpExtra', 'gatePos', 'poi', 'loss'];
const BESS = { mw: 10, mwh: 40 };

// The yield is refined in steps (weather, then PVGIS); read the tiles once they stop changing.
async function finTiles(page) {
  // stable = the same tiles, power and yield three reads in a row
  let prev = '', same = 0, cur = null;
  for (let i = 0; i < 30; i++) {
    cur = await finTilesNow(page);
    const k = JSON.stringify(cur) + await page.locator('#sPower').innerText() + await page.locator('#sYield').innerText();
    same = k === prev ? same + 1 : 0;
    if (same >= 2) return cur;
    prev = k; await page.waitForTimeout(1000);
  }
  return cur;
}
async function finTilesNow(page) {
  await goTab(page, 'fin');
  await expect(page.locator('#finOut .tile').first()).toBeVisible();
  const t = {};
  for (const el of await page.locator('#finOut .tile').all()) t[(await el.locator("span").textContent()).trim()] = await el.locator('b').innerText();
  return t;
}

async function addBessSub(page, mode) {
  await page.evaluate(({ SUBK, BESS, mode }) => {
    const s = JSON.parse(localStorage.getItem('pvplaner.v2'));
    const st = {}; SUBK.forEach(k => { if (s[k] !== undefined) st[k] = JSON.parse(JSON.stringify(s[k])); });
    const bst = Object.assign(JSON.parse(JSON.stringify(st)), { plots: [[[42.5, 25.0045], [42.5, 25.0065], [42.5012, 25.0065], [42.5012, 25.0045]]], plotInfo: [null], zones: [], tpPos: [], tpExtra: [], gatePos: [], noPV: true, bessOn: true });
    s.sys = 'utility';
    s.bOps = { mode, lim: 0, price: 90, spread: 60, cyc: 1, rte: 88, dod: 90, avail: 97 };
    s.subs = [{ name: 'PV', state: st },
      { name: 'BESS', state: bst, res: { t: Date.now(), infra: true, kwp: 0, annual: 0, spec: null, acKW: 0, nInv: 0, count: 0, area: 20000, mode: 'BESS', bessMW: BESS.mw, bessMWh: BESS.mwh, nCont: 8, nPcs: 4 } }];
    s.subIdx = 0;
    localStorage.setItem('pvplaner.v2', JSON.stringify(s));
    // the old page may still save its own state before it unloads; keep the seeded state
    { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { return k === 'pvplaner.v2' ? undefined : o.call(this, k, v); }; }
  }, { SUBK, BESS, mode });
  await page.reload();
  await waitForLayout(page);
  await expect(page.locator('#sSpec')).toHaveText(/\d/);
}

test.beforeEach(async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await expect(page.locator('#sSpec')).toHaveText(/\d/);
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

for (const mode of ['shift', 'arb']) {
  test(`placed BESS (${mode}) is added to CAPEX and revenue, PV part unchanged`, async ({ page }) => {
    test.setTimeout(240_000);
    // reference: same project as utility, without BESS
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('pvplaner.v2')); s.sys = 'utility'; localStorage.setItem('pvplaner.v2', JSON.stringify(s)); const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { return k === 'pvplaner.v2' ? undefined : o.call(this, k, v); }; });
    await page.reload(); await waitForLayout(page); await expect(page.locator('#sSpec')).toHaveText(/\d/);
    const base = await finTiles(page);
    const yld0 = await tileNum(page, 'sYield');
    const capex0 = bgNum(base['CAPEX']), rev0 = bgNum(base['Приход, г. 1']), irr0 = bgNum(base['IRR']);

    await addBessSub(page, mode);
    // the subobjects are recalculated in the background; wait until CAPEX includes the battery
    await expect.poll(async () => bgNum((await finTilesNow(page))['CAPEX']) - capex0, { timeout: 120_000 }).toBeGreaterThan(6e6 - capex0 * 0.03);
    const t = await finTiles(page);
    const out = await page.locator('#finOut').innerText();
    expect(out).not.toMatch(/NaN|undefined|Infinity/);

    // CAPEX grows by 40 MWh x 150 EUR/kWh (default battery price) = 6 000 000 EUR
    expect(out).toMatch(/BESS 10 MW \/ 40 MWh/);
    expect(Math.abs(bgNum(t['CAPEX']) - capex0 - 6e6)).toBeLessThan(capex0 * 0.03 + 1000);
    // revenue = PV part + battery part; the PV part is the same as without the battery (per MWh of yield,
    // because the yield itself can still be refined by PVGIS between the two reads)
    const yld = await tileNum(page, 'sYield');
    const rev = bgNum(t['Приход, г. 1']);
    const cells = async i => (await page.locator('#finOut table.finsplit tbody tr').nth(i).locator('td').allTextContents()).map(bgNum);
    const pv = await cells(0), bat = await cells(1);
    expect(bat[2]).toBeGreaterThan(100000);
    expect(Math.abs(pv[2] + bat[2] - rev)).toBeLessThan(5);
    expect(Math.abs(pv[2] / yld - rev0 / yld0) / (rev0 / yld0)).toBeLessThan(0.01);
    if (Math.abs(yld - yld0) < 0.5) expect(Math.abs(pv[4] - irr0)).toBeLessThan(0.2);
    await expect(page.locator('#finOut table.finsplit')).toContainText('BESS');
    // the manual battery fields are replaced by a note
    await expect(page.locator('#batPlaced')).toBeVisible();
    await expect(page.locator('#batPlaced')).toContainText('40 MWh');

    // PDF report shows the BESS part
    await goTab(page, 'file');
    await page.locator('#btnPdf').click();
    await expect(page.locator('#report')).toBeVisible({ timeout: 80_000 });
    await expect(page.locator('#rbody')).toContainText('PV и батерия поотделно', { timeout: 80_000 });
    const rep = await page.locator('#rbody').innerText();
    expect(rep).toMatch(/PV и батерия поотделно/);
    expect(rep).toMatch(/BESS [\d,]+ MW \/ [\d ]+ MWh/);
    expect(rep).not.toMatch(/NaN|undefined|Infinity/);
    // short report by default: one comparison table, no per-sub-site detail pages
    expect(rep).toMatch(/подобекти – сравнение/i);
    expect(rep).not.toMatch(/подобект „/i);
    await expect(page.locator('#rFull')).toBeVisible();
    await page.locator('#rFull').check();
    await expect(page.locator('#rbody')).toContainText(/подобект „/i, { timeout: 120_000 });
    expect(await page.locator('#rbody').innerText()).not.toMatch(/NaN|undefined|Infinity/);
  });
}

test('without BESS the finance has no battery part', async ({ page }) => {
  await goTab(page, 'fin');
  await expect(page.locator('#finOut .tile').first()).toBeVisible();
  await expect(page.locator('#finOut table.finsplit')).toHaveCount(0);
  await expect(page.locator('#batPlaced')).toBeHidden();
});
