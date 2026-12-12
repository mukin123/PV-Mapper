// Shared steps: open the app clean, import a boundary, read the result tiles.
const { expect } = require('@playwright/test');
const { installStubs } = require('./stubs');

// Opens index.html with empty storage and offline stubs. Returns a list that collects JS errors.
async function openApp(page, { viewport } = {}) {
  if (viewport) await page.setViewportSize(viewport);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e && e.stack || e)));
  page.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text())) errors.push(m.text());
  });
  page.on('dialog', d => d.accept()); // confirm()/alert() would block the test
  await installStubs(page);
  await page.goto('index.html');
  await expect(page.locator('#map .leaflet-pane').first()).toBeAttached();
  return errors;
}

// In the new look the 8 steps are grouped into 4; a step without its own button opens with its group.
const GROUPS = [['site'], ['mount', 'terrain'], ['elec', 'bess'], ['yield', 'fin', 'file']];
async function goTab(page, tab) {
  const own = page.locator(`#tabs [data-go="${tab}"]`);
  if (await own.isVisible()) return own.click();
  const g = GROUPS.find(x => x.includes(tab)) || [tab];
  for (const k of g) {
    const b = page.locator(`#tabs [data-go="${k}"]`);
    if (await b.isVisible()) return b.click();
  }
  await own.click();
}

// Buttons in the results panel (⛶ Схема, ⛶ Финанси, PDF). In the new look the panel opens from the result in the top bar.
async function resultLink(page, id) {
  const b = page.locator('#' + id);
  if (!(await b.isVisible())) await page.locator('#tKpi').click();
  await b.click();
}

// Opens Площи → Импорт dialog.
async function openImport(page) {
  await goTab(page, 'site');
  await page.locator('#btnImp').click();
  await expect(page.locator('#impCrs')).toBeVisible();
}

async function importFile(page, name, content) {
  await openImport(page);
  await page.setInputFiles('#impFileIn', { name, mimeType: 'application/octet-stream', buffer: Buffer.from(content) });
}

async function importCoords(page, crs, text) {
  await openImport(page);
  await page.selectOption('#impCrs', crs);
  await page.fill('#impTxt', text);
  await page.locator('#impGo').click();
}

// Number shown in Bulgarian format ("20 586", "11,94") -> JS number.
function bgNum(s) {
  const m = String(s).replace(/[\s  ]/g, '').replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? +m[0] : NaN;
}

async function tileNum(page, id) {
  return bgNum(await page.locator('#' + id).textContent());
}

// Waits until the layout gives a panel count.
async function waitForLayout(page) {
  await expect(page.locator('#sCount')).toHaveText(/\d/);
}

const MAP_CENTER = page => page.evaluate(() => {
  // the Leaflet map is not global; read the centre from the attribution-free tile positions is fragile,
  // so we use the saved state instead (it keeps the plot coordinates).
  const s = JSON.parse(localStorage.getItem('pvplaner.v2') || '{}');
  const p = (s.plots || [])[0] || [];
  const n = p.length || 1;
  return { lat: p.reduce((a, q) => a + q[0], 0) / n, lng: p.reduce((a, q) => a + q[1], 0) / n, plots: (s.plots || []).length };
});

module.exports = { openApp, goTab, resultLink, openImport, importFile, importCoords, bgNum, tileNum, waitForLayout, plotCenter: MAP_CENTER };
