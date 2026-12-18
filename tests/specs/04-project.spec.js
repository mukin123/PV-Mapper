// Projects: save to the server and open again, save/open as a JSON file.
// The server is a fake one inside the test, so real projects are never touched.
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { openApp, importFile, tileNum, waitForLayout, goTab } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

test.beforeEach(async ({ page }) => {
  page.errors = await openApp(page);
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
});
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

test('save to server, start a new project, open the saved one again', async ({ page }) => {
  const count = await tileNum(page, 'sCount');
  await page.locator('#tProj').click();
  await page.fill('#pwName', 'Тест проект');
  await page.locator('#pwSave').click();
  await expect(page.locator('#toast')).toContainText('записан на сървъра');

  await Promise.all([page.waitForEvent('load'), page.locator('#pwNew').click()]); // the projects window is still open
  await expect(page.locator('#sCount')).toHaveText('—');

  await page.locator('#tProj').click();
  await Promise.all([page.waitForEvent('load'), page.locator('.pwrow[data-v^="s:"]', { hasText: 'Тест проект' }).click()]); // the server copy
  await waitForLayout(page);
  expect(await tileNum(page, 'sCount')).toBe(count);
  await expect(page.locator('#tProjName')).toHaveText('Тест проект');
});

test('save as JSON file and open it again', async ({ page }, info) => {
  const count = await tileNum(page, 'sCount');
  await goTab(page, 'file');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#pFile').click()]);
  const file = info.outputPath('project.json');
  await dl.saveAs(file);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(j.app).toBe('pv-planer');
  expect(j.state.plots.length).toBe(1);

  await page.evaluate(() => { localStorage.clear(); });
  await page.reload();
  await expect(page.locator('#sCount')).toHaveText('—');

  await Promise.all([page.waitForEvent('load'), page.setInputFiles('#pFileIn', file)]);
  await waitForLayout(page);
  expect(await tileNum(page, 'sCount')).toBe(count);
});

test('rename a project saved on the server', async ({ page }) => {
  await page.locator('#tProj').click();
  await page.fill('#pwName', 'Стар проект');
  await page.locator('#pwSave').click();
  await expect(page.locator('#toast')).toContainText('записан на сървъра');
  await page.evaluate(() => { window.prompt = () => 'Нов проект 2'; });
  await page.locator('.pwrow[data-v^="s:"]', { hasText: 'Стар проект' }).locator('[data-ren]').click();
  await expect(page.locator('.pwrow[data-v^="s:"]', { hasText: 'Нов проект 2' })).toHaveCount(1, { timeout: 8000 });
  await expect(page.locator('.pwrow[data-v^="s:"]', { hasText: 'Стар проект' })).toHaveCount(0);
});
