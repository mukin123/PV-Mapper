# PV Planer server (Netlify)

Source for the helper functions on `pv-planer.netlify.app`, rewritten 2026-12 because the original source was lost.

| Path | What |
|---|---|
| `/api/lib` | Equipment library. GET is open; POST (add, replace, delete) needs the key. |
| `/api/proj` | Shared projects. GET is open; POST and DELETE need the key. |
| `/api/prefs` | Settings shared between devices (settings, ★ defaults, battery templates and values). GET is open; POST needs the key. Client side: `sync.js`. |
| `/api/ai` | AI analysis of a project (errors + optimisation tips, in Bulgarian). POST needs the key. Needs env `GEMINI_API_KEY` (Google, free tier, default `gemini-flash-latest`, then `gemini-flash-lite-latest`, then any Flash model Google lists) or `ANTHROPIC_API_KEY` (default `claude-sonnet-5-6`); Gemini wins when both are set. Optional `AI_MODEL`. Client: card „AI анализ на проекта“ in Добив. |
| `/api/pvgis` | PVGIS proxy (PVGIS has no CORS). |
| `/api/backup` | Backups, all calls need the key. GET lists them, GET `?date=YYYY-MM-DD` downloads one, POST makes one now. |
| `backup-nightly` | Scheduled function: every night at 01:00 UTC copies library, projects and settings to the Blobs store `pvplaner-backup`, keeps the last 30. |

The old `ancpi` and `geo` functions are not used by the current app and are not included.

## Write key

Writes need the header `X-PV-Key` to match the Netlify environment variable `PV_WRITE_KEY`.
Without that variable, all writes are refused. The app asks for the key the first time a save is refused and keeps it in the browser.

## Deploy

1. In Netlify, set `PV_WRITE_KEY` (Site configuration > Environment variables).
2. From this folder: `npm install`, then `netlify deploy --prod` (site `pv-planer`).
3. Data is stored in Netlify Blobs (`pvplaner-lib`, `pvplaner-proj`, `pvplaner-prefs`). To load the old data, put the backup as
   `netlify/seed/seed.json` (`{"lib":{...},"proj":[...]}`, git-ignored) before deploying: an empty store fills itself
   from it once. Or later: `PV_WRITE_KEY=... node scripts/restore.mjs <backup-folder-or-file>` (a folder like the 2026-12-11 one, or a nightly backup file)

## Local test

`PV_WRITE_KEY=test netlify functions:serve --offline --port 9999`

## Backups

Download one: `curl -H "X-PV-Key: ..." "https://pv-planer.netlify.app/api/backup?date=2026-12-12" -o backup.json`.
Restore it: `PV_WRITE_KEY=... node scripts/restore.mjs backup.json`. Restore adds or overwrites; it does not delete newer projects.
