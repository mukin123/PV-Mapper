// A huge area (e.g. the Black Sea from the cadastre) saved in storage must not freeze the app on load.
const { test, expect } = require('@playwright/test');
const { installStubs } = require('../helpers/stubs');

test('huge saved plot is dropped on load, normal plot stays', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await installStubs(page);
  const sea = [[42.5, 28.0], [43.5, 28.0], [43.5, 29.5], [42.5, 29.5]]; // ~1.3 million ha
  const ok = [[42.70, 25.30], [42.70, 25.302], [42.702, 25.302], [42.702, 25.30]]; // ~3 ha
  await page.addInitScript(([sea, ok]) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('pvplaner.v2', JSON.stringify({ plots: [ok, sea], plotInfo: [{ id: 'a' }, { id: 'sea' }] }));
    }
  }, [sea, ok]);
  await page.goto('index.html');
  await expect(page.locator('#map .leaflet-pane').first()).toBeAttached();
  await page.waitForTimeout(2500);
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('pvplaner.v2')));
  expect(st.plots.length).toBe(1);
  expect(st.plotInfo[0].id).toBe('a');
  expect(errors).toEqual([]);
});
