# PV Planer server (Netlify)

Source for the helper functions on `pv-planer.netlify.app`, rewritten 2026-12 because the original source was lost.

| Path | What |
|---|---|
| `/api/lib` | Equipment library. GET is open; POST (add, replace, delete) needs the key. |
| `/api/proj` | Shared projects. GET is open; POST and DELETE need the key. |
| `/api/prefs` | Settings shared between devices (settings, ★ defaults, battery templates and values). GET is open; POST needs the key. Client side: `sync.js`. |
| `/api/pvgis` | PVGIS proxy (PVGIS has no CORS). |

The old `ancpi` and `geo` functions are not used by the current app and are not included.

## Write key

Writes need the header `X-PV-Key` to match the Netlify environment variable `PV_WRITE_KEY`.
Without that variable, all writes are refused. The app asks for the key the first time a save is refused and keeps it in the browser.

## Deploy

1. In Netlify, set `PV_WRITE_KEY` (Site configuration > Environment variables).
2. From this folder: `npm install`, then `netlify deploy --prod` (site `pv-planer`).
3. Data is stored in Netlify Blobs (`pvplaner-lib`, `pvplaner-proj`, `pvplaner-prefs`). To load the old data, put the backup as
   `netlify/seed/seed.json` (`{"lib":{...},"proj":[...]}`, git-ignored) before deploying: an empty store fills itself
   from it once. Or later: `PV_WRITE_KEY=... node scripts/restore.mjs <backup-folder>`

## Local test

`PV_WRITE_KEY=test netlify functions:serve --offline --port 9999`
