(() => {
 "use strict";

 const STARTER = {
  cpp: {
   compiler: "gcc-head",
   label: "C++ 20",
   code: `#include <iostream>\n#include <vector>\nusing namespace std;\n\nint binarySearch(const vector<int>& a, int target) {\n    int l = 0, r = (int)a.size() - 1;\n    while (l <= r) {\n        int mid = l + (r - l) / 2;\n        if (a[mid] == target) return mid;\n        if (a[mid] < target) l = mid + 1;\n        else r = mid - 1;\n    }\n    return -1;\n}\n\nint main() {\n    vector<int> arr = {2, 5, 8, 12, 16, 23, 38};\n    cout << "Index of 16: " << binarySearch(arr, 16) << "\\n";\n    return 0;\n}`
  },
  c: {
   compiler: "gcc-head-c",
   label: "C (GCC)",
   code: `#include <stdio.h>\n\nint main(void) {\n    int arr[] = {10, 20, 30, 40};\n    int *p = arr;\n    printf("p[0]=%d, *(p+2)=%d\\n", p[0], *(p + 2));\n    return 0;\n}`
  },
  python: {
   compiler: "cpython-3.12.7",
   label: "Python 3.12",
   code: `def two_sum(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if target - x in seen:\n            return [seen[target - x], i]\n        seen[x] = i\n    return []\n\nprint("Result:", two_sum([2, 7, 11, 15], 9))`
  },
  java: {
   compiler: "openjdk-head",
   label: "Java",
   code: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        int[] arr = {4, 1, 7, 3};\n        Arrays.sort(arr);\n        System.out.println(Arrays.toString(arr));\n    }\n}`
  },
  javascript: {
   compiler: "nodejs-20.17.0",
   label: "JavaScript",
   code: `function quickSort(arr) {\n  if (arr.length <= 1) return arr;\n  const pivot = arr[arr.length - 1];\n  const left = arr.filter((x, i) => i < arr.length - 1 && x <= pivot);\n  const right = arr.filter((x, i) => i < arr.length - 1 && x > pivot);\n  return [...quickSort(left), pivot, ...quickSort(right)];\n}\n\nconsole.log("Sorted:", quickSort([9, 3, 7, 1, 5]));`
  },
 };

 function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
 }

 function renderSafeMarkdown(text) {
  const escaped = esc(text);
  return escaped
   .replace(/^### (.+)$/gm, "<h4>$1</h4>")
   .replace(/^## (.+)$/gm, "<h3>$1</h3>")
   .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
   .replace(/`([^`]+)`/g, "<code>$1</code>")
   .replace(/\n/g, "<br>");
 }

 let state = {
  lang: "cpp",
  code: STARTER.cpp.code,
  stdin: "",
  output: "Ready. Click ▶ Run Code to execute or ask TraceLab AI Bot for help.",
  stderr: "",
  running: false,
  messages: [
   { role: "bot", text: "Hi! I am **TraceLab AI Bot**. Paste code, click ▶ Run, or pick a quick action below to explain, debug, or compute complexity." },
  ],
 };

 function openCompiler(prefillCode, prefillLang) {
  if (prefillCode) state.code = prefillCode;
  if (prefillLang && STARTER[prefillLang]) state.lang = prefillLang;
  if (typeof window.__tracelabEnterStudioMode === "function") {
   window.__tracelabEnterStudioMode(
    "compiler",
    "COMPILER · AI BOT STUDIO",
    "Interactive Compiler & AI Bot",
    "Write, compile, run code in C, C++, Python, Java & JavaScript, and debug live with TraceLab AI."
   );
  }
  renderCompiler();
 }

 function runLocalJS(code) {
  const logs = [];
  const fakeConsole = {
   log: (...a) => logs.push(a.map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join(" ")),
   error: (...a) => logs.push("[err] " + a.join(" ")),
  };
  try {
   const fn = new Function("console", code);
   fn(fakeConsole);
   return { stdout: logs.join("\n") || "(executed with no console output)", stderr: "" };
  } catch (e) {
   return { stdout: logs.join("\n"), stderr: String(e?.stack || e?.message || e) };
  }
 }

 async function executeCode() {
  if (state.running) return;
  const codeEl = document.getElementById("tlCompCode");
  const stdinEl = document.getElementById("tlCompStdin");
  if (cmEditor) state.code = cmEditor.state.doc.toString();
  else if (codeEl) state.code = codeEl.value;
  if (stdinEl) state.stdin = stdinEl.value;

  state.running = true;
  state.output = "Compiling & running…";
  state.stderr = "";
  renderCompiler();

  try {
   if (state.lang === "javascript") {
    const res = runLocalJS(state.code);
    state.output = res.stdout;
    state.stderr = res.stderr;
   } else {
    const cfg = STARTER[state.lang] || STARTER.cpp;
    const res = await window.TraceLabAPI.request("/api/v1/compile", {
     method: "POST",
     headers: { "content-type": "application/json" },
     body: JSON.stringify({ compiler: cfg.compiler, code: state.code, stdin: state.stdin }),
    });
    const out = [res.program_output, res.compiler_output].filter(Boolean).join("\n");
    const err = [res.compiler_error, res.program_error].filter(Boolean).join("\n");
    state.output = out || (err ? "Compilation/Runtime Error" : "(Program exited with status " + (res.status ?? 0) + ")");
    state.stderr = err;
   }
  } catch (e) {
   state.output = "Compiler request failed.";
   state.stderr = e?.message || "network_error";
  } finally {
   state.running = false;
   renderCompiler();
  }
 }

 async function askBot(promptText) {
  const codeEl = document.getElementById("tlCompCode");
  if (cmEditor) state.code = cmEditor.state.doc.toString();
  else if (codeEl) state.code = codeEl.value;
  const q = String(promptText || "").trim();
  if (!q) return;

  state.messages.push({ role: "user", text: q });
  state.messages.push({ role: "bot", text: "Analyzing your code…", pending: true });
  renderCompiler();

  const geminiOverride = (document.getElementById("tlBotApiKey")?.value || "").trim();
  try {
   const headers = { "content-type": "application/json" };
   if (geminiOverride) headers["x-gemini-key"] = geminiOverride;
   const res = await window.TraceLabAPI.request("/api/v1/ai/assist", {
    method: "POST",
    headers,
    body: JSON.stringify({
     language: state.lang,
     code: state.code,
     stderr: state.stderr,
     prompt: q,
    }),
   });
   state.messages = state.messages.filter((m) => !m.pending);
   state.messages.push({ role: "bot", text: res.reply || "No response received.", provider: res.provider });
  } catch (e) {
   state.messages = state.messages.filter((m) => !m.pending);
   state.messages.push({ role: "bot", text: "AI Bot unavailable: " + (e?.message || "error") });
  }
  renderCompiler();
 }

 function renderCompiler() {
  const host = document.getElementById("content");
  if (!host) return;

  const langOpts = Object.entries(STARTER)
   .map(([k, v]) => `<option value="${k}" ${state.lang === k ? "selected" : ""}>${esc(v.label)}</option>`)
   .join("");

  const msgsHtml = state.messages
   .map(
    (m) =>
     `<div class="tl-collab-note" style="background:${m.role === "user" ? "var(--accent-soft)" : "var(--glass-subtle)"};border-color:${m.role === "user" ? "var(--accent)" : "var(--line)"}">` +
     `<div class="tl-collab-meta"><b>${m.role === "user" ? "You" : "🤖 TraceLab AI Bot"}</b>${m.provider ? `<small>${esc(m.provider)}</small>` : ""}</div>` +
      `<div style="font-size:12.5px;line-height:1.55">${m.role === "bot" ? renderSafeMarkdown(m.text) : esc(m.text)}</div>` +
     `</div>`
   )
   .join("");

  host.innerHTML =
   `<section class="tl-studio-shell">` +
   `<div class="tl-studio-hero">` +
   `<div><span class="tl-section-kicker">MULTI-LANGUAGE COMPILER + AI TUTOR</span><h1>Compiler &amp; AI Assistant</h1><p class="muted" style="margin:0">Compile &amp; execute online or analyze algorithms &amp; compiler errors with TraceLab AI.</p></div>` +
   `<div class="row"><button type="button" id="tlCompHomeBtn">⌂ Overview</button></div>` +
   `</div>` +
   `<div class="grid" style="align-items:start">` +
   `<div class="card">` +
   `<div class="row" style="justify-content:space-between;margin-bottom:10px">` +
   `<select id="tlCompLang" aria-label="Programming language">${langOpts}</select>` +
   `<div class="row">` +
   `<button type="button" id="tlCompTemplateBtn">Reset Starter</button>` +
   `<button type="button" id="tlCompRunBtn" class="primary" ${state.running ? "disabled" : ""}>${state.running ? "Running…" : "▶ Run Code"}</button>` +
   `</div></div>` +
   `<div id="tlCompEditor" style="height:360px;border:1px solid var(--line);border-radius:14px;overflow:hidden"></div>` +
   `<textarea id="tlCompCode" hidden rows="15" spellcheck="false">${esc(state.code)}</textarea>` +
   `<label style="display:grid;gap:4px;margin-top:10px;font-size:11.5px;font-weight:700;color:var(--muted)">Standard Input (stdin)<input id="tlCompStdin" value="${esc(state.stdin)}" placeholder="Optional input lines passed to your program"></label>` +
   `<div style="margin-top:12px"><span class="tl-section-kicker">OUTPUT CONSOLE</span>` +
   `<pre style="margin-top:6px;min-height:90px;max-height:220px">${esc(state.output)}${state.stderr ? "\n\n--- STDERR ---\n" + esc(state.stderr) : ""}</pre>` +
   `</div></div>` +
   `<div class="card">` +
   `<div class="row" style="justify-content:space-between"><h3 style="margin:0">🤖 TraceLab AI Bot</h3><span class="pill">LIVE HELPER</span></div>` +
   `<div class="row" style="margin-top:10px">` +
   `<button type="button" data-ai-quick="Explain step by step what this code does">Explain</button>` +
   `<button type="button" data-ai-quick="Find any syntax or logical bugs and show the fix">Fix Bugs</button>` +
   `<button type="button" data-ai-quick="Analyze Time and Space Complexity in Big-O notation">Big-O</button>` +
   `<button type="button" data-ai-quick="Give edge-case test inputs for this code">Edge Cases</button>` +
   `</div>` +
   `<div id="tlBotFeed" class="tl-collab-list" style="max-height:330px;overflow-y:auto;margin-top:12px">${msgsHtml}</div>` +
   `<form id="tlBotForm" class="row" style="margin-top:12px">` +
   `<input id="tlBotInput" placeholder="Ask AI Bot about your code, errors, or optimizations…" style="flex:1">` +
   `<button type="submit" class="primary">Ask AI →</button>` +
   `</form>` +
   `<details style="margin-top:10px"><summary class="muted" style="font-size:11.5px;cursor:pointer">Optional: Custom Gemini API Key (session only)</summary><input id="tlBotApiKey" type="password" placeholder="AIza... (uses built-in server AI/analyzer if empty)" style="width:100%;margin-top:6px"></details>` +
   `</div></div></section>`;

  document.getElementById("tlCompHomeBtn")?.addEventListener("click", () => window.__tracelabGoHome?.());
  document.getElementById("tlCompLang")?.addEventListener("change", (e) => {
   state.lang = e.target.value;
   state.code = STARTER[state.lang]?.code || "";
   renderCompiler();
  });
  document.getElementById("tlCompTemplateBtn")?.addEventListener("click", () => {
   state.code = STARTER[state.lang]?.code || "";
   renderCompiler();
  });
  document.getElementById("tlCompCode")?.addEventListener("keydown", (e) => {
   if (e.key === "Tab") {
    e.preventDefault();
    const ta = e.target;
    const s = ta.selectionStart, end = ta.selectionEnd;
    ta.value = ta.value.slice(0, s) + "    " + ta.value.slice(end);
    ta.selectionStart = ta.selectionEnd = s + 4;
   }
  });
  document.getElementById("tlCompRunBtn")?.addEventListener("click", executeCode);
  document.querySelectorAll("[data-ai-quick]").forEach((b) => b.addEventListener("click", () => askBot(b.dataset.aiQuick)));
  document.getElementById("tlBotForm")?.addEventListener("submit", (e) => {
   e.preventDefault();
   const inp = document.getElementById("tlBotInput");
   if (inp?.value.trim()) askBot(inp.value);
  });
  const feed = document.getElementById("tlBotFeed");
  if (feed) feed.scrollTop = feed.scrollHeight;
   initCodeMirrorEditor();
 }

  let cmEditor = null;
  async function initCodeMirrorEditor() {
   const host = document.getElementById("tlCompEditor");
   if (!host) return;
   if (cmEditor) {
    cmEditor.destroy();
    cmEditor = null;
   }
   try {
    const [{ basicSetup, EditorView }, { EditorState }, languageModules] = await Promise.all([
     import("https://esm.sh/codemirror@6.0.1"),
     import("https://esm.sh/@codemirror/state@6.5.2"),
     Promise.all([
      import("https://esm.sh/@codemirror/lang-cpp@6.0.2"),
      import("https://esm.sh/@codemirror/lang-python@6.1.6"),
      import("https://esm.sh/@codemirror/lang-java@6.1.3"),
      import("https://esm.sh/@codemirror/lang-javascript@6.2.2"),
     ]),
    ]);
    const [cpp, python, java, javascript] = languageModules;
    const language = state.lang === "python" ? python.python()
     : state.lang === "java" ? java.java()
     : state.lang === "javascript" ? javascript.javascript()
     : state.lang === "c" ? cpp.cpp()
     : cpp.cpp();
    cmEditor = new EditorView({
     state: EditorState.create({
      doc: state.code,
     extensions: [
      basicSetup,
      language,
      EditorView.updateListener.of((update) => {
       if (update.docChanged) state.code = update.state.doc.toString();
      }),
      EditorView.theme({
       "&": { height: "360px", backgroundColor: "var(--code-bg)", color: "var(--code-ink)", fontSize: "12.5px" },
       ".cm-scroller": { fontFamily: "JetBrains Mono, monospace", overflow: "auto" },
       ".cm-gutters": { backgroundColor: "var(--glass-subtle)", color: "var(--muted)", border: "none" },
      }),
     ],
     }),
     parent: host,
    });
    const hiddenCode = document.getElementById("tlCompCode");
    if (hiddenCode) hiddenCode.value = state.code;
   } catch (_e) {
    const textarea = document.getElementById("tlCompCode");
    if (textarea) {
     textarea.hidden = false;
     textarea.style.cssText = "width:100%;font-family:var(--font-mono);font-size:12.5px;background:var(--code-bg);color:var(--code-ink);border-radius:14px;padding:13px";
     textarea.value = state.code;
     textarea.addEventListener("input", () => { state.code = textarea.value; });
    }
   }
  }

 window.TraceLabCompilerAI = { open: openCompiler };
})();
