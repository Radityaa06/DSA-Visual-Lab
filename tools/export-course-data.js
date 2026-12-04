/* TraceLab lossless course-data exporter.
 * Run this as a classic script AFTER all original index.html scripts have loaded.
 * It reads the existing top-level lexical constants without modifying them.
 */
(async function exportTraceLabCourseData() {
  "use strict";
  const bundle = {
    source: {
      repository: "Radityaa06/DSA-Visual-Lab",
      branch: "main",
      sourceBlobSha: "9adab2a8faafcd02975ffe4beb6da527022bc58b",
      entry: "index.html"
    },
    declarations: {
      CSE205_DATA,
      CSE202_UNITS, CSE202_CODES, CSE202_VIDEOS, CSE202_LABS,
      CSE310_UNITS, CSE310_CODES, CSE310_LABS, CSE310_VIDEOS, CSE310_DATA,
      CSE326_UNITS, CSE326_LABS, CSE326_CODE, CSE326_PRACTICAL_CODES,
      CSE326_HTML_VIDEO, CSE326_CSS_VIDEO, CSE326_JS_VIDEO, CSE326_DOM_VIDEO,
      CSE326_VIDEOS, CSE326_DATA,
      INT108_UNITS, INT108_LABS, INT108_CODE, INT108_VIDEOS, INT108_DATA,
      INT306_UNITS, INT306_VIDEOS, INT306_DATA,
      CSE101_UNITS, CSE101_VIDEOS, CSE101_DATA
    }
  };

  const stats = { arrays: 0, objects: 0, strings: 0, numbers: 0, booleans: 0, nulls: 0, videoRecords: 0, timestampFields: 0, codeLikeStrings: 0 };
  const seen = new WeakSet();
  function walk(value) {
    if (value === null) { stats.nulls++; return; }
    if (typeof value === "string") {
      stats.strings++;
      if (/(#include\\s*<|\\bint\\s+main\\s*\\(|\\bdef\\s+\\w+\\s*\\(|<html[\\s>])/i.test(value)) stats.codeLikeStrings++;
      return;
    }
    if (typeof value === "number") { stats.numbers++; return; }
    if (typeof value === "boolean") { stats.booleans++; return; }
    if (typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) stats.arrays++; else stats.objects++;
    if (!Array.isArray(value)) {
      if (typeof value.id === "string" && (typeof value.start === "string" || typeof value.end === "string")) stats.videoRecords++;
      for (const key of ["start", "end", "startTime", "endTime"]) if (typeof value[key] === "string") stats.timestampFields++;
    }
    for (const child of Object.values(value)) walk(child);
  }
  walk(bundle.declarations);
  const json = JSON.stringify(bundle, null, 2);
  const bytes = new TextEncoder().encode(json);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const sha256 = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
  const manifest = {
    ...bundle.source,
    exportedAt: new Date().toISOString(),
    sha256,
    byteLength: bytes.length,
    declarationNames: Object.keys(bundle.declarations),
    structuralCounts: stats,
    subjectCount: 7,
    subjects: ["CSE205", "CSE202", "CSE310", "CSE326", "INT108", "INT306", "CSE101"],
    note: "Counts are structural inventory counts, not claims that every course item has been semantically validated."
  };
  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  download("tracelab-course-data-baseline.json", json, "application/json");
  download("tracelab-course-data-manifest.json", JSON.stringify(manifest, null, 2), "application/json");
  console.table(manifest);
  console.info("TraceLab export complete. Source declarations were read without mutation.");
})();