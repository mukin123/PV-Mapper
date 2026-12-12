// Language (⚙ Settings → Език / Language): Bulgarian by default, English on request, kept after reload and synced in pvplaner.settings.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test('switches the app between Bulgarian and English', async ({ page }) => {
  const errors = await openApp(page);
  await expect(page.locator('#btnDraw')).toHaveText('Добави масив');

  await page.evaluate(() => document.getElementById('btnSet').click());
  await page.locator('#setLang [data-l="en"]').click();
  await expect(page.locator('#btnDraw')).toHaveText('Add array');
  await expect(page.locator('#setLang [data-l="en"]')).toHaveClass(/on/);
  const set = await page.evaluate(() => JSON.parse(localStorage.getItem('pvplaner.settings')));
  expect(set.lang).toBe('en');
  await page.locator('#lossv .rbar button').click();

  // New text added by the app later is translated too, and the results still work.
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await expect(page.locator('#tabs [data-go="terrain"]')).toContainText('Layout');
  const cyr = await page.evaluate(() => {
    const out = [], w = document.createTreeWalker(document.getElementById('side'), NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) if (/[А-Яа-я]{3,}/.test(n.nodeValue) && n.parentElement.offsetParent) out.push(n.nodeValue.trim());
    return out;
  });
  expect(cyr.filter(t => !/Тест|Български|Език/.test(t))).toEqual([]);

  // Stays English after reload; the library page follows.
  await page.reload();
  await expect(page.locator('#btnDraw')).toHaveText('Add array');
  await page.goto('library.html');
  await expect(page.locator('body')).toContainText('LIBRARY');

  // Back to Bulgarian.
  await page.goto('index.html');
  await page.evaluate(() => document.getElementById('btnSet').click());
  await Promise.all([page.waitForEvent('load'), page.locator('#setLang [data-l="bg"]').click()]);
  await expect(page.locator('#btnDraw')).toHaveText('Добави масив');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pvplaner.settings')).lang)).toBeUndefined();
  expect(errors).toEqual([]);
});
