// Bifacial rear side: hourly model with ground albedo and table height (Добив → „Терен под масите и двулицеви панели“).
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab, tileNum, bgNum } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

async function read(page) {
  let prev = '', cur = null;
  for (let i = 0; i < 20; i++) {
    const t = await page.locator('#lossTree').innerText(), m = t.match(/Задна страна \(двулицеви\)\s*\+?([\d,]+)/);
    cur = { rear: m ? bgNum(m[1]) : 0, spec: await tileNum(page, 'sSpec') };
    const k = JSON.stringify(cur); if (k === prev) return cur; prev = k; await page.waitForTimeout(800);
  }
  return cur;
}
async function set(page, path, v) {
  const el = page.locator(`#fBif [data-path="${path}"]`);
  if (await el.evaluate(e => e.tagName) === 'SELECT') await el.selectOption(String(v));
  else { await el.fill(String(v)); await el.dispatchEvent('change'); }
}

test.beforeEach(async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await expect(page.locator('#sSpec')).toHaveText(/\d/);
  await goTab(page, 'yield');
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

test('albedo and table height raise the rear-side gain', async ({ page }) => {
  await expect(page.locator('#bifCard')).toBeVisible();
  const base = await read(page);
  expect(base.rear).toBeGreaterThan(2); expect(base.rear).toBeLessThan(9);
  await set(page, 'prm.alb', 0.45);
  await expect.poll(async () => (await read(page)).rear).toBeGreaterThan(base.rear * 1.5);
  const white = await read(page);
  expect(white.spec).toBeGreaterThan(base.spec);
  await set(page, 'prm.alb', 0.2);
  await set(page, 'prm.hgt', 2);
  await expect.poll(async () => (await read(page)).rear).toBeGreaterThan(base.rear);
});

test('flat percent mode uses the loss template value', async ({ page }) => {
  await set(page, 'prm.bifM', 'flat');
  await expect(page.locator('#fBif [data-path="prm.hgt"]')).toHaveCount(1);
  await expect(page.locator('#fBif [data-path="prm.hgt"]')).toBeHidden();
  await expect.poll(async () => (await read(page)).rear).toBe(4);
});
