// BESS sub-site: no PV-only cards, same substation card as PV, layouts/clearances in their own window.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test('BESS sub-site config: PV cards hidden, substation card like PV, layouts in a window', async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await page.selectOption('#subKind', 'bess');
  await goTab(page, 'site');
  await expect(page.locator('#infraCard')).toBeVisible();
  // substation: same fields as the PV card (rotation, free offset), with defaults shown
  await expect(page.locator('#fSS2 input[data-path="ss.off"]')).toHaveValue('35');
  await expect(page.locator('#fSS2 input[data-path="ss.rot"]')).toHaveValue('0');
  // PV-only cards are hidden
  await goTab(page, 'terrain');
  await expect(page.locator('section.pvOnly:visible')).toHaveCount(0);
  // layouts: tab shows a summary, the editor opens in its own window
  await goTab(page, 'bess');
  await expect(page.locator('#bessBox [data-t="cols"]')).toHaveCount(0);
  await page.locator('#tplWin').click();
  await expect(page.locator('#lossv')).toBeVisible();
  await expect(page.locator('#lossBody [data-t="gx"]')).toBeVisible();
  await expect(page.locator('#lossBody [data-rg="toSS"]')).toBeVisible();
  await page.locator('#lossBody [data-t="cols"]').fill('3');
  await page.locator('#lossBody [data-t="cols"]').dispatchEvent('change');
  await expect(page.locator('#lossBody [data-t="cols"]')).toHaveValue('3');
  await expect(page.locator('#bessBox')).toContainText('6 ×');
  expect(page.errors).toEqual([]);
});
