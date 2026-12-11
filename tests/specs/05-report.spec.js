// Report and exports: PDF report window, KMZ, Excel, GeoJSON.
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test.beforeEach(async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await expect(page.locator('#sSpec')).toHaveText(/\d/); // wait for yield
  await goTab(page, 'file');
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

test('technical report opens with the results', async ({ page }) => {
  await page.locator('#btnPdf').click();
  await expect(page.locator('#report')).toBeVisible();
  await expect(page.locator('#rbody')).toContainText('MWp');
  const txt = await page.locator('#rbody').innerText();
  expect(txt).toMatch(/MWh/);
  expect(txt).not.toMatch(/NaN|undefined|Infinity/);
  await page.locator('#rClose').click();
  await expect(page.locator('#report')).toBeHidden();
});

async function download(page, btn, info, name) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator(btn).click()]);
  const file = info.outputPath(name);
  await dl.saveAs(file);
  return fs.readFileSync(file);
}

test('KMZ export is a zip file', async ({ page }, info) => {
  const b = await download(page, '#btnKmz', info, 'out.kmz');
  expect(b.slice(0, 2).toString()).toBe('PK');
  expect(b.length).toBeGreaterThan(500);
});

test('Excel export is an xlsx file', async ({ page }, info) => {
  const b = await download(page, '#btnXlsx', info, 'out.xlsx');
  expect(b.slice(0, 2).toString()).toBe('PK');
  expect(b.length).toBeGreaterThan(2000);
});

test('GeoJSON export has the boundary in WGS84', async ({ page }, info) => {
  const j = JSON.parse((await download(page, '#btnExport', info, 'out.geojson')).toString('utf8'));
  expect(j.features.length).toBeGreaterThan(0);
  const pt = j.features[0].geometry.coordinates[0][0]; // [longitude, latitude]
  expect(pt[0]).toBeGreaterThan(24.9); expect(pt[0]).toBeLessThan(25.1); // longitude
  expect(pt[1]).toBeGreaterThan(42.4); expect(pt[1]).toBeLessThan(42.6); // latitude
});
