# Test read-only Worker API

Worker name: `tracelab-course-api-test`

This API is an isolated test service bound only to the D1 database `tracelab-course-test`. It does not change the GitHub Pages frontend, production course data, compiler, visualizers, or student progress.

## Routes

- `GET /health` — confirms the D1 binding can be queried and reports the number of subject records.
- `GET /v1/subjects` — lists only subjects whose subject row is published and whose selected version has status `published`.
- `GET /v1/subjects/{subjectCode}` — returns content only when the same published-state checks pass.
- `OPTIONS` — CORS preflight for GET-only access.
- Other methods return 405; unknown paths return 404.

## Safety properties

- No write routes are implemented.
- No draft preview route is implemented.
- No draft content is returned by public endpoints.
- All seven imported versions remain drafts and all subjects remain unpublished.
- Responses use `Cache-Control: no-store`.
- The API is not connected to the production frontend.

## Validation expectation

Because all seven imported subject versions are drafts, `GET /v1/subjects` must return an empty list until a deliberate publication action is separately approved. `GET /v1/subjects/CSE205` must return 404 under the same condition.
