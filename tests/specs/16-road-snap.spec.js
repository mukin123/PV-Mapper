// Roads snap to the table grid: whole tables across the rows, or the row gap along the rows.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, tileNum, goTab } = require('../helpers/app');
const { FIELD } = require('../helpers/field');
const fs = require('fs'), path = require('path');

// roadSnapFn is inside the app closure, so the function itself is taken from the source and run alone.
const src = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
const m = src.match(/function roadSnapFn[\s\S]*?\n\}\n/);
const roadSnapFn = new Function('PI', m[0] + 'return roadSnapFn;')(Math.PI);

// 3 rows of 20 tables, table 4.4 m wide with 0.02 gap, row 2.3 m deep every 6 m.
const o = { c: 1, s: 0, du: 4.4, fp: 2.3 };
const rects = [];
for (let r = 0; r < 3; r++) for (let j = 0; j < 20; j++) rects.push([j * 4.42, r * 6, 0]);

test('roads across rows take whole tables and the road is not narrower than asked', () => {
  const f = roadSnapFn({ snap: true, width: 4 }, rects, o, 1, 0);
  const u = f(40);
  const dist = rects.filter(r => r[1] === 0).map(r => Math.max(r[0] - u, 0, u - (r[0] + 4.4)));
  expect(dist.filter(d => d < 2.3 - 1e-6).length).toBe(2); // two whole tables go
  expect(Math.min(...dist.filter(d => d >= 2.3 - 1e-6))).toBeGreaterThanOrEqual(2.3 - 1e-6);
  expect(Math.abs(u - 40)).toBeLessThan(5);
});

test('roads along rows sit in the row gap when it is wide enough, else take whole rows', () => {
  const wide = roadSnapFn({ snap: true, width: 3 }, rects, o, 0, 1)(4.4); // gap between rows = 3.7 m >= 3.6
  expect(wide).toBeCloseTo(2.3 + 3.7 / 2, 5);
  const narrow = roadSnapFn({ snap: true, width: 4 }, rects, o, 0, 1)(8.4); // gap too small: a whole row goes
  expect(narrow).toBeCloseTo(7.15, 5); // middle row removed
});

test('off by default and the setting works in the app', async ({ page }) => {
  expect(roadSnapFn({ width: 4 }, rects, o, 1, 0)).toBeNull();
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await page.locator('#useSeg [data-use="utility"]').click();
  await waitForLayout(page);
  await goTab(page, 'terrain');
  const chk = page.locator('#fRoad label', { hasText: 'прилепят' }).locator('input');
  await chk.check();
  await expect.poll(() => tileNum(page, 'sCount')).toBeGreaterThan(1000);
  expect(page.errors).toEqual([]);
});
