# Lossless course-data export

The baseline JSON was generated from the exact `index.html` source file identified by the blob SHA in the manifest. The export includes the original data declarations and the runtime-populated video maps for CSE326, INT108 and CSE101.

## Reproduce the export in the browser

1. Open the original repository page at the source version recorded in the manifest.
2. Open Developer Tools → Console after the page has fully loaded.
3. Paste and run the complete `tools/export-course-data.js` script.
4. Save the generated JSON and manifest.
5. Run `node tools/validate-course-export.mjs <baseline.json> <manifest.json>`.

The browser exporter reads top-level course data declarations after the page has initialized. It does not modify the page, localStorage, course content, visualizers or compiler.

## Current verified export

The checked-in baseline export and audit report are already generated. The manifest records the source blob SHA, byte length and SHA-256 of the JSON. Do not manually edit the export; regenerate and revalidate it if source content changes.

The inventory covers structured course datasets and populated video maps. Procedural learning/visualizer functions remain in the application source and are not part of the D1 content-document import.
