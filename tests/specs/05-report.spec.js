// Report and exports: PDF report window, KMZ, Excel, GeoJSON.
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab, resultLink } = require('../helpers/app');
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
  // The report first recalculates the whole project (~18 s locally, ~28 s on GitHub), so allow more than the default 30 s.
  await expect(page.locator('#report')).toBeVisible({ timeout: 80_000 });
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

test('DXF export has CAD layers in metres (BGS2005 and UTM 35N)', async ({ page }, info) => {
  await page.locator('#btnDxf').click();
  await expect(page.locator('#dxfCrs')).toHaveValue('bgs'); // Bulgaria -> BGS2005 by default
  const t = (await download(page, '#dxfGo', info, 'out.dxf')).toString('utf8');
  expect(t).toContain('AC1009');
  for (const l of ['PV_GRANICI', 'PV_PANELI', 'PV_NADPISI']) expect(t).toMatch(new RegExp('\\r\\n8\\r\\n' + l + '\\r\\n'));
  expect(t.trim().endsWith('EOF')).toBe(true);
  expect(t).not.toMatch(/NaN|undefined|Infinity/);
  const firstXY = s => { const m = s.match(/VERTEX\r\n8\r\nPV_GRANICI\r\n10\r\n([\d.]+)\r\n20\r\n([\d.]+)/); return [+m[1], +m[2]]; };
  const [x, y] = firstXY(t); // X = east, Y = north
  expect(x).toBeGreaterThan(455000); expect(x).toBeLessThan(465000);
  expect(y).toBeGreaterThan(4700000); expect(y).toBeLessThan(4715000);
  await expect(page.locator('#dxfMsg')).toContainText('PV_PANELI');

  await page.selectOption('#dxfCrs', 'utm35');
  const u = (await download(page, '#dxfGo', info, 'utm.dxf')).toString('utf8');
  const [ux, uy] = firstXY(u);
  expect(ux).toBeGreaterThan(330000); expect(ux).toBeLessThan(345000); // 25.0E is west of the 27E meridian
  expect(uy).toBeGreaterThan(4700000); expect(uy).toBeLessThan(4715000);
});

test('DXF export of a utility plant has roads and transformer stations', async ({ page }, info) => {
  await goTab(page, 'site');
  await page.locator('#useSeg [data-use="utility"]').click();
  await waitForLayout(page);
  await goTab(page, 'file');
  await page.locator('#btnDxf').click();
  const t = (await download(page, '#dxfGo', info, 'util.dxf')).toString('utf8');
  for (const l of ['PV_PATISHTA', 'PV_TP']) expect(t).toMatch(new RegExp('\\r\\n8\\r\\n' + l + '\\r\\n'));
  expect(t).not.toMatch(/NaN|undefined|Infinity/);
});

test('single-line diagram shows PV strings under each inverter', async ({ page }, info) => {
  await goTab(page, 'site');
  await page.locator('#useSeg [data-use="utility"]').click();
  await waitForLayout(page);
  await resultLink(page, 'rlSld');
  const svg = page.locator('#sldvBody svg');
  await expect(svg).toBeVisible();
  const txt = await svg.textContent();
  expect(txt).toMatch(/[\d,]+ стр\.\/инв\./);
  expect(txt).toMatch(/\d стринга/);
  expect(txt).not.toMatch(/NaN|undefined|Infinity/);
  // data table under the diagram: one row per MV feeder plus the total
  const tbl = page.locator('#sldvBody table.sldt').first();
  await expect(tbl).toBeVisible();
  await expect(tbl.locator('tbody tr')).toHaveCount(3);
  await expect(tbl.locator('tr.tot')).toContainText('Общо');
  await expect(tbl.locator('tbody tr').first()).toContainText('ТП1–ТП2');
  expect(await tbl.innerText()).not.toMatch(/NaN|undefined|Infinity/);
  if (process.env.SLD_SHOT) { await page.screenshot({ path: process.env.SLD_SHOT }); await page.locator('#sldvBody .sldtW').screenshot({ path: process.env.SLD_SHOT + '.tbl.png' }); }
});

test('single-line diagram and its table are translated in English', async ({ page }) => {
  await page.evaluate(() => document.getElementById('btnSet').click());
  await page.locator('#setLang [data-l="en"]').click();
  await page.locator('#lossv .rbar button').click();
  await goTab(page, 'site');
  await page.locator('#useSeg [data-use="utility"]').click();
  await waitForLayout(page);
  await resultLink(page, 'rlSld');
  await expect(page.locator('#sldvBody table.sldt').first()).toBeVisible();
  await expect(page.locator('#sldvBody')).toContainText('MV feeder data');
  await page.locator('#sldvBody summary').click(); // the editor is checked too
  await expect(page.locator('#sldvBody summary')).toContainText('Edit feeders');
  const cyr = await page.evaluate(() => {
    const out = [], w = document.createTreeWalker(document.getElementById('sldvBody'), NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) if (/[А-Яа-я]{2,}/.test(n.nodeValue)) out.push(n.nodeValue.trim());
    return out;
  });
  expect(cyr).toEqual([]);
});
