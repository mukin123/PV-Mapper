// Copy settings between sub-sites: layout settings are copied, the plots stay.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test('copy settings from another sub-site', async ({ page }) => {
  const errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('pvplaner.v2'));
    const K = ['plots', 'plotInfo', 'zones', 'facets', 'prm', 'sel', 'elec', 'roads', 'terr', 'ss', 'tpPos', 'tpExtra', 'gatePos', 'poi', 'loss'];
    const A = {}; K.forEach(k => { if (s[k] !== undefined) A[k] = JSON.parse(JSON.stringify(s[k])); });
    const B = JSON.parse(JSON.stringify(A)); B.prm.gcr = 0.123; B.plots = [[[42.6, 25.1], [42.6, 25.101], [42.601, 25.101]]]; B.plotInfo = [null];
    s.subs = [{ name: 'A', state: A }, { name: 'B', state: B }]; s.subIdx = 0;
    localStorage.setItem('pvplaner.v2', JSON.stringify(s));
    // the old page may still save its own state before it unloads; keep the seeded state
    { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { return k === 'pvplaner.v2' ? undefined : o.call(this, k, v); }; }
  });
  await page.reload();
  await waitForLayout(page);
  const sel = page.locator('#subCopy');
  await expect(sel.locator('option')).toHaveCount(2); // placeholder + "B"
  await sel.selectOption({ label: 'B' });
  await expect.poll(() => page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('pvplaner.v2'));
    return [s.prm.gcr, s.plots[0][0][0] > 42.55 ? 'B-plots' : 'A-plots'];
  })).toEqual([0.123, 'A-plots']);
  expect(errors).toEqual([]);
});
