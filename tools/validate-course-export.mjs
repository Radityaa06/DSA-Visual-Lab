#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const [dataPath, manifestPath] = process.argv.slice(2);
if (!dataPath || !manifestPath) {
  console.error("Usage: node tools/validate-course-export.mjs <baseline.json> <manifest.json>");
  process.exit(2);
}
const [raw, manifestRaw] = await Promise.all([readFile(dataPath), readFile(manifestPath, "utf8")]);
const manifest = JSON.parse(manifestRaw);
const data = JSON.parse(raw.toString("utf8"));
const sha256 = createHash("sha256").update(raw).digest("hex");
const requiredSubjects = ["CSE205", "CSE202", "CSE310", "CSE326", "INT108", "INT306", "CSE101"];
const requiredDeclarations = [
  "CSE205_DATA","CSE202_UNITS","CSE202_CODES","CSE202_VIDEOS","CSE202_LABS",
  "CSE310_UNITS","CSE310_CODES","CSE310_LABS","CSE310_VIDEOS","CSE310_DATA",
  "CSE326_UNITS","CSE326_LABS","CSE326_CODE","CSE326_PRACTICAL_CODES",
  "CSE326_HTML_VIDEO","CSE326_CSS_VIDEO","CSE326_JS_VIDEO","CSE326_DOM_VIDEO","CSE326_VIDEOS","CSE326_DATA",
  "INT108_UNITS","INT108_LABS","INT108_CODE","INT108_VIDEOS","INT108_DATA",
  "INT306_UNITS","INT306_VIDEOS","INT306_DATA","CSE101_UNITS","CSE101_VIDEOS","CSE101_DATA"
];
const declarations = data?.declarations ?? {};
const missingSubjects = requiredSubjects.filter(code => !manifest.subjects?.includes(code));
const missingDeclarations = requiredDeclarations.filter(name => !(name in declarations));
const errors = [];
if (manifest.commit !== "ce5bc9e95f04a70cc80a4e43e8af4cf7af89ad8a") errors.push("Unexpected source commit in manifest.");
if (manifest.sha256 !== sha256) errors.push("SHA-256 mismatch: exported JSON does not match manifest.");
if (missingSubjects.length) errors.push("Missing subjects in manifest: " + missingSubjects.join(", "));
if (missingDeclarations.length) errors.push("Missing data declarations: " + missingDeclarations.join(", "));
if (manifest.subjectCount !== 7) errors.push("Manifest subjectCount must be 7.");
for (const [name, value] of Object.entries(declarations)) {
  if (value === undefined) errors.push("Undefined declaration: " + name);
}
const counts = Object.fromEntries(Object.entries(declarations).map(([name, value]) => [
  name,
  { type: Array.isArray(value) ? "array" : value === null ? "null" : typeof value,
    topLevelItems: Array.isArray(value) ? value.length : value && typeof value === "object" ? Object.keys(value).length : null }
]));
console.log(JSON.stringify({ ok: errors.length === 0, sha256, byteLength: raw.length, declarationCount: Object.keys(declarations).length, counts, errors }, null, 2));
if (errors.length) process.exit(1);
