# TraceLab (DSA Visual Lab)

TraceLab is a computer science learning workspace for 7 subjects (`CSE205`, `CSE202`, `CSE310`, `CSE326`, `INT108`, `INT306`, `CSE101` — 471 topics), with separate **Frontend** (`frontend/`) and **Backend** (`backend/`) workspaces.

- **Live Website:** https://tracelab.jyothiradithya6675.workers.dev
- **Admin Portal:** https://tracelab.jyothiradithya6675.workers.dev/admin.html

## Project Structure

- `frontend/` — Existing static production UI (`index.html`, `css/`, `js/`, `assets/`, `notes/`), currently served by the TraceLab Cloudflare Worker.
- `web/` — New React + TypeScript + Material UI client. This is the first stage of a feature-by-feature migration; the existing deployment remains active until the replacement reaches feature parity.
- `backend/` — Standalone REST API (`server.js`, `data/courses.json`, `migrations/001_schema.sql`, `test/server.test.mjs`) and Cloudflare Worker (`workers/course-api/worker.js` + `wrangler.toml`).
- `android/` — Standalone Kotlin/Jetpack Compose Android app (`com.tracelab.app`) with its own independent bundled UI (`android/app/src/main/assets/www/`), native Print/PDF bridge, and in-app GitHub Release updates (website edits do not affect Android, and Android edits do not affect the website).

## Android App Download

- **Android Phone Direct Install APK (Android 7–16 / Android 13+ compatible):** https://github.com/Radityaa06/DSA-Visual-Lab/releases/latest/download/TraceLab-Android.apk
- **Latest Release Page:** https://github.com/Radityaa06/DSA-Visual-Lab/releases/latest
- **Direct Raw Mirror (if release assets are throttled):** https://raw.githubusercontent.com/Radityaa06/DSA-Visual-Lab/main/android/release/TraceLab-Android.apk

The app checks for a newer release when it opens. Select **Open official release** to visit the GitHub release page in your browser, download the APK, and install it through Android's normal package installer. TraceLab does not request permission to install packages or silently install updates.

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

### New React/MUI Client (Migration)
```bash
# Terminal 1: API on http://127.0.0.1:4000
npm run start:backend

# Terminal 2: React client on http://127.0.0.1:5173 (proxies /api and /v1)
npm run dev:web
```

Run `npm run build:web` to typecheck and create a production build in `web/dist/`. The first migrated screen is the searchable course library and syllabus explorer, backed by `GET /api/v2/courses` and `GET /api/v2/courses/:code`. The Cloudflare Worker reads published curriculum from D1; the local Node server provides a development adapter from `backend/data/courses.json`. Existing v1 routes remain available to the legacy client during migration.

The React syllabus now supports topic checkpoints, bookmarking, and per-course completion indicators for signed-in users through the v2 learning-state API. The current published catalog contains syllabus metadata only; full lesson content is still part of the migration backlog.

The **My Learning** workspace brings saved topics, completion totals, points, streaks, and per-course progress into one dashboard. These account-backed panels require sign-in; the catalog remains browsable without an account.

The React **Exam Center** includes timed practice with server-side grading and result review, live exam dates with a built-in fallback, signed-in weak-topic revision, the opt-in leaderboard, and printable formula sheets. Questions must be published by an administrator; live settings and quiz features require `VITE_API_PROXY_TARGET` to point to a TraceLab Worker.

The **Daily Learning** workspace brings together authenticated streak check-ins, server-graded daily coding challenges, claimable gems, searchable interview questions, and a searchable prompt vault with copy actions. Public content remains browsable without signing in; points and submissions require an account and the TraceLab Worker API.

The **Compiler & AI** workspace uses the Worker’s allowlisted, size-limited, rate-limited compile proxy and configured AI assistant. Code is sent to the configured compiler or AI provider only after the learner submits a request; avoid putting credentials or private data in the editor. Sign-in and a TraceLab Worker target are required for live execution and assistance.

The **Visualizer Lab** provides bounded interactive traces for sorting, binary/linear search, stacks, and queues, with configurable playback speed presets. These are explicit teaching simulations—not arbitrary code execution—and they honor reduced-motion preferences.

Copy `web/.env.example` to `web/.env.local`. Set `VITE_API_PROXY_TARGET` to the TraceLab Worker URL (local Wrangler defaults to `http://127.0.0.1:8787`); the Node adapter on port 4000 only supports the public catalog. For the full local API, apply D1 migrations with `npx wrangler d1 migrations apply tracelab-app --local --config backend/workers/tracelab/wrangler.toml`, start the Worker with `npx wrangler dev --config backend/workers/tracelab/wrangler.toml`, then run `npm run dev:web` in another terminal. The React app uses the project's public Supabase URL and publishable key by default; `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` can override them in `web/.env.local`. Provider-backed AI/compiler calls also require their server-side Worker secrets.

For local admin passcode sign-in, copy `backend/workers/tracelab/.dev.vars.example` to `backend/workers/tracelab/.dev.vars`, replace the placeholder with your existing `ADMIN_PASSCODE`, and restart Wrangler. Local Wrangler does not automatically receive the deployed Worker secret. The real `.dev.vars` file is git-ignored; never commit or share it.

### Google and GitHub Sign-In

Enable Google and GitHub under **Supabase Dashboard → Authentication → Sign In / Providers**, and enter each provider's OAuth client ID and client secret. In the provider consoles, set the callback URL to the Supabase project's `/auth/v1/callback`. Set the Google OAuth consent-screen app name and GitHub OAuth app name to **Learning Studio**; provider-hosted consent pages are branded in those consoles, not by frontend code. Showing a TraceLab-owned domain instead of the Supabase project domain additionally requires configuring a custom Supabase Auth domain and its DNS. Add the website origins used for sign-in to Supabase's allowed redirect URLs. The Android app uses the `tracelab://auth/callback` redirect; add that exact URI to the same allowlist. OAuth client secrets belong only in the provider/Supabase dashboards, never in this repository. Android sign-in opens the provider in the browser and resumes the app through its registered deep link.

### Migration Status

The React migration currently includes the course library/syllabus, cross-course topic search, Supabase account integration, topic completion/bookmarks, the My Learning dashboard, the Exam Center, the Daily Learning hub, Compiler & AI, Visualizer Lab, and a unit-level Study Notes reader with Basic/Advanced tracks, print support, and transparent word/page estimates. Published topic-note documents can provide `studyTracks.basic` and `studyTracks.advanced`; the reader aggregates these per unit and does not substitute Basic material for missing Advanced notes. The requested note-length targets still require original authored content (Basic: 2,250–2,700 words/unit; Advanced: at least 6,750 words/unit). Feature parity is not complete: remaining work includes full lesson/video content, authoring and review of the dual-track notes, collaborative notes, admin/CMS workflows, account settings/notifications, and native Compose Android screens. The legacy website and Android app remain active until these areas and rollout compatibility are verified.

## Backend API Endpoints

- `GET /api/health` (`GET /health`) — Backend status + course/topic totals (`7` courses, `471` topics).
- `GET /api/v1/subjects` (`GET /v1/subjects`) — List all subjects.
- `GET /api/v1/subjects/:code` (`GET /v1/subjects/:code`) — Full syllabus JSON for a course.
- `GET /api/v1/search?q=...` — Cross-course topic search across all 471 topics.
- `GET|PUT /api/v1/state?clientId=...` — Sync progress, bookmarks, theme, and last studied topic.
- `POST /api/v1/compile` — Server-side Wandbox code execution proxy.
- `GET /api/v2/courses` and `GET /api/v2/courses/:code` — Versioned published course catalog and syllabus.
- `GET /api/v2/me` — Authenticated Supabase profile.
- `GET|PUT /api/v2/me/learning-state` — Authenticated progress, bookmarks, theme, and last topic; legacy `user_state` data is migrated lazily and mirrored during transition.
- `GET /v1/quizzes?subject=...` and `POST /v1/quizzes/attempt` — Published questions and authenticated server-graded practice attempts.
- `GET /v1/quizzes/revision` — Authenticated spaced-revision queue.

## Tests

```bash
npm test
```
