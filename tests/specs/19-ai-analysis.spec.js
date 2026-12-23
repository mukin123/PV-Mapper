// AI analysis card (Добив): sends a result summary to /api/ai and shows the answer. The server call is stubbed.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test('AI card sends a summary and shows the answer; errors are shown', async ({ page }) => {
  page.errors = await openApp(page);
  let sent = null, fail = false;
  await page.route('**/api/ai', async route => {
    if (fail) return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'AI анализът не е включен' }) });
    sent = JSON.parse(route.request().postData());
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'Грешки и рискове:\n- Тест грешка\nПрепоръки:\n- Тест препоръка' }) });
  });
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await expect(page.locator('#sSpec')).toHaveText(/\d/);
  await goTab(page, 'yield');
  await page.click('#aiRun');
  await expect(page.locator('#aiOut li')).toHaveCount(2);
  await expect(page.locator('#aiOut')).toContainText('Тест препоръка');
  expect(sent.summary.kwp).toBeGreaterThan(0);
  expect(sent.summary.checks.length).toBeGreaterThan(3);
  expect(JSON.stringify(sent)).not.toMatch(/lng|coordinates/);
  fail = true;
  await page.click('#aiRun');
  await expect(page.locator('#aiOut .ae')).toContainText('не е включен');
  expect(page.errors).toEqual([]);
});
