# TraceLab (DSA Visual Lab)

Spatial Liquid Glass learning workbench for 7 Computer Science subjects (`CSE205`, `CSE202`, `CSE310`, `CSE326`, `INT108`, `INT306`, `CSE101` — 471 topics), with separated **Frontend** (`frontend/`) and **Backend** (`backend/`) workspaces.

## Project Structure

- `frontend/` — Static Spatial Liquid Glass UI (`index.html`, `css/tracelab-ui.css`, `js/`, `assets/`, `notes/`). Live on Cloudflare Workers at https://tracelab.jyothiradithya6675.workers.dev.
- `backend/` — Standalone REST API (`server.js`, `data/courses.json`, `migrations/001_schema.sql`, `test/server.test.mjs`) and Cloudflare Worker (`workers/course-api/worker.js` + `wrangler.toml`).
- `android/` — Standalone Kotlin/Jetpack Compose Android app (`com.tracelab.app`) with its own independent bundled UI (`android/app/src/main/assets/www/`), native Print/PDF bridge, and in-app GitHub Release updates (website edits do not affect Android, and Android edits do not affect the website).

## Android App Download

- **Android Phone Direct Install APK (Android 7–16 / Android 13+ compatible):** https://github.com/Radityaa06/DSA-Visual-Lab/releases/latest/download/TraceLab-Android.apk
- **Latest Release Page:** https://github.com/Radityaa06/DSA-Visual-Lab/releases/latest
- **Direct Raw Mirror (if release assets are throttled):** https://raw.githubusercontent.com/Radityaa06/DSA-Visual-Lab/main/android/release/TraceLab-Android.apk

The app checks for a newer release when it opens. Select **Download & Install** to download it in-app and open Android's installer; Android requires confirmation for each install and may ask you to allow installs from TraceLab. Apps with an older updater must install this update manually once before in-app APK updates can work.

## Running Locally

### Option 1: Combined Full-Stack Server (Backend + Frontend)
```bash
npm start
# Opens API + Frontend on http://127.0.0.1:4000
```

### Option 2: Separate Frontend & Backend Processes
```bash
# Terminal 1: Backend REST API on http://127.0.0.1:4000
npm run start:backend

# Terminal 2: Static Frontend on http://localhost:3000
npm run start:frontend
```

## Backend API Endpoints

- `GET /api/health` (`GET /health`) — Backend status + course/topic totals (`7` courses, `471` topics).
- `GET /api/v1/subjects` (`GET /v1/subjects`) — List all subjects.
- `GET /api/v1/subjects/:code` (`GET /v1/subjects/:code`) — Full syllabus JSON for a course.
- `GET /api/v1/search?q=...` — Cross-course topic search across all 471 topics.
- `GET|PUT /api/v1/state?clientId=...` — Sync progress, bookmarks, theme, and last studied topic.
- `POST /api/v1/compile` — Server-side Wandbox code execution proxy.

## Tests

```bash
npm test
```
