// Single-line diagram editor: move a TP to another feeder, move a feeder to another busbar section, reset.
const { test, expect } = require('@playwright/test');
const { openApp, importFile, waitForLayout, goTab, resultLink } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

async function openSld(page) {
  await goTab(page, 'site');
  await page.locator('#useSeg [data-use="utility"]').click();
  await waitForLayout(page);
  await expect(page.locator('#sSpec')).toHaveText(/\d/);
  await goTab(page, 'file');
  await resultLink(page, 'rlSld');
  await expect(page.locator('#sldvBody table.sldt').first()).toBeVisible();
}
const rowsText = page => page.locator('#sldvBody .sldtW > div > table tbody tr').allInnerTexts();

test('a TP can be moved to another feeder and back to automatic', async ({ page }) => {
  const errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await openSld(page);
  let rows = await rowsText(page);
  expect(rows[0]).toMatch(/ТП1–ТП2/); expect(rows[1]).toMatch(/ТП3–ТП4/);

  await page.locator('#sldvBody summary').click();
  await page.locator('#sldvBody select[data-sldtp$="|1"]').selectOption({ value: '1' }); // ТП2 -> feeder 2
  rows = await rowsText(page);
  expect(rows[0]).toMatch(/ТП1\t/); expect(rows[1]).toMatch(/ТП2–ТП4/);
  await expect(page.locator('#sldvBody svg')).toContainText('ТП2 · ');
  await expect(page.locator('#sldvBody details.slded')).toHaveAttribute('open', '');
  await expect(page.locator('#sldvBody summary')).toContainText('ръчно');

  // kept in the project after reload
  await page.reload();
  await goTab(page, 'file');
  await resultLink(page, 'rlSld');
  rows = await rowsText(page);
  expect(rows[1]).toMatch(/ТП2–ТП4/);

  await page.locator('#sldvBody summary').click();
  await page.locator('#sldvBody [data-sldreset]').click();
  rows = await rowsText(page);
  expect(rows[0]).toMatch(/ТП1–ТП2/);
  expect(errors).toEqual([]);
});

test('with an own substation a feeder can be moved to another busbar section', async ({ page }) => {
  const errors = await openApp(page);
  await page.evaluate(() => localStorage.setItem('pvplaner.settings', JSON.stringify({ ssMin: 1 })));
  await page.reload();
  await importFile(page, 'field.geojson', FIELD);
  await openSld(page);
  await expect(page.locator('#sldvBody svg')).toContainText('MVA');
  await page.locator('#sldvBody summary').click();
  const sec = page.locator('#sldvBody select[data-sldsec]');
  await expect(sec.first()).toBeVisible();
  await expect(sec).toHaveCount(2);
  await sec.first().selectOption({ value: '1' }); // feeder 1 -> section 2, feeder 2 stays on section 1
  await expect(page.locator('#sldvBody svg')).toContainText('Секция 2');
  await expect(page.locator('#sldvBody svg')).toContainText('СВ');
  expect(await page.locator('#sldvBody').innerText()).not.toMatch(/NaN|undefined|Infinity/);
  if (process.env.SLD_SHOT) { await page.screenshot({ path: process.env.SLD_SHOT }); await page.locator('#sldvBody .sldtW').screenshot({ path: process.env.SLD_SHOT + '.ed.png' }); }
  expect(errors).toEqual([]);
});
