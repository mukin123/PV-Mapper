// PVGIS data: horizon profile and GHI (also when Open-Meteo does not answer).
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test('horizon profile is loaded from /api/pvgis?tool=horizon', async ({ page }) => {
  const errors = await openApp(page);
  const asked = [];
  page.on('request', r => { if (/api\/pvgis\?tool=horizon/.test(r.url())) asked.push(r.url()); });
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await goTab(page, 'terrain');
  await expect(page.locator('#hzOut svg')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('#hzOut')).toContainText('432 m');
  expect(asked.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('GHI comes from PVGIS when Open-Meteo fails', async ({ page }) => {
  const errors = await openApp(page);
  await page.route(/archive-api\.open-meteo\.com/, r => r.fulfill({ status: 429, body: '{"error":true}' }));
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await goTab(page, 'yield');
  await expect(page.locator('#yStatus')).toContainText('Метеоданните не се заредиха', { timeout: 15000 });
  await expect(page.locator('#radOut')).toContainText(/1\s?585/, { timeout: 15000 }); // flat PVGIS stub sum
  expect(errors).toEqual([]);
});
