// 3D view: pick one sub-site to show, and collapse the menu.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test('3D shows one chosen sub-site and the menu can be hidden', async ({ page }) => {
  test.setTimeout(240000); // software WebGL on the CI runner draws this scene slowly
  const errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  const seed = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('pvplaner.v2'));
    const K = ['plots', 'plotInfo', 'zones', 'facets', 'prm', 'sel', 'elec', 'roads', 'terr', 'ss', 'tpPos', 'tpExtra', 'gatePos', 'poi', 'loss'];
    const A = {}; K.forEach(k => { if (s[k] !== undefined) A[k] = JSON.parse(JSON.stringify(s[k])); });
    const B = JSON.parse(JSON.stringify(A));
    const d = 0.01; B.plots = A.plots.map(p => p.map(q => [q[0] + d, q[1] + d]));
    s.subs = [{ name: 'A', state: A }, { name: 'B', state: B }]; s.subIdx = 0;
    return JSON.stringify(s);
  });
  await page.addInitScript(v => localStorage.setItem('pvplaner.v2', v), seed);
  await page.reload();
  await waitForLayout(page);
  await expect(page.locator('#subSel option')).toHaveCount(3, { timeout: 15000 });
  await page.locator('#btn3d').click();
  await expect(page.locator('#v3d')).toBeVisible();
  await expect(page.locator('#v3sub option')).toHaveCount(3, { timeout: 90000 });
  await page.selectOption('#v3sub', '1');
  await page.waitForTimeout(1500);
  await expect(page.locator('#v3sub')).toHaveValue('1');
  await page.selectOption('#v3sub', 'all');
  await page.waitForTimeout(800);
  await expect(page.locator('#v3sub')).toHaveValue('all');
  for (const id of ['v3zin', 'v3zout', 'v3tilt', 'v3comp']) { await page.locator('#' + id).click(); await page.waitForTimeout(200); }
  await page.locator('#v3menu').click();
  await expect(page.locator('#v3ctl')).toBeHidden();
  await page.locator('#v3menu').click();
  await expect(page.locator('#v3ctl')).toBeVisible();
  expect(errors).toEqual([]);
});
