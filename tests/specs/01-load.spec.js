// The app opens without JavaScript errors on desktop and phone.
const { test, expect } = require('@playwright/test');
const { openApp, goTab } = require('../helpers/app');

for (const vp of [{ name: 'desktop', width: 1400, height: 900 }, { name: 'phone', width: 390, height: 844 }]) {
  test(`opens without errors (${vp.name})`, async ({ page }) => {
    const errors = await openApp(page, { viewport: vp });
    await expect(page).toHaveTitle('PV Планер');
    await expect(page.locator('#kpiTxt')).toContainText('Начертай');
    await page.waitForTimeout(1500);
    expect(errors).toEqual([]);
  });
}

test('every step tab opens without errors', async ({ page }) => {
  const errors = await openApp(page);
  for (const tab of ['site', 'mount', 'terrain', 'elec', 'yield', 'fin', 'file']) {
    await goTab(page, tab);
    await expect(page.locator(`section.card[data-tab~="${tab}"]`).first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});
