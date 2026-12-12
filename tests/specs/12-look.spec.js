// Look (⚙ Settings → Нов / Класически изглед): new look by default, classic on request, kept after reload.
const { test, expect } = require('@playwright/test');
const { openApp } = require('../helpers/app');

test('switches between the new and the classic look', async ({ page }) => {
  const errors = await openApp(page);
  const isNew = () => page.evaluate(() => document.documentElement.classList.contains('ui2'));
  expect(await isNew()).toBe(true);

  await page.evaluate(() => document.getElementById('btnSet').click());
  await expect(page.locator('#setLook [data-k="new"]')).toHaveClass(/on/);
  await page.locator('#setLook [data-k="classic"]').click();
  expect(await isNew()).toBe(false);
  await expect(page.locator('#setLook [data-k="classic"]')).toHaveClass(/on/);

  await page.reload();
  expect(await isNew()).toBe(false);

  await page.evaluate(() => document.getElementById('btnSet').click());
  await page.locator('#setLook [data-k="new"]').click();
  await page.reload();
  expect(await isNew()).toBe(true);
  expect(errors).toEqual([]);
});
