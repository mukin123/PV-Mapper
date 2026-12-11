// DXF import: DXF files carry no coordinate system. The selected one is used;
// if it puts the points outside the region, the right system is found automatically.
const { test, expect } = require('@playwright/test');
const { openApp, openImport, tileNum, waitForLayout, plotCenter } = require('../helpers/app');

// Closed LWPOLYLINE in a minimal DXF (X = east, Y = north).
function dxf(pts) {
  const v = pts.map(([x, y]) => `10\n${x}\n20\n${y}`).join('\n');
  return `0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n8\n0\n90\n${pts.length}\n70\n1\n${v}\n0\nENDSEC\n0\nEOF\n`;
}
// 200 m x 200 m square at the Stereo 70 origin (46°N 25°E, Romania) = 4 ha.
const ST70 = [[500000, 500000], [500200, 500000], [500200, 500200], [500000, 500200]];

async function importDxf(page, crs, content) {
  await openImport(page);
  await page.selectOption('#impCrs', crs);
  await page.setInputFiles('#impFileIn', { name: 'plot.dxf', mimeType: 'application/dxf', buffer: Buffer.from(content) });
}

test('DXF with the right system selected', async ({ page }) => {
  const errors = await openApp(page);
  await importDxf(page, 'st70', dxf(ST70));
  await waitForLayout(page);
  const c = await plotCenter(page);
  expect(c.lat).toBeCloseTo(46.0009, 2);
  expect(c.lng).toBeCloseTo(25.0013, 2);
  const area = await tileNum(page, 'sArea');
  expect(area).toBeGreaterThan(39);
  expect(area).toBeLessThan(41);
  expect(errors).toEqual([]);
});

test('Stereo 70 DXF with BGS2005 selected is detected automatically', async ({ page }) => {
  const errors = await openApp(page);
  await importDxf(page, 'bgs', dxf(ST70)); // with BGS2005 these numbers fall far south of the region
  await waitForLayout(page);
  await expect(page.locator('#toast')).toContainText('Stereo 70');
  const c = await plotCenter(page);
  expect(c.lat).toBeCloseTo(46.0009, 2);
  expect(c.lng).toBeCloseTo(25.0013, 2);
  expect(errors).toEqual([]);
});

test('DXF in degrees (longitude, latitude) is read as WGS84', async ({ page }) => {
  const errors = await openApp(page);
  await importDxf(page, 'bgs', dxf([[25.0, 42.5], [25.004, 42.5], [25.004, 42.503], [25.0, 42.503]]));
  await waitForLayout(page);
  const c = await plotCenter(page);
  expect(c.lat).toBeCloseTo(42.5015, 3);
  expect(c.lng).toBeCloseTo(25.002, 3);
  expect(errors).toEqual([]);
});

test('DXF that fits no system gives a clear message', async ({ page }) => {
  await openApp(page);
  await importDxf(page, 'bgs', dxf([[10, 10], [20, 10], [20, 20], [10, 20]])); // local drawing coordinates
  await expect(page.locator('#impMsg')).toContainText('координатната система');
  expect((await plotCenter(page)).plots).toBe(0);
});
