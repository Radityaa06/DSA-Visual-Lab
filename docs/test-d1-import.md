# TraceLab test D1 import

## Environment

- Cloudflare D1 database: `tracelab-course-test`
- Database ID: `d628cec1-396c-4a2a-9384-3b64f467fe49`
- Primary region: APAC
- Environment: isolated test database
- Production database: not modified
- Existing `june-garment-intelligence` database: not modified
- GitHub Pages production site: not modified

## Applied schema

Applied the schema in `migrations/0001_initial.sql` to the new test database:
- `subjects`
- `subject_content_versions`
- `admin_audit_log`

## Imported baseline

Imported one draft version for each subject from `data/baseline/tracelab-course-data-baseline.json`:
- CSE205
- CSE202
- CSE310
- CSE326
- INT108
- INT306
- CSE101

Each version stores the exact original structured declarations for that subject as JSON, the source file blob SHA, and a SHA-256 checksum of the stored JSON. No version is published; all `subjects.is_published` values remain 0.

## Read-back verification

Read the rows back from D1 and checked:
- 7 subject rows and 7 version rows exist.
- All 7 stored JSON documents exactly match the source-derived expected documents.
- All 7 JSON documents pass SQLite `json_valid()`.
- All 7 SHA-256 checksums match the exact stored JSON bytes after UTF-8 encoding.
- All versions remain version 1 with status `draft`.
- No production site, existing database, compiler, visualizer, localStorage progress or course data was changed.

## Remaining work

This is a successful data-import test, not a completed backend integration:
1. Build a read-only Worker API bound only to this test D1 database.
2. Test public read endpoints and admin write endpoints.
3. Protect admin writes with Cloudflare Access identity verification.
4. Keep student progress local until student sign-in is designed and implemented; admin-only authentication cannot identify individual students across devices.
5. Connect a staging frontend only after API and compatibility tests pass. Production cutover still requires separate approval.
