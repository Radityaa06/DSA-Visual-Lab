# Lossless course-data export

This exporter is intentionally separate from the production entry point. It reads the original top-level JavaScript constants and downloads two files:
- `tracelab-course-data-baseline.json`: all source data declarations, preserved as JSON values.
- `tracelab-course-data-manifest.json`: source commit, SHA-256, byte length, declaration list and structural counts.

## Run against the pinned baseline

1. Check out commit `ce5bc9e95f04a70cc80a4e43e8af4cf7af89ad8a` (or download its `index.html`).
2. Open the unchanged `index.html` in a modern browser.
3. After the page finishes loading, open Developer Tools → Console.
4. Paste the complete contents of `tools/export-course-data.js` into the console and run it.
5. Save both downloaded JSON files. Do not edit them.
6. Record the manifest SHA-256 and compare it after every import/read-back operation.

The script must be run in the same page realm after the original scripts have executed because the source data is held in top-level `const` declarations. It does not modify the source page, localStorage, course content, visualizers, or compiler.

## Important

The manifest's structural counts are a mechanical inventory. They do not prove that a video timestamp is syllabus-correct or that a code example compiles. Those require separate content-specific validation. Do not import until the export succeeds and the generated files have been reviewed.