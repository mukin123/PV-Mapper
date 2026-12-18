// Sanity check card (Добив → „Проверка за разумност“): flags values outside normal ranges and suggests fixes.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test.beforeEach(async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await expect(page.locator('#sSpec')).toHaveText(/\d/);
  await goTab(page, 'yield');
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

test('sanity card lists checks with status', async ({ page }) => {
  const rows = page.locator('#chkOut .cr');
  await expect(rows.first()).toBeVisible();
  const txt = await page.locator('#chkOut').innerText();
  expect(txt).toMatch(/GCR/);
  expect(txt).toMatch(/Специфичен добив/);
  expect(txt).toMatch(/DC\/AC/);
  expect(await rows.count()).toBeGreaterThanOrEqual(5);
});

test('tight row pitch raises a GCR warning with a pitch suggestion', async ({ page }) => {
  const gcr = page.locator('#chkOut .cr', { hasText: 'GCR' });
  await expect(gcr).not.toHaveAttribute('data-chk', 'bad');
  await goTab(page, 'site');
  await page.evaluate(() => { const m = document.getElementById('shMode'); m.value = 'pitch'; m.dispatchEvent(new Event('change', { bubbles: true })); const e = document.getElementById('pitch'); e.value = '3.2'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  await waitForLayout(page);
  await goTab(page, 'yield');

  await expect(gcr).toHaveAttribute('data-chk', /warn|bad/, { timeout: 30000 });
  await expect(gcr).toContainText('увеличи отстоянието');
});
