# TraceLab (DSA Visual Lab)

Spatial Liquid Glass learning workbench for 7 Computer Science subjects (`CSE205`, `CSE202`, `CSE310`, `CSE326`, `INT108`, `INT306`, `CSE101` — 471 topics), with separated **Frontend** (`frontend/`) and **Backend** (`backend/`) workspaces.

## Project Structure

- `frontend/` — Static Spatial Liquid Glass UI (`index.html`, `css/tracelab-ui.css`, `js/`, `assets/`, `notes/`). Runs independently offline or paired with the backend API.
- `backend/` — Standalone REST API (`server.js`, `data/courses.json`, `migrations/001_schema.sql`, `test/server.test.mjs`) and Cloudflare Worker (`workers/course-api/worker.js` + `wrangler.toml`).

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
