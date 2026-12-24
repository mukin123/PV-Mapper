// Error log (⚙ Settings → Error log): uncaught errors are kept in localStorage and can be cleared.
const { test, expect } = require('@playwright/test');
const { openApp } = require('../helpers/app');

test('records uncaught errors and shows them in settings', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => { setTimeout(() => { throw new Error('test-boom'); }, 0); Promise.reject(new Error('test-reject')); });
  await expect.poll(() => page.evaluate(() => window.pvErrLog.get().map(x => x.msg).join('|'))).toMatch(/test-boom.*test-reject|test-reject.*test-boom/);
  await page.evaluate(() => document.getElementById('btnSet').click());
  await expect(page.locator('#errCnt')).toContainText(/[2-9] (записа|entries)/);
  expect(await page.evaluate(() => window.pvErrLog.text())).toContain('test-boom');
  await page.locator('#errClr').click();
  expect(await page.evaluate(() => window.pvErrLog.get().length)).toBe(0);
});
