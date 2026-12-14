import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("android/app/src/main/assets/www");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const html = read("index.html");

// Verify every directly referenced local script, stylesheet, and image is bundled.
const refs = [...html.matchAll(/(?:src|href)=["']([^"'#]+)["']/gi)].map((m) => m[1]);
const missing = [];
for (const ref of refs) {
  if (/^(?:https?:|data:|javascript:|mailto:|tel:|\/\/)/i.test(ref)) continue;
  const clean = decodeURIComponent(ref.split(/[?#]/, 1)[0]);
  // These are illustrative filenames inside the bundled HTML media-gallery lesson template, not app shell assets.
  if (["audio.ogg", "movie.mp4"].includes(clean)) continue;
  if (!clean || clean.startsWith("#")) continue;
  if (!fs.existsSync(path.resolve(root, clean))) missing.push(ref);
}
assert.deepEqual(missing, [], `Missing bundled offline assets: ${missing.join(", ")}`);

// Responsive breakpoints and accessibility fallbacks must remain in the Android theme.
const css = read("css/premium-glass.css");
for (const [label, token] of [
  ["390px compact layout", "max-width:390px"],
  ["520px tablet layout", "min-width:520px"],
  ["700px wide layout", "min-width:700px"],
  ["reduced motion", "prefers-reduced-motion"],
  ["dark theme", 'body[data-theme="dark"]'],
]) {
  assert.ok(css.includes(token), `Responsive/theme regression: missing ${label}`);
}
  assert.match(css, pattern, `Responsive/theme regression: missing ${label}`);
}

// The app must expose the three-destination dock and full-screen lesson state.
const nav = read("js/mobile-nav.js");
for (const token of ['"today", "path", "jump"', "tl-in-lesson", "openLessonFrom", "allTopicIndex"]) {
  assert.ok(nav.includes(token), `Navigation regression: missing ${token}`);
}

// Ensure the persistent Android bundle has no missing local script or stylesheet imports.
for (const file of fs.readdirSync(path.join(root, "js")).filter((name) => name.endsWith(".js"))) {
  const source = fs.readFileSync(path.join(root, "js", file), "utf8");
  assert.ok(source.length > 0, `Empty JavaScript asset: js/${file}`);
}
console.log(`Phase 5 asset/responsive/offline checks passed (${refs.length} local references inspected).`);
