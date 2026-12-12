// Settings (⚙): defaults for layout, losses, finance and battery are used by a new project.
const { test, expect } = require('@playwright/test');
const { openApp } = require('../helpers/app');

test('settings defaults are saved and applied to a new project', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => document.getElementById('btnSet').click());
  const body = page.locator('#lossBody');
  await body.locator('[data-ly="margin"]').fill('7');
  await body.locator('[data-ly="shMode"]').selectOption('angle');
  await expect(body.locator('[data-ly="shAng"]')).toBeVisible();
  await expect(body.locator('[data-ly="shT"]')).toBeHidden();
  await body.locator('[data-ly="shAng"]').fill('22');
  await body.locator('[data-ls="soil"]').fill('3.3');
  await body.locator('[data-fg="sellP"]').fill('88');
  await body.locator('[data-fs="ground.eurWp"]').fill('0.81');
  await body.locator('#setBatCost').fill('170');
  await body.locator('#setSave').click();

  const set = await page.evaluate(() => JSON.parse(localStorage.getItem('pvplaner.settings')));
  expect(set.lay.margin).toBe(7);
  expect(set.loss.soil).toBe(3.3);
  expect(set.fin.sellP).toBe(88);
  expect(set.finSys.ground.eurWp).toBe(0.81);
  expect(set.batCost).toBe(170);

  await Promise.all([page.waitForEvent('load'), page.evaluate(() => document.getElementById('pNew').click())]);
  await expect(page.locator('#map .leaflet-pane').first()).toBeAttached();
  await page.waitForTimeout(1200); // defaults are applied 0.6 s after load
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('pvplaner.v2')));
  expect(st.prm.margin).toBe(7);
  expect(st.prm.shMode).toBe('angle');
  expect(st.prm.shAng).toBe('22');
  expect(st.loss.soil).toBe(3.3);
  expect(st.fin.sellP).toBe(88);
  expect(st.bat.cost).toBe(170);
  if (st.sys === 'ground') expect(st.fin.eurWp).toBe(0.81);
  await expect(page.locator('#margin')).toHaveValue('7');
  expect(errors).toEqual([]);
});
