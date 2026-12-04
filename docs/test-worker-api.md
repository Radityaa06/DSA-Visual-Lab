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


## Cloudflare Access admin gate

Configured and read-back verified on 2026-12-04:

- Zero Trust organization: `TraceLab Admin`
- Authentication domain: `orange-term-fe90.cloudflareaccess.com`
- Identity provider: `TraceLab Admin Email OTP` (`onetimepin`)
- Access application: `TraceLab Test Admin API`
- Application ID: `8d220ba7-87b4-45d3-af4e-c98caf56535e`
- Protected path scope: `tracelab-course-api-test.jyothiradithya6675.workers.dev/admin/*`
- Reusable allow policy: `TraceLab Admin - jyothiradithya6675`
- Policy ID: `5933adf2-5667-46ab-b02a-536ed11759f6`
- Only included email: `jyothiradithya6675@gmail.com`
- Session duration: 8 hours
- The application is restricted to the configured email OTP identity provider and automatically redirects to it.

The Access application is path-scoped to `/admin/*`; the existing `/health` and `/v1/*` read-only routes are outside this path scope. No admin API route exists yet. When admin endpoints are implemented, they must be mounted only beneath `/admin/*` and the Worker must independently validate the Cloudflare Access JWT (signature, issuer, audience, expiry) and allowlist the verified identity. Do not rely solely on the Access dashboard policy or a client-supplied email/header.

The Access application, policy, and identity provider were read back successfully from the Cloudflare API. The login email flow itself has not been exercised with a delivered OTP, so a successful end-user login is not yet claimed.
