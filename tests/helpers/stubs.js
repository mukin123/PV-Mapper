// Fake answers for every outside service, so tests run offline and give the same result every time.
const PNG1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

// Synthetic hourly weather (clear-sky-like, Bulgarian climate) in the Open-Meteo archive format.
function openMeteo(url) {
  const u = new URL(url);
  const lat = +u.searchParams.get('latitude');
  const lon = +u.searchParams.get('longitude');
  const t0 = Date.parse(u.searchParams.get('start_date') + 'T00:00Z');
  const t1 = Date.parse(u.searchParams.get('end_date') + 'T23:00Z');
  const time = [], ghi = [], dni = [], dhi = [], temp = [];
  const rad = Math.PI / 180;
  for (let t = t0; t <= t1; t += 3600e3) {
    const d = new Date(t);
    const doy = Math.floor((t - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1;
    const decl = 23.45 * Math.sin(rad * 360 / 365 * (284 + doy));
    const solarHour = d.getUTCHours() + 0.5 + lon / 15;
    const ha = (solarHour - 12) * 15;
    const sinEl = Math.sin(lat * rad) * Math.sin(decl * rad) + Math.cos(lat * rad) * Math.cos(decl * rad) * Math.cos(ha * rad);
    const cloud = 0.55 + 0.25 * Math.sin(rad * 360 / 365 * (doy - 100)); // sunnier in summer
    let g = 0, b = 0, f = 0;
    if (sinEl > 0) {
      b = 900 * cloud * Math.pow(sinEl, 0.3);
      f = 120 * sinEl + 40 * (1 - cloud);
      g = b * sinEl + f;
    }
    time.push(d.toISOString().slice(0, 13) + ':00');
    ghi.push(+g.toFixed(1)); dni.push(+b.toFixed(1)); dhi.push(+f.toFixed(1));
    temp.push(+(12 + 11 * Math.sin(rad * 360 / 365 * (doy - 110)) + 4 * Math.sin((solarHour - 9) * 15 * rad)).toFixed(1));
  }
  return {
    latitude: lat, longitude: lon, timezone: 'GMT',
    hourly: { time, shortwave_radiation: ghi, direct_normal_irradiance: dni, diffuse_radiation: dhi, temperature_2m: temp },
  };
}

// PVGIS monthly answer (same shape as the /api/pvgis Netlify function returns).
function pvgis(url) {
  const u = new URL(url);
  if (u.searchParams.get('tool') === 'horizon') return {
    inputs: { location: { latitude: +u.searchParams.get('lat'), longitude: +u.searchParams.get('lon'), elevation: 432 } },
    outputs: {
      horizon_profile: Array.from({ length: 49 }, (_, i) => ({ A: -180 + i * 7.5, H_hor: i % 8 === 2 ? 4.2 : 1.1 })),
      summer_solstice: Array.from({ length: 49 }, (_, i) => ({ 'A_sun(s)': -120 + i * 5, 'H_sun(s)': Math.max(0, 70 - Math.abs(i - 24) * 3) })),
      winter_solstice: Array.from({ length: 49 }, (_, i) => ({ 'A_sun(w)': -60 + i * 2.5, 'H_sun(w)': Math.max(0, 24 - Math.abs(i - 24)) })),
    },
  };
  const axis = u.searchParams.get('inclined_axis') === '1';
  const angle = +(u.searchParams.get('angle') || 0);
  const k = 1 + (axis ? 0.25 : Math.min(angle, 35) / 35 * 0.12);
  const H = [55, 75, 120, 150, 185, 200, 215, 200, 155, 115, 65, 50].map(v => +(v * k).toFixed(1));
  const month = H.map((h, i) => ({ month: i + 1, E_m: +(h * 0.82).toFixed(1), 'H(i)_m': h }));
  const tot = { 'H(i)_y': H.reduce((a, b) => a + b, 0), E_y: month.reduce((a, b) => a + b.E_m, 0) };
  const key = axis ? 'inclined_axis' : 'fixed';
  const flat = { 'H(i)_y': 1450, E_y: 1190 };
  return {
    inputs: { meteo_data: { radiation_db: 'PVGIS-SARAH3', year_min: 2005, year_max: 2023 } },
    outputs: { monthly: { [key]: month }, totals: axis ? { inclined_axis: tot, fixed: flat } : { fixed: tot } },
  };
}

// Small equipment library (test data only).
const LIB = {
  pan: [{ man: 'TestSolar', model: 'TS-600', wp: 600, l: 2278, w: 1134, voc: 52, isc: 14.6, vmp: 43.6, imp: 13.8, muVoc: -0.25, muIsc: 0.05, muPmp: -0.3, ncell: 132, tech: 'SiMono', src: 'test', t: 1 }],
  loss: [], fin: [],
};

// In-memory server for /api/proj, so save/load can be tested without touching the real server.
function makeProjServer() {
  const store = new Map();
  let n = 0;
  return async function (route) {
    const req = route.request();
    const u = new URL(req.url());
    const id = u.searchParams.get('id');
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (req.method() === 'GET' && !id) return json([...store.values()].map(p => p.meta));
    if (req.method() === 'GET') return store.has(id) ? json(store.get(id)) : json({ error: 'not found' }, 404);
    if (req.method() === 'POST') {
      const b = req.postDataJSON();
      const meta = { id: 'ptest' + (++n), name: b.name, t: Date.now(), kwp: b.kwp, lat: b.lat, lng: b.lng };
      store.set(meta.id, { ...b, meta });
      return json({ ok: true, meta });
    }
    if (req.method() === 'DELETE') { store.delete(id); return json({ ok: true }); }
    return json({ error: 'bad method' }, 405);
  };
}

async function installStubs(page) {
  const calls = { external: new Set() };
  const proj = makeProjServer();
  await page.route(u => !/^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(u.href), async route => {
    const url = route.request().url();
    const host = new URL(url).host;
    calls.external.add(host);
    if (host === 'archive-api.open-meteo.com') return route.fulfill({ contentType: 'application/json', body: JSON.stringify(openMeteo(url)) });
    if (/pv-planer\.netlify\.app\/api\/pvgis/.test(url)) return route.fulfill({ contentType: 'application/json', body: JSON.stringify(pvgis(url)) });
    if (/pv-planer\.netlify\.app\/api\/lib/.test(url)) return route.fulfill({ contentType: 'application/json', body: JSON.stringify(LIB) });
    if (/pv-planer\.netlify\.app\/api\/proj/.test(url)) return proj(route);
    if (/\.(png|jpe?g)(\?|$)/.test(url) || /tile|arcgisonline|MapServer/.test(url)) return route.fulfill({ contentType: 'image/png', body: PNG1x1 });
    if (host === 'fonts.googleapis.com') return route.fulfill({ contentType: 'text/css', body: '' });
    return route.abort(); // everything else (cadastre, geocoding, DEM, NASA…) behaves as offline
  });
  return calls;
}

module.exports = { installStubs };
