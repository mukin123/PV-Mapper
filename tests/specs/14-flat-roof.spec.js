// Flat roof: racked rows (south or east–west) with edge setback, and obstacles (skylights etc.) the panels keep clear of.
const { test, expect } = require('@playwright/test');
const { openApp, waitForLayout, tileNum } = require('../helpers/app');

// 40 m (E–W) x 25 m (N–S) flat roof near Stara Zagora; a 6 x 6 m skylight in the middle.
const LAT = 42.5, LNG = 25.0, mLat = 111194.9, mLng = mLat * Math.cos(LAT * Math.PI / 180);
const P = (x, y) => [LAT + y / mLat, LNG + x / mLng];
const ROOF = [P(0, 0), P(40, 0), P(40, 25), P(0, 25)];
const SKY = [P(17, 9.5), P(23, 9.5), P(23, 15.5), P(17, 15.5)];

async function count(page) {
  let prev = -1;
  for (let i = 0; i < 20; i++) { const n = await tileNum(page, 'sCount'); if (n === prev && n > 0) return n; prev = n; await page.waitForTimeout(400); }
  return prev;
}
async function spec(page) {
  let prev = '';
  for (let i = 0; i < 25; i++) { const t = await page.locator('#sSpec').textContent(); if (/\d/.test(t) && t === prev) return tileNum(page, 'sSpec'); prev = t; await page.waitForTimeout(700); }
  return tileNum(page, 'sSpec');
}

const FLAT = { poly: ROOF, tilt: 0, az: 180, auto: false, mt: 'south', rt: 15, rg: '', edge: 1 };
const state = robs => ({ sys: 'roof', prm: { mode: 'roof' }, facets: [FLAT], robs: robs || [] });
// Replaces the saved project and reloads (the app state is not global, so tests go through storage).
async function seed(page, st) {
  await page.evaluate(s => sessionStorage.setItem('seed', JSON.stringify(s)), st);
  await page.reload();
  await expect(page.locator('#map .leaflet-pane').first()).toBeAttached();
  await waitForLayout(page);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(st => {
    let s = sessionStorage.getItem('seed');
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); s = JSON.stringify(st); }
    if (s) { localStorage.setItem('pvplaner.v2', s); sessionStorage.removeItem('seed'); }
  }, state());
  page.errors = await openApp(page);
  await waitForLayout(page);
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

test('south rows: auto spacing, closer rows give more panels but more shading', async ({ page }) => {
  const n1 = await count(page);
  expect(n1).toBeGreaterThan(40);
  expect(n1).toBeLessThan(400);
  await expect(page.locator('#fc0')).toContainText('стъпка');
  const s1 = await spec(page);
  expect(s1).toBeGreaterThan(900);
  await page.locator('#facets [data-k="rg"]').fill('0.3');
  await expect.poll(() => count(page)).toBeGreaterThan(n1);
  await expect.poll(() => spec(page)).toBeLessThan(s1);
});

test('east–west gives more panels; obstacle removes panels; flat roof survives reload', async ({ page }) => {
  const n1 = await count(page);
  await page.locator('#facets [data-k="mt"]').selectOption('ew');
  await expect(page.locator('#facets [data-k="rt"]')).toHaveValue('10');
  await expect.poll(() => count(page)).toBeGreaterThan(n1 * 1.3);
  const n2 = await count(page);
  await seed(page, Object.assign(state([{ poly: SKY, h: 1 }]), { facets: [Object.assign({}, FLAT, { mt: 'ew', rt: 10 })] }));
  await expect(page.locator('#robList')).toContainText('Препятствие 1');
  await expect.poll(() => count(page)).toBeLessThan(n2);
  const n3 = await count(page);
  // bigger setback around the obstacle removes more
  await page.locator('#robPad').fill('2');
  await expect.poll(() => count(page)).toBeLessThan(n3);
  const n4 = await count(page);
  await page.reload();
  await waitForLayout(page);
  await expect.poll(() => count(page)).toBe(n4);
  await expect(page.locator('#facets [data-k="mt"]')).toHaveValue('ew');
});

test('flat roof template from 4 corners, and 3D view with obstacle', async ({ page }) => {
  await page.waitForTimeout(800);
  const view = await page.evaluate(() => JSON.parse(localStorage.getItem('pvplaner.v2')).view);
  await page.evaluate(s => sessionStorage.setItem('seed', JSON.stringify(s)), Object.assign(state([{ poly: SKY, h: 1.5 }]), { facets: [], view }));
  await page.reload();
  await expect(page.locator('#map .leaflet-pane').first()).toBeAttached();
  await page.selectOption('#tplType', 'flat');
  await page.locator('#btnTpl').click();
  const box = await page.locator('#map').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  for (const [dx, dy] of [[-150, -90], [150, -90], [150, 90], [-150, 90]]) { await page.mouse.click(cx + dx, cy + dy); await page.waitForTimeout(150); }
  await expect(page.locator('#facets [data-k="mt"]')).toHaveValue('south');
  await expect.poll(() => count(page)).toBeGreaterThan(5);
  await page.locator('#btn3d').click();
  await expect(page.locator('#v3d')).toBeVisible();
  await page.waitForTimeout(1500);
});
