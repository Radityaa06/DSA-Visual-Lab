# Test read-only Worker API

Worker name: `tracelab-course-api-test`

Test endpoint: https://tracelab-course-api-test.jyothiradithya6675.workers.dev

This API is an isolated test service bound only to the D1 database `tracelab-course-test`. It does not change the GitHub Pages frontend, production course data, compiler, visualizers, or student progress.

## Routes

- `GET /health` — confirms the D1 binding can be queried and reports the number of subject records.
- `GET /v1/subjects` — lists only subjects whose subject row is published and whose selected version has status `published`.
- `GET /v1/subjects/{subjectCode}` — returns content only when the same published-state checks pass.
- `OPTIONS` — CORS preflight for GET-only access.
- Other methods return 405; unknown paths return 404.

## Deployment and binding verification

- Uploaded as Worker `tracelab-course-api-test` on 2026-12-04.
- Deployment ID: `345c6f7030844cdf95e00704ef973fd8`.
- D1 binding `DB` points to database ID `d628cec1-396c-4a2a-9384-3b64f467fe49` (`tracelab-course-test`).
- Cloudflare's Worker settings read-back confirmed the binding and database ID.
- D1 read-back confirmed all seven subject rows remain unpublished and all seven selected versions remain drafts.
- A direct HTTP smoke test from this execution environment was blocked by its outbound-request boundary, so the deployed endpoint's response codes have not been independently observed here. The endpoint is available for manual browser/API testing.

## Safety properties

- No write routes are implemented.
- No draft preview route is implemented.
- No draft content is returned by public endpoints.
- All seven imported versions remain drafts and all subjects remain unpublished.
- Responses use `Cache-Control: no-store`.
- The API is not connected to the production frontend.
- Student progress remains local; this Worker does not read or write progress data.

## Expected behavior

Because all seven imported subject versions are drafts:
- `GET /v1/subjects` should return an empty list.
- `GET /v1/subjects/CSE205` should return 404.
- `GET /health` should report `database: connected` and `subjectRecords: 7`.

No course should be published until a separate approval.
