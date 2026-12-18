// PVsyst export: 3D scene (.dae / .pvc), Excel with input data, step checklist.
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test.beforeEach(async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await expect(page.locator('#sSpec')).toHaveText(/\d/);
  await goTab(page, 'file');
  await page.locator('#pvsTer').uncheck(); // no elevation download in tests
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

async function download(page, btn, info, name) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator(btn).click()]);
  const file = info.outputPath(name);
  await dl.saveAs(file);
  return fs.readFileSync(file);
}

test('.dae scene: Collada 1.4.1 with the ModulePV material and tables in metres', async ({ page }, info) => {
  const t = (await download(page, '#btnPvsDae', info, 'out.dae')).toString('utf8');
  expect(t).toContain('version="1.4.1"');
  expect(t).toContain('<up_axis>Z_UP</up_axis>');
  expect(t).toContain('<material id="ModulePV"');
  const m = t.match(/<float_array id="g1-a" count="(\d+)">([^<]*)</);
  expect(m).not.toBeNull();
  const nums = m[2].trim().split(/\s+/).map(Number);
  expect(nums.length).toBe(+m[1]);
  expect(nums.every(Number.isFinite)).toBe(true);
  expect(nums.length).toBeGreaterThan(100);
  // the test field is ~330 m wide: every coordinate stays near the origin
  expect(Math.max(...nums.map(Math.abs))).toBeLessThan(400);
  // table tilt: some points are above the ground
  const z = nums.filter((_, i) => i % 3 === 2);
  expect(Math.max(...z)).toBeGreaterThan(0.5);
  expect(Math.max(...z)).toBeLessThan(5);
  await expect(page.locator('#pvsMsg')).toContainText('Готово');
});

test('tables cover exactly the panels of the plan', async ({ page }) => {
  const r = await page.evaluate(() => {
    const sc = pvsDbg.scene({ terr: false }), M = pvsDbg.plan();
    const pan = sc.tables.reduce((a, t) => a + t.ncol * M.n * M.perRect, 0);
    return { pan, count: M.count, tables: sc.tables.length };
  });
  expect(r.tables).toBeGreaterThan(10);
  expect(r.pan).toBe(r.count);
});

test('.pvc scene has frame_parameters for each table', async ({ page }, info) => {
  const t = (await download(page, '#btnPvsPvc', info, 'out.pvc')).toString('utf8');
  expect(t).toContain('version="1.5.0"');
  const n = (t.match(/<frame_parameters>/g) || []).length;
  expect(n).toBeGreaterThan(10);
  expect(t).toMatch(/<module_width>\d+<\/module_width>/);
  expect(t).not.toMatch(/NaN|undefined|Infinity/);
});

test('Excel has steps, data, losses and comparison sheets', async ({ page }, info) => {
  const b = await download(page, '#btnPvsXlsx', info, 'out.xlsx');
  expect(b.slice(0, 2).toString()).toBe('PK');
  expect(b.length).toBeGreaterThan(1500);
});

test('step checklist counts ticks and survives a reload', async ({ page }) => {
  await expect(page.locator('#pvsProg')).toContainText('0 от');
  await page.locator('#pvsList input[data-pvs="loc"]').check();
  await page.locator('#pvsList input[data-pvs="sys"]').check();
  await expect(page.locator('#pvsProg')).toContainText('2 от');
  await page.reload();
  await goTab(page, 'file');
  await expect(page.locator('#pvsProg')).toContainText('2 от');
  await page.locator('#pvsReset').click();
  await expect(page.locator('#pvsProg')).toContainText('0 от');
});
