// Land boundaries: import GeoJSON (WGS84 and Stereo 70), KML and typed Stereo 70 coordinates.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, importCoords, tileNum, waitForLayout, plotCenter } = require('../helpers/app');

// About 330 m x 330 m field near Stara Zagora, Bulgaria (~10.9 ha).
const RING = [[25.0, 42.5], [25.004, 42.5], [25.004, 42.503], [25.0, 42.503], [25.0, 42.5]];
const fc = (coords, crs) => JSON.stringify({
  type: 'FeatureCollection', ...(crs ? { crs: { type: 'name', properties: { name: crs } } } : {}),
  features: [{ type: 'Feature', properties: { name: 'Test' }, geometry: { type: 'Polygon', coordinates: [coords] } }],
});

test('GeoJSON in WGS84 degrees lands in the right place', async ({ page }) => {
  const errors = await openApp(page);
  await importFile(page, 'field.geojson', fc(RING));
  await waitForLayout(page);
  const area = await tileNum(page, 'sArea'); // shown in decares
  expect(area).toBeGreaterThan(105);
  expect(area).toBeLessThan(115);
  const c = await plotCenter(page);
  expect(c.lat).toBeCloseTo(42.5015, 3);
  expect(c.lng).toBeCloseTo(25.002, 3);
  expect(errors).toEqual([]);
});

// 200 m x 200 m square around the Stereo 70 origin (46°N 25°E, central Romania) = 4 ha.
const ST70 = [[500000, 500000], [500200, 500000], [500200, 500200], [500000, 500200], [500000, 500000]];

test('GeoJSON in Stereo 70 metres (EPSG:3844 in the file)', async ({ page }) => {
  const errors = await openApp(page);
  await importFile(page, 'st70.geojson', fc(ST70, 'urn:ogc:def:crs:EPSG::3844'));
  await waitForLayout(page);
  const area = await tileNum(page, 'sArea');
  expect(area).toBeGreaterThan(39);
  expect(area).toBeLessThan(41);
  const c = await plotCenter(page);
  expect(c.lat).toBeGreaterThan(45.9);
  expect(c.lat).toBeLessThan(46.1);
  expect(c.lng).toBeGreaterThan(24.9);
  expect(c.lng).toBeLessThan(25.1);
  expect(errors).toEqual([]);
});

test('typed Stereo 70 coordinates (X north, Y east)', async ({ page }) => {
  const errors = await openApp(page);
  const txt = ST70.slice(0, 4).map((p, i) => `${i + 1} ${p[1]} ${p[0]}`).join('\n'); // number, X(north), Y(east)
  await importCoords(page, 'st70', txt);
  await waitForLayout(page);
  const area = await tileNum(page, 'sArea');
  expect(area).toBeGreaterThan(39);
  expect(area).toBeLessThan(41);
  const c = await plotCenter(page);
  expect(c.lat).toBeCloseTo(46.0009, 2);
  expect(c.lng).toBeCloseTo(25.0013, 2);
  expect(errors).toEqual([]);
});

test('KML file', async ({ page }) => {
  const errors = await openApp(page);
  const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>Поле</name>
<Polygon><outerBoundaryIs><LinearRing><coordinates>${RING.map(p => p.join(',') + ',0').join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>
</Placemark></Document></kml>`;
  await importFile(page, 'field.kml', kml);
  await waitForLayout(page);
  const area = await tileNum(page, 'sArea');
  expect(area).toBeGreaterThan(105);
  expect(area).toBeLessThan(115);
  expect(errors).toEqual([]);
});

test('GeoJSON in metres with WGS84 selected gives a clear error, not a wrong place', async ({ page }) => {
  await openApp(page);
  await page.locator('#tabs [data-go="site"]').click();
  await page.locator('#btnImp').click();
  await page.selectOption('#impCrs', 'wgs');
  await page.setInputFiles('#impFileIn', { name: 'm.geojson', mimeType: 'application/json', buffer: Buffer.from(fc(ST70)) });
  await expect(page.locator('#impMsg')).not.toBeEmpty();
  expect((await plotCenter(page)).plots).toBe(0);
});
