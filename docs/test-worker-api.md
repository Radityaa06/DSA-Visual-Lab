# Test read-only Worker API

Worker name: `tracelab-course-api-test`

Test endpoint: https://tracelab-course-api-test.jyothiradithya6675.workers.dev

This API is an isolated test service bound only to the D1 database `tracelab-course-test`. It does not change the GitHub Pages frontend, production course data, compiler, visualizers, or student progress.

## Routes

Public routes (no admin identity required):
- `GET /health` — confirms the D1 binding can be queried and reports the number of subject records.
- `GET /v1/subjects` — lists only subjects whose subject row is published and whose selected version has status `published`.
- `GET /v1/subjects/{subjectCode}` — returns content only when the same published-state checks pass.
- `OPTIONS` — CORS preflight for public GET-only access.
- Other public methods return 405; unknown paths return 404.

Admin routes (Cloudflare Access path protection plus independent Worker JWT verification):
- `GET /admin/whoami` — returns the verified allowlisted admin identity and token expiry.
- `GET /admin/subjects` — lists all subject publication states and version counts.
- `GET /admin/subjects/{subjectCode}` — returns version metadata and stored JSON for that subject, including drafts.
- Admin routes accept GET only. Other methods return 405 after authentication; unknown admin paths return 404.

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

The Access application is path-scoped to `/admin/*`; the existing `/health` and `/v1/*` read-only routes are outside this path scope. Admin routes are mounted beneath `/admin/*`. The Worker independently validates the `Cf-Access-Jwt-Assertion` RS256 signature against the team's live JWKS endpoint, checks issuer, application audience, expiry and time claims, and then allowlists the signed JWT email. A client-supplied email or identity header is never trusted. JWKS is fetched from the fixed team URL (not a token-provided URL), allowing signing-key rotation.

The initial admin API is deliberately read-only. It exposes identity, subject metadata, and version snapshots to the allowlisted admin, but has no draft-write, delete, or publish endpoint. All imported versions remain drafts and all subjects remain unpublished. Admin write workflows require a separate review and approval.

The Access application, policy, and identity provider were read back successfully from the Cloudflare API. The application AUD is `7ece9615c2c766e47b73d5559ef411b036b8e296ae4c1419b7f7b774fc245cf0`. The deployed Worker settings were read back and confirm the D1 `DB` binding still points to `tracelab-course-test`. The login email flow itself has not been exercised with a delivered OTP, so a successful end-user login is not yet claimed.


## Admin API deployment and verification — 2026-12-04

- Deployed Access-verified admin GET routes to the test Worker only.
- JWT verification uses the fixed team issuer and JWKS URL, requires RS256, matches the signing key by `kid`, verifies the signature with Web Crypto, validates issuer, application AUD, expiry and applicable time claims, then checks the signed JWT email against the single admin allowlist.
- The Worker does not trust a user-supplied email header, query parameter, or request body for identity.
- Public routes remain unchanged and read-only.
- Admin routes are also read-only. There are no draft create/update, delete, publish, or audit mutation endpoints.
- Cloudflare deployment succeeded and the Worker settings read-back confirms the D1 binding. D1 read-back confirms all seven subjects still have exactly one draft version, zero published versions, and `is_published=0`.
- An external HTTP smoke test could not be performed from the tool environment because outbound requests to the Worker hostname are blocked. Therefore the OTP redirect, email delivery, signed-token validation at runtime, and browser route responses still require an end-user test.
- Manual test URL: `https://tracelab-course-api-test.jyothiradithya6675.workers.dev/admin/whoami`. Open it in a browser, complete the email OTP flow for the allowlisted account, and confirm the JSON response reports `authenticated: true`. Then test `/admin/subjects`.
- Expected unauthenticated behavior is Cloudflare Access challenge/redirect; after successful authentication, `/admin/whoami` returns the verified email and token expiry.


## Graphical admin dashboard — 2026-12-04

- Added a browser-based, responsive read-only dashboard at `/admin/` on the isolated test Worker.
- Dashboard authenticates by calling the existing Access-protected `/admin/whoami` endpoint, then loads the existing `/admin/subjects` and `/admin/subjects/{subjectCode}` read-only APIs.
- Includes subject summary counts, search, per-subject version history, and a JSON snapshot viewer.
- No create, edit, delete, or publish controls or API routes were added.
- Deployment ID: `c928ff3eb5704aaabb06b59aeb31a14d`.
- Worker settings read-back confirms the D1 binding remains `tracelab-course-test` and the workers.dev subdomain remains enabled.
- D1 read-back after deployment confirms all seven subjects still have one version each, every subject remains unpublished, and there are zero published versions.
- The dashboard URL is `https://tracelab-course-api-test.jyothiradithya6675.workers.dev/admin/`.
- The deployment and D1 configuration are verified through Cloudflare API read-back. A browser render of the new dashboard still requires the administrator to open the URL and confirm the page loads.


## Draft editing and immutable version creation — 2026-12-04

- Added a browser-based JSON draft editor to the `/admin/` dashboard.
- Saving creates a **new** `subject_content_versions` row with status `draft`; existing baseline and prior versions are not overwritten.
- The write endpoint is `POST /admin/subjects/{subjectCode}/versions`. It requires a valid Access JWT for the allowlisted admin, same-origin browser request checks, `application/json`, a JSON object whose `content.subjectCode` matches the path, and a maximum 1 MiB payload.
- The client submits `expectedLatestVersion`; the Worker rejects stale writes with HTTP 409. The unique subject/version constraint protects against concurrent version-number collisions.
- Each successful save batches the version insert and an `admin_audit_log` insert, recording actor identity, action, subject, version, content SHA-256, byte count, and previous version ID.
- `GET /admin/audit` and `GET /admin/audit?subjectCode={subjectCode}` return up to 100 recent audit events for the admin.
- There is no endpoint to mutate or delete an existing version. Editing a snapshot creates a new version. No publish endpoint or publish UI exists.
- Test Worker deployment ID: `ff427f19759f49768a41e530b5366130`.
- Worker settings read-back confirms binding `DB` still points to isolated D1 database `tracelab-course-test` (`d628cec1-396c-4a2a-9384-3b64f467fe49`).
- Immediately after deployment and before any administrator save, D1 read-back showed 7 subjects, 7 versions, 0 published versions, 0 published subjects, and 0 audit events. No data rows were written during deployment.
- Browser execution of the save workflow still requires the admin to test the editor and save a draft; no draft version has been created by this deployment.


## Admin Studio UI refresh — 2026-12-04

- Replaced the basic dashboard layout with a responsive admin workspace featuring sidebar navigation for Overview, Subjects, and Audit Log.
- Added dashboard refresh, subject search, draft/published status filtering, summary metrics, version selection, and per-version JSON export.
- Added JSON editor controls: edit selected snapshot, format JSON, validate JSON, cancel, and save as a new immutable draft. Format/validate controls are only visible while the editor is open.
- Added an Audit Log view with subject filtering, showing actor, action, subject, version, timestamp, and event details using the admin-only audit API.
- Preserved the Access identity verification, same-origin draft write protections, version conflict check, audit insert, and D1 binding.
- Deployment ID: `bc537e87b38c4963845f5f6e5e773120`.
- Post-deployment Cloudflare settings read-back confirms `DB` remains bound to isolated database `tracelab-course-test`.
- Post-deployment D1 read-back: 7 subjects, 7 versions, 0 published versions, 0 audit events; no rows were written by this UI deployment.
- Browser-level visual and interaction testing of the refreshed interface remains pending user confirmation. Production frontend and production data remain untouched.


## JSON file import — 2026-12-04

- Added an `Import JSON file` control to the subject draft editor. It accepts `.json` files through the browser file picker.
- Imports either a raw course content object or the dashboard's exported wrapper format containing a nested `content` object.
- The imported `subjectCode` must exactly match the currently open subject; malformed JSON, non-object JSON, mismatched subjects, and files larger than 1 MiB are rejected before any save request.
- Import only populates the editor. It does not write to D1 until the administrator explicitly selects `Save as new draft`; existing versions remain immutable.
- Deployment ID: `ba7198c83a6f4e7ebc37b22259fea8b7`.
- Post-deployment read-back confirms the D1 binding still points to `tracelab-course-test`; database counts remain 7 subjects, 7 versions, and 0 audit events. No course rows were written by deployment.
- Browser file-picker interaction and a real upload/save have not yet been exercised by the administrator.


## Test-only publishing control — 2026-12-04

- Added an explicit `Publish selected draft to test API` control to the subject snapshot view. It appears only when the selected version is a draft and requires a browser confirmation.
- `POST /admin/subjects/{subjectCode}/publish` requires the authenticated Access identity, same-origin request, JSON payload, `confirmPublish: true`, and a version ID belonging to that subject. Only draft versions can be published.
- Publishing atomically archives any previously published version for that subject, marks the selected draft published, updates the subject pointer, and writes an audit event. The public `GET /v1/subjects` and `GET /v1/subjects/{code}` endpoints then expose only the published version.
- This publishing control affects **only the isolated test D1 and test API**. It does not deploy content to GitHub Pages or change the production student website.
- Deployment ID: `11c7eeaaec4f4f5d86f4bbe3e11e00f8`.
- Post-deployment settings read-back confirms `DB` is still bound to the isolated test database. D1 remains at 7 subjects, 7 versions, 0 published versions, 0 published subjects, and 0 audit events. No course content was published or modified during deployment.
- End-to-end browser publishing and student-site integration have not yet been tested. The production frontend remains unchanged.


## Super Admin controls — 2026-12-04

- Expanded the test-only admin UI with Overview, Subjects, Audit log, Website controls, and Student management sections.
- Course subject lifecycle: create a subject with a starter draft and archive an active subject without deleting its immutable versions. Archiving removes it from the active subject list. Detailed course structure remains edited through the JSON editor, preserving the nested original declarations for units/topics, labs, video mappings/timestamps, code examples, and visualizer configuration.
- Version control: existing draft creation and test publishing remain available; restore an older snapshot creates a new draft copy rather than overwriting prior versions.
- Full backup: downloads a JSON snapshot of subjects, all versions, settings, announcements, and audit records from the isolated test database.
- Website controls: persist test-only site title, banner text, and maintenance-mode settings; create and activate/deactivate announcements by audience. These settings are not yet consumed by the production GitHub Pages frontend.
- Student management is deliberately marked pending because only admin identity is configured. No student accounts or progress are created, and local student progress remains in the existing website.
- Additional D1 tables: `site_settings`, `announcements`; `subjects.is_active` supports archival. These schema changes were applied only to `tracelab-course-test`.
- Latest deployment ID: `59d044372a2d4a4ba85ee434be5f00b0`.
- Post-deployment read-back: DB binding still points to test D1; 7 subjects, 7 versions, 0 published, 0 settings, 0 announcements, 0 audit events. No course data was altered during deployment.
- The new browser workflows and their POST/PATCH routes still need real browser interaction tests. The production site is not connected to this API.

- Final deployment includes the protected `PUT /admin/settings` and `PATCH /admin/announcements/{id}` methods; handler method allowlist was updated accordingly.


## Guided course content editor — 2026-12-04

- Added guided editor tabs for Units & Topics, Video Lectures, Practical Labs, and Code Examples.
- Video editor exposes video ID, title, channel, start/end timestamp, focus and basis fields; timestamp validation requires MM:SS or HH:MM:SS and end > start.
- Practical lab editor exposes tuple fields with labels for title, task/objective, instructions/concept, starter code/identifier and expected output/notes.
- Code example editor supports renaming and editing entries in the detected code-example map.
- Existing advanced JSON editor and import/export remain available for structures not yet represented in guided forms.
- Guided editor changes are merged into a copy of the selected content before creating a new immutable draft version.
- Latest deployment ID: `d80aeb67528148f19c88c6a3b01c275c`.
- No student website or production database was changed. Browser-level end-to-end editing and save validation still require manual testing.
