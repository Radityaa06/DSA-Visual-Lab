(() => {
  "use strict";
  const CANONICAL_HOST = "tracelab.jyothiradithya6675.workers.dev";
  const aliases = new Set(["tracelab-app.pages.dev", "tracelab-seven.vercel.app"]);
  if (!aliases.has(String(location.hostname || "").toLowerCase())) return;
  const target = new URL(location.href);
  target.protocol = "https:";
  target.host = CANONICAL_HOST;
  location.replace(target.toString());
})();
