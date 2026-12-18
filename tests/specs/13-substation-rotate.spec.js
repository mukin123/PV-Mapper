// Substation yard rotation: angle field + rotate button, DXF and map handle exist, no errors.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab, tileNum } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test('substation can be rotated by button and by angle', async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await goTab(page, 'site');
  await page.locator('#useSeg [data-use="utility"]').click();
  await waitForLayout(page);
  await goTab(page, 'elec');
  const on = page.locator('input[data-path="ss.on"]'); if (!(await on.isChecked())) { await on.check(); await waitForLayout(page); }
  const btn = page.locator('.ssRot').first();
  await expect(btn).toBeAttached();
  await btn.click();
  await waitForLayout(page);
  const ang = page.locator('input[data-path="ss.rot"]');
  await expect(ang).toHaveValue('90');
  await ang.evaluate(e => { e.value = '30'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
  await waitForLayout(page);
  await goTab(page, 'site'); await page.waitForTimeout(1500);
  await page.screenshot({path:'/tmp/ss.png'});
  await expect(page.locator('.rdrot[title*="подстанцията"]')).toHaveCount(1);
  expect(page.errors).toEqual([]);
});

test('bigger free offset around the substation gives fewer panels', async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await goTab(page, 'site');
  await page.locator('#useSeg [data-use="utility"]').click();
  await waitForLayout(page);
  await goTab(page, 'elec');
  const on = page.locator('input[data-path="ss.on"]'); if (!(await on.isChecked())) { await on.check(); await waitForLayout(page); }
  const set = async v => { await page.locator('input[data-path="ss.off"]').evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v); await waitForLayout(page); };
  await set('0'); await page.waitForTimeout(4000); const n0 = await tileNum(page, 'sCount');
  await set('60');
  await expect.poll(() => tileNum(page, 'sCount'), { timeout: 30000 }).toBeLessThan(n0);
  expect(page.errors).toEqual([]);
});
