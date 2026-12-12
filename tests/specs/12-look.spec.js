// Look (⚙ Settings → Нов / Класически изглед): new look by default, classic on request, kept after reload.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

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

test('new look: 4 steps and the map tools are in two menus', async ({ page }) => {
  const errors = await openApp(page);
  await expect(page.locator('#tabs button:visible')).toHaveCount(4);
  await expect(page.locator('#btnZone')).toBeHidden();
  await page.locator('#ddAdd > button').click();
  await expect(page.locator('#ddAdd .ddp button')).toContainText(['Масив', 'Имот от кадастъра', 'Забранена зона', 'Път за достъп']);
  await page.locator('#ddAdd .ddp button', { hasText: 'Забранена зона' }).click();
  await expect(page.locator('#map')).toHaveClass(/drawing/);
  await expect(page.locator('#btnDraw')).toHaveText('Отказ');
  await page.locator('#btnDraw').click();
  await expect(page.locator('#map')).not.toHaveClass(/drawing/);
  await page.locator('#ddEdit > button').click();
  await expect(page.locator('#ddEdit .ddp button').first()).toContainText('Точки');
  expect(errors).toEqual([]);
});

test('new look: a new subobject is added from the subobject list', async ({ page }) => {
  const errors = await openApp(page);
  await expect(page.locator('#btnTheme')).toBeHidden();
  await expect(page.locator('#subAdd')).toBeHidden();
  await page.locator('#subSel').selectOption('new');
  await expect(page.locator('#subSel option:not([value="new"])')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('new look: no right panel on desktop, the result in the top bar opens it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = await openApp(page);
  await expect(page.locator('#dock')).toBeHidden();
  await expect(page.locator('#tKpi')).toContainText('Начертай');
  await page.locator('#tKpi').click();
  await expect(page.locator('#dock')).toBeVisible();
  await page.locator('#tKpi').click();
  await expect(page.locator('#dock')).toBeHidden();
  expect(errors).toEqual([]);
});

test('new look: bulk area actions are under „⋯ Още действия“', async ({ page }) => {
  const errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await goTab(page, 'site');
  await expect(page.locator('#plotsBody .iaMore')).toBeVisible();
  await expect(page.locator('#iaMerge')).toBeHidden();
  await page.locator('#plotsBody .iaMore > summary').click();
  await expect(page.locator('#iaMerge')).toBeVisible();
  expect(errors).toEqual([]);
});

test('new look: a saved project is saved again automatically after a change', async ({ page }) => {
  const errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await expect(page.locator('#qSave')).toHaveText('💾 Запази');
  await page.locator('#tProj').click();
  await page.fill('#pwName', 'Авто');
  await page.locator('#pwSave').click();
  await expect(page.locator('#toast')).toContainText('записан на сървъра');
  await page.locator('#lossv .rbar button').click();
  await expect(page.locator('#qSave')).toHaveText('✓ Запазено');
  let posts = 0;
  page.on('request', r => { if (r.method() === 'POST' && /api\/proj/.test(r.url())) posts++; });
  await goTab(page, 'terrain');
  await page.fill('#margin', '12');
  await page.locator('#margin').dispatchEvent('change');
  await expect(page.locator('#qSave')).toHaveText('● Промени…');
  await expect(page.locator('#qSave')).toHaveText('✓ Запазено', { timeout: 30000 });
  expect(posts).toBe(1);
  expect(errors).toEqual([]);
});
