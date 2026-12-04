# TraceLab backend migration preparation

Status: preparation only. This branch does not change the production site.

## Guardrails

- Production remains on GitHub Pages and the current `main` branch.
- Do not edit `index.html`, subject data, video IDs/timestamps, visualizers, Learn/Visualize routing, or compiler behaviour as part of this preparation.
- The compiler remains locked.
- Keep a byte-for-byte source export and a checksum before any future import.
- Do not remove the current localStorage progress implementation until a separately approved student identity and sync design exists.
- No Cloudflare resources, DNS changes, deployment, or production cutover are performed by this branch.

## Current repository baseline

Repository: `Radityaa06/DSA-Visual-Lab`  
Baseline branch: `main`  
Baseline commit: `ce5bc9e95f04a70cc80a4e43e8af4cf7af89ad8a`  
Entry point: `index.html` (752,865 bytes; 7,368 lines at inspection)  
Architecture: static, no-build HTML application; the subject datasets and application logic are embedded in the entry point. No root Wrangler config, package manifest, or existing Cloudflare backend config was found in the inspected root.

Subjects found in the application source:
- CSE205
- CSE202
- CSE310
- CSE326
- INT108
- INT306
- CSE101

Progress is currently browser-local (localStorage), with subject-scoped keys. Theme and course-map preferences are also browser-local. The application contains external fetch usage, but no existing Cloudflare backend integration was found in the inspected source.

Important limitation: this is a structural inventory, not yet a verified per-topic/per-video/per-example record count. Exact record counts must be produced by a deterministic parser/exporter against the unchanged baseline before import.

## Target architecture

Use a Cloudflare Worker as the API and static-asset host, with D1 as the structured content store. Use Cloudflare Access to protect administrator routes. Keep GitHub Pages as the live production host until staging parity tests pass and a separate cutover is approved.

- Public read API: published course content only.
- Admin API: create/update/publish content only after validating the Cloudflare Access identity at the Worker boundary.
- D1: versioned content documents and audit events.
- R2: optional later, only if the project needs to store large media or uploads; not needed for the first content migration.
- No student progress API in phase one. Admin-only authentication cannot identify individual students, so it cannot safely synchronize personal progress across devices. Preserve localStorage progress. Add student progress tables only after a student sign-in/identity design is approved.

## Data migration strategy

The first migration should preserve the existing JavaScript data structures as canonical JSON documents, one document per subject. This avoids prematurely flattening unknown nested fields and protects exact syllabus wording, ordering, video IDs, timestamps, code, examples, and visualizer configuration.

1. Export each subject from the baseline commit without transforming its nested records.
2. Store a source manifest with subject key, source file blob SHA, byte length, record counts by detected collection, and SHA-256 checksum for each exported document.
3. Validate the exported JSON parses and that the seven expected subject keys are present.
4. Import into a non-production D1 database as draft content.
5. Read each document back from D1 and compare canonical JSON/checksums to the export.
6. Run the application against a read-only staging API behind a feature flag. Keep the original embedded data as fallback.
7. Only after parity tests pass, separately approve admin write workflows and later production cutover.

Do not rename, normalize, reorder, re-time, or “correct” content during import. Any content corrections must be a separate reviewed change.

## Initial D1 model

The accompanying `migrations/0001_initial.sql` creates:
- `subjects`: stable subject identifiers and publication state.
- `subject_content_versions`: immutable JSON snapshots, source file blob SHA and checksum.
- `admin_audit_log`: append-only record of admin mutations.

A subject's current published version is referenced by `subjects.published_version_id`. Keep historical versions for rollback and audit. The first import is draft-only; publication is a separate action.

## API contract (proposed)

Public:
- `GET /api/v1/subjects` — list published subjects.
- `GET /api/v1/subjects/:subjectCode` — fetch the current published document and version metadata.

Admin (Cloudflare Access required; enforce identity on every request):
- `GET /api/v1/admin/subjects/:subjectCode/versions`
- `POST /api/v1/admin/subjects/:subjectCode/versions` — create a new draft version; never overwrite an old snapshot.
- `POST /api/v1/admin/subjects/:subjectCode/publish` — publish a specific validated version.
- `GET /api/v1/admin/audit-log`

For admin writes, validate the Access JWT signature/audience/issuer and allowlist the admin identity server-side. Do not trust a client-supplied email, role, or header. Add CSRF/origin protections for cookie-authenticated browser flows, request size limits, schema validation, and rate limits. Keep secrets out of source control.

## Acceptance tests before any cutover

### Content parity
- All seven subject identifiers exist.
- Every unit, topic, lab, question, code example, video resource, and nested field is accounted for by the exporter.
- Video IDs, start/end timestamps, URLs, ordering, titles, and syllabus wording match the source exactly.
- JSON round-trip checksums match for each imported subject.
- Missing, duplicate, or unexpected records fail the import rather than being silently skipped.

### Behavioural regression
- Each subject opens on Learn.
- Switching subjects preserves the expected subject content and course-map behaviour.
- Topic selection, Run controls, examples, and visualizers behave identically to the baseline.
- Compiler remains hidden/locked and no compiler code path is unintentionally activated.
- Existing local progress remains readable and is not overwritten by server responses.
- Public users cannot call admin write endpoints.
- Non-allowlisted identities cannot access admin routes.
- Failed API requests fall back to the embedded baseline content during the staged rollout.

### Operational readiness
- D1 migrations are versioned and tested against a disposable database first.
- Backups/export of all imported content exist outside D1.
- Publish and rollback are tested using immutable versions.
- Logs exclude secrets and unnecessary personal data.
- Production stays on GitHub Pages until a separately approved cutover and rollback window.

## Rollback

Before cutover, rollback is simply to leave GitHub Pages unchanged and disable the staging API feature flag. After any future cutover, retain the previous static deployment and previous published content version; restore the previous route/deployment and repoint the published version if needed. Never delete historical content versions as part of rollback.

## Work deliberately not performed

- No production source changes.
- No production Cloudflare resources, production Worker, Pages deployment, DNS, or domain changes.
- One isolated test D1 database (`tracelab-course-test`) and one test-only read-only Worker (`tracelab-course-api-test`) exist; neither is connected to the production frontend.
- No content import, timestamp edits, or visualizer/compiler changes.
- No student progress sync until student identity is designed and approved.


## Execution update — test D1 import

Completed the isolated test import. Created `tracelab-course-test` in the APAC region and applied `migrations/0001_initial.sql`. Imported seven draft subject versions and verified exact JSON equality, JSON validity and SHA-256 read-back checksums for every row. No existing Cloudflare database or production website was changed. See `docs/test-d1-import.md` for the database ID and verification record.

Completed the read-only Worker API deployment against the test database. It exposes only health and published-content GET routes; it has no write routes and does not expose drafts. Worker binding and D1 draft/unpublished state were read back and verified. See `docs/test-worker-api.md`. Configured Cloudflare Access for the test Worker and deployed a read-only admin API. The Worker verifies the RS256 Access JWT signature using the team's JWKS, checks issuer, audience and time claims, and allowlists the signed admin email. Admin routes expose identity, subject metadata and version snapshots only; no write, delete or publish routes exist. The Access login/OTP flow still requires an end-user browser test. See `docs/test-worker-api.md`. Keep student progress in localStorage until student identity/authentication is introduced.
