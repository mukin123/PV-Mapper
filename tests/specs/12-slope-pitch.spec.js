// Row pitch follows the terrain slope (fixed mount, auto pitch): wider rows on a north-facing slope,
// denser rows on a south-facing slope, same as before with the option off.
const { test, expect } = require('@playwright/test');
const zlib = require('zlib');
const { openApp, importFile, waitForLayout, goTab, tileNum, bgNum } = require('../helpers/app');
const { FIELD } = require('../helpers/field');

// Terrarium PNG (256x256) with height = 1000 m + grade × distance to the south (grade > 0: rises to the south).
function crc32(b) { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  let r = 0xffffffff; for (const x of b) r = t[(r ^ x) & 0xff] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); }
function terrTile(z, y, grade) {
  const lat = 42.5, n = 2 ** z, mpp = 40075016 * Math.cos(lat * Math.PI / 180) / n / 256;
  const r = lat * Math.PI / 180, Y0 = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n * 256;
  const raw = Buffer.alloc(256 * (1 + 256 * 3));
  for (let j = 0; j < 256; j++) {
    const h = 1000 + (y * 256 + j - Y0) * mpp * grade + 32768, R = Math.floor(h / 256), G = Math.floor(h) % 256, B = Math.round((h % 1) * 256) % 256;
    const o = j * (1 + 768); raw[o] = 0;
    for (let i = 0; i < 256; i++) { raw[o + 1 + i * 3] = R; raw[o + 2 + i * 3] = G; raw[o + 3 + i * 3] = B; }
  }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(256, 0); ih.writeUInt32BE(256, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

async function run(page, grade) {
  page.errors = await openApp(page);
  await page.route(/elevation-tiles-prod\/terrarium/, route => {
    const m = route.request().url().match(/terrarium\/(\d+)\/(\d+)\/(\d+)\.png/);
    return route.fulfill({ contentType: 'image/png', body: terrTile(+m[1], +m[3], grade) });
  });
  await importFile(page, 'field.geojson', FIELD);
  await waitForLayout(page);
  await expect(page.locator('#sSpec')).toHaveText(/\d/);
  await expect(page.locator('#dPitch')).toContainText('по наклона', { timeout: 30000 });
  const on = { count: await tileNum(page, 'sCount'), pitch: bgNum(await page.locator('#dPitch').textContent()) };
  await goTab(page, 'terrain');
  const cb = page.locator('input[data-path="terr.vpitch"]');
  await cb.uncheck();
  await expect(page.locator('#dPitch')).not.toContainText('по наклона');
  await expect.poll(() => tileNum(page, 'sCount')).not.toBe(on.count);
  const off = { count: await tileNum(page, 'sCount'), pitch: bgNum(await page.locator('#dPitch').textContent()) };
  expect(page.errors).toEqual([]);
  return { on, off };
}

test('north-facing slope: wider rows, fewer panels', async ({ page }) => {
  const r = await run(page, 0.12); // rises to the south = falls to the north
  expect(r.on.pitch).toBeGreaterThan(r.off.pitch * 1.1);
  expect(r.on.count).toBeLessThan(r.off.count);
});

test('south-facing slope: denser rows, more panels', async ({ page }) => {
  const r = await run(page, -0.12);
  expect(r.on.pitch).toBeLessThan(r.off.pitch * 0.95);
  expect(r.on.count).toBeGreaterThan(r.off.count);
});
