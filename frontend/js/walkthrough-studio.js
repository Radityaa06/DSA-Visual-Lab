(function () {
 "use strict";
 let playTimer = null;
 let soundEnabled = true;
 try {
  if (typeof localStorage !== "undefined" && localStorage.getItem("tracelab-flow-sound") === "off") {
   soundEnabled = false;
  }
 } catch (_e) {}

 let audioCtx = null;
 function getAudioCtx() {
  if (!soundEnabled || typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") {
   try { audioCtx.resume(); } catch (_e) {}
  }
  return audioCtx;
 }

 function playTone(ctx, freqStart, freqEnd, startOffset, duration, type, peakGain) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd && freqEnd !== freqStart) {
   osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain || 0.055, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.015);
 }

 function playSfx(kind) {
  if (!soundEnabled) return;
  try {
   const ctx = getAudioCtx();
   if (!ctx) return;
   if (kind === "step") {
    playTone(ctx, 523.25, 659.25, 0, 0.09, "sine", 0.055);
    playTone(ctx, 1046.5, 1318.5, 0, 0.06, "triangle", 0.018);
   } else if (kind === "back") {
    playTone(ctx, 493.88, 392.0, 0, 0.085, "sine", 0.048);
   } else if (kind === "play") {
    playTone(ctx, 523.25, 523.25, 0, 0.08, "sine", 0.05);
    playTone(ctx, 659.25, 783.99, 0.065, 0.14, "sine", 0.06);
   } else if (kind === "complete") {
    playTone(ctx, 523.25, 523.25, 0, 0.11, "sine", 0.055);
    playTone(ctx, 659.25, 659.25, 0.08, 0.12, "sine", 0.055);
    playTone(ctx, 783.99, 1046.5, 0.16, 0.22, "triangle", 0.05);
   } else if (kind === "select") {
    playTone(ctx, 440, 587.33, 0, 0.075, "sine", 0.045);
   } else if (kind === "reset") {
    playTone(ctx, 440, 329.63, 0, 0.1, "triangle", 0.04);
   } else if (kind === "launch") {
    playTone(ctx, 440, 659.25, 0, 0.1, "sine", 0.05);
    playTone(ctx, 659.25, 880, 0.07, 0.14, "sine", 0.055);
   } else if (kind === "open") {
    playTone(ctx, 392, 523.25, 0, 0.09, "sine", 0.04);
    playTone(ctx, 587.33, 783.99, 0.06, 0.13, "sine", 0.045);
   }
  } catch (_e) {}
 }

 function esc(v) {
  return String(v).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[ch]));
 }

 function stopPlay() {
  if (playTimer) {
   clearInterval(playTimer);
   playTimer = null;
  }
 }

 const COURSE_META = [
  { code: "CSE205", short: "DSA & Algo", title: "Data Structures & Algorithms", lang: "C++", getUnits: () => (typeof CSE205_DATA !== "undefined" ? CSE205_DATA.units : units) },
  { code: "CSE202", short: "C++ OOP", title: "Object Oriented Programming", lang: "C++", getUnits: () => (typeof CSE202_UNITS !== "undefined" ? CSE202_UNITS : []) },
  { code: "CSE310", short: "Java", title: "Programming in Java", lang: "Java", getUnits: () => (typeof CSE310_UNITS !== "undefined" ? CSE310_UNITS : []) },
  { code: "CSE326", short: "Web & JS", title: "Internet Programming", lang: "Web", getUnits: () => (typeof CSE326_UNITS !== "undefined" ? CSE326_UNITS : []) },
  { code: "INT108", short: "Python", title: "Python Programming", lang: "Python", getUnits: () => (typeof INT108_UNITS !== "undefined" ? INT108_UNITS : []) },
  { code: "INT306", short: "DBMS & SQL", title: "Database Management Systems", lang: "SQL", getUnits: () => (typeof INT306_UNITS !== "undefined" ? INT306_UNITS : []) },
  { code: "CSE101", short: "C Prog", title: "Computer Programming", lang: "C", getUnits: () => (typeof CSE101_UNITS !== "undefined" ? CSE101_UNITS : []) },
 ];

 // Flagship rich synchronized multi-pane simulations mapped by lowercased keyword/topic match
 const FLAGSHIP = {
  "where clause and comparison operators": {
   subtitle: "Watch one user request travel from app UI → SQL engine → table rows → rendered cards.",
   steps: [
    {
     label: "App request",
     story: "A student opens shop.app/products filtering for Laptops under ₹60,000. The app sends a SQL query to the database engine.",
     left: { title: "DATABASE · products", tag: "4 ROWS", type: "table", cols: ["id", "name", "cat", "price"], rows: [[1, "StudioBook 14", "Laptop", "58000", "dim"], [2, "AlgoPad Note", "Tablet", "24000", "dim"], [3, "DevRig Pro", "Laptop", "82000", "dim"], [4, "CodeAir 13", "Laptop", "52000", "dim"]] },
     mid: { title: "SQL QUERY", tag: "PARSED", type: "code", lines: ["SELECT name, price", "FROM products", "WHERE cat = 'Laptop' AND price <= 60000", "ORDER BY price ASC;"], hi: 0 },
     right: { title: "LIVE APP UI · shop.app", tag: "LOADING", type: "app", url: "shop.app/products?cat=Laptop&max=60000", items: [{ title: "Waiting for database…", sub: "Query dispatched to DB engine", meta: "0 rows" }] },
    },
    {
     label: "FROM + Scan",
     story: "FROM products opens the table pages from buffer cache. Every candidate row enters the pipeline before WHERE evaluates.",
     left: { title: "DATABASE · products", tag: "SCANNING", type: "table", cols: ["id", "name", "cat", "price"], rows: [[1, "StudioBook 14", "Laptop", "58000", "hi"], [2, "AlgoPad Note", "Tablet", "24000", "hi"], [3, "DevRig Pro", "Laptop", "82000", "hi"], [4, "CodeAir 13", "Laptop", "52000", "hi"]] },
     mid: { title: "EXECUTION PIPELINE", tag: "FROM", type: "flow", items: [["1. Read table rows", "4 rows loaded", "hi"], ["2. WHERE predicate", "pending", ""], ["3. ORDER BY price", "pending", ""], ["4. Project columns", "pending", ""]] },
     right: { title: "CANDIDATE SET", tag: "4 ROWS", type: "app", url: "pipeline / scan buffer", items: [{ title: "StudioBook 14", sub: "cat=Laptop · ₹58000", meta: "queued" }, { title: "AlgoPad Note", sub: "cat=Tablet · ₹24000", meta: "queued" }, { title: "CodeAir 13", sub: "cat=Laptop · ₹52000", meta: "queued" }] },
    },
    {
     label: "WHERE filter",
     story: "WHERE rejects AlgoPad (wrong category) and DevRig (over ₹60,000). Only rows 1 and 4 match.",
     left: { title: "DATABASE · products", tag: "2 MATCHED", type: "table", cols: ["id", "name", "cat", "price"], rows: [[1, "StudioBook 14", "Laptop", "58000", "ok"], [2, "AlgoPad Note", "Tablet", "24000", "dim"], [3, "DevRig Pro", "Laptop", "82000", "dim"], [4, "CodeAir 13", "Laptop", "52000", "ok"]] },
     mid: { title: "SQL PREDICATE TRACE", tag: "WHERE", type: "code", lines: ["SELECT name, price", "FROM products", "WHERE cat = 'Laptop' AND price <= 60000", "ORDER BY price ASC;"], hi: 2 },
     right: { title: "FILTERED ROWS", tag: "UNSORTED", type: "table", cols: ["name", "price"], rows: [["StudioBook 14", "58000", "hi"], ["CodeAir 13", "52000", "hi"]] },
    },
    {
     label: "ORDER + Render",
     story: "ORDER BY price ASC places ₹52,000 before ₹58,000 and the frontend renders the sorted product cards.",
     left: { title: "QUERY RESULT SET", tag: "SORTED · 2", type: "table", cols: ["name", "price"], rows: [["CodeAir 13", "52000", "ok"], ["StudioBook 14", "58000", "ok"]] },
     mid: { title: "SQL QUERY", tag: "COMPLETE", type: "code", lines: ["SELECT name, price", "FROM products", "WHERE cat = 'Laptop' AND price <= 60000", "ORDER BY price ASC;"], hi: 3 },
     right: { title: "LIVE APP UI · shop.app", tag: "2 CARDS", type: "app", url: "shop.app/products · 2 results", items: [{ title: "CodeAir 13", sub: "Laptop · Lowest price first", meta: "₹52,000" }, { title: "StudioBook 14", sub: "Laptop · Matched filter", meta: "₹58,000" }] },
    },
   ],
  },
  "relational database concepts and terminology": {
   subtitle: "See primary keys and foreign keys match students to enrolled courses without duplication.",
   steps: [
    {
     label: "Two tables",
     story: "Normalized tables store students and courses separately, connected only by a lightweight course_id key.",
     left: { title: "TABLE · students", tag: "3 ROWS", type: "table", cols: ["sid", "name", "cid"], rows: [[10, "Asha", "C1", "hi"], [11, "Rohan", "C2", "hi"], [12, "Meera", "C1", "hi"]] },
     mid: { title: "TABLE · courses", tag: "LOOKUP", type: "table", cols: ["cid", "title"], rows: [["C1", "DSA", "hi"], ["C2", "DBMS", "hi"]] },
     right: { title: "JOIN QUERY", tag: "READY", type: "code", lines: ["SELECT s.name, c.title", "FROM students s", "INNER JOIN courses c ON s.cid = c.cid;"], hi: 2 },
    },
    {
     label: "Match keys",
     story: "The engine pairs s.cid with c.cid: Asha → DSA, Rohan → DBMS, Meera → DSA.",
     left: { title: "FOREIGN KEY MATCH", tag: "LINKED", type: "flow", items: [["Asha (C1)", "= C1 (DSA)", "ok"], ["Rohan (C2)", "= C2 (DBMS)", "hi"], ["Meera (C1)", "= C1 (DSA)", "ok"]] },
     mid: { title: "HASH JOIN", tag: "O(N + M)", type: "code", lines: ["Hash courses by cid:", "  C1 -> DSA, C2 -> DBMS", "Probe each student.cid"], hi: 2 },
     right: { title: "PORTAL UI", tag: "3 CARDS", type: "app", url: "portal / enrollments", items: [{ title: "Asha", sub: "cid=C1", meta: "DSA" }, { title: "Rohan", sub: "cid=C2", meta: "DBMS" }, { title: "Meera", sub: "cid=C1", meta: "DSA" }] },
    },
   ],
  },
  "binary search": {
   subtitle: "Watch low, mid, and high boundaries locate a key in O(log n) steps.",
   steps: [
    {
     label: "Set bounds",
     story: "Sorted array initialized: low=0, high=6. Searching for key = 23.",
     left: { title: "BINARY SEARCH", tag: "INIT", type: "code", lines: ["int l = 0, r = n - 1;", "while (l <= r) {", "  int mid = l + (r - l) / 2;", "  if (a[mid] == 23) return mid;", "  if (a[mid] < 23) l = mid + 1; else r = mid - 1;", "}"], hi: 0 },
     mid: { title: "SORTED ARRAY · [0..6]", tag: "l=0, r=6", type: "table", cols: ["idx", "val", "role"], rows: [[0, 4, "low"], [1, 9, ""], [2, 16, ""], [3, 23, "mid?"], [4, 31, ""], [5, 42, ""], [6, 56, "high"]] },
     right: { title: "COMPLEXITY", tag: "O(log n)", type: "app", url: "search / bounds", items: [{ title: "7 elements", sub: "At most 3 comparisons needed", meta: "log2(7)" }] },
    },
    {
     label: "Probe mid",
     story: "mid = (0 + 6)/2 = 3. Read a[3] = 23. Since 23 == 23, return index 3 immediately!",
     left: { title: "BINARY SEARCH", tag: "HIT!", type: "code", lines: ["int l = 0, r = n - 1;", "while (l <= r) {", "  int mid = l + (r - l) / 2;", "  if (a[mid] == 23) return mid;", "}"], hi: 3 },
     mid: { title: "ARRAY STATE", tag: "FOUND @ 3", type: "table", cols: ["idx", "val", "status"], rows: [[0, 4, "dim"], [1, 9, "dim"], [2, 16, "dim"], [3, 23, "ok"], [4, 31, "dim"], [5, 42, "dim"], [6, 56, "dim"]] },
     right: { title: "RESULT", tag: "1 CHECK", type: "app", url: "search / hit", items: [{ title: "Index 3 returned", sub: "Found in first middle check", meta: "O(log n)" }] },
    },
    {
     label: "Halve left",
     story: "If key = 42, a[3]=23 < 42 shrinks window to [4..6], skipping half the array cleanly.",
     left: { title: "SHIFT BOUND", tag: "l = mid + 1", type: "code", lines: ["if (a[mid] < 42)", "  l = mid + 1; // discards 0..3", "mid = (4 + 6) / 2; // idx 5"], hi: 1 },
     mid: { title: "ACTIVE WINDOW [4..6]", tag: "l=4, r=6", type: "table", cols: ["idx", "val", "state"], rows: [[2, 16, "dim"], [3, 23, "dim"], [4, 31, "hi"], [5, 42, "ok"], [6, 56, "hi"]] },
     right: { title: "NEXT CHECK", tag: "a[5] == 42", type: "app", url: "search / found", items: [{ title: "4 elements skipped at once", sub: "Next probe hits 42 at index 5", meta: "2 checks" }] },
    },
   ],
  },
  "push and pop": {
   subtitle: "Trace how LIFO PUSH places data onto TOP and POP returns the newest entry.",
   steps: [
    {
     label: "Push onto TOP",
     story: "push(10) and push(25) advance top from -1 → 0 → 1.",
     left: { title: "STACK CODE", tag: "PUSH", type: "code", lines: ["top = -1;", "st[++top] = 10;", "st[++top] = 25;", "int out = st[top--];"], hi: 2 },
     mid: { title: "STACK SLOTS", tag: "top = 1", type: "flow", items: [["Slot [1] (TOP)", "25", "hi"], ["Slot [0]", "10", "ok"]] },
     right: { title: "STACK STATE", tag: "O(1) PUSH", type: "app", url: "stack / lifo", items: [{ title: "TOP = 25", sub: "2 elements active", meta: "top=1" }] },
    },
    {
     label: "Pop TOP",
     story: "pop() reads st[1] = 25 and decrements top back down to 0.",
     left: { title: "STACK CODE", tag: "POP", type: "code", lines: ["top = -1;", "st[++top] = 10;", "st[++top] = 25;", "int out = st[top--]; // 25"], hi: 3 },
     mid: { title: "STACK SLOTS", tag: "top = 0", type: "flow", items: [["Slot [1]", "(free slot)", ""], ["Slot [0] (TOP)", "10", "ok"]] },
     right: { title: "RETURNED VALUE", tag: "O(1) POP", type: "app", url: "stack / popped", items: [{ title: "out = 25", sub: "Used by function call stacks & undo", meta: "top=0" }] },
    },
   ],
  },
  "virtual functions": {
   subtitle: "See why Shape* calls Circle::draw() using the runtime vptr & vtable.",
   steps: [
    {
     label: "Allocate Circle",
     story: "Creating a Circle initializes its hidden vptr to Circle's vtable even when stored in Shape* s.",
     left: { title: "C++ CLASSES", tag: "VTABLE", type: "code", lines: ["struct Shape { virtual void draw(); };", "struct Circle : Shape { void draw() override; };", "Shape* s = new Circle();", "s->draw();"], hi: 2 },
     mid: { title: "OBJECT LAYOUT", tag: "HEAP OBJECT", type: "flow", items: [["s (Shape* on Stack)", "-> Heap Circle", "hi"], ["Circle.vptr", "-> Circle_vtable", "ok"], ["Circle_vtable[0]", "&Circle::draw", "ok"]] },
     right: { title: "BINDING MODE", tag: "DYNAMIC", type: "app", url: "cpp / runtime", items: [{ title: "Pointer: Shape* | Object: Circle", sub: "Resolved at runtime via vptr", meta: "virtual" }] },
    },
    {
     label: "Dynamic Dispatch",
     story: "Executing s->draw() jumps to s->vptr[0] and runs Circle::draw().",
     left: { title: "C++ DISPATCH", tag: "CALL", type: "code", lines: ["Shape* s = new Circle();", "s->draw(); // invokes *(s->vptr[0])"], hi: 1 },
     mid: { title: "CALL PIPELINE", tag: "RESOLVED", type: "flow", items: [["1. Dereference s->vptr", "Circle_vtable", "hi"], ["2. Lookup draw() slot", "Circle::draw", "ok"]] },
     right: { title: "STDOUT", tag: "EXECUTED", type: "app", url: "stdout", items: [{ title: "Drawing Circle", sub: "Derived behavior ran through base pointer", meta: "OOP" }] },
    },
   ],
  },
  "jvm, jre and jdk architecture": {
   subtitle: "Follow javac → bytecode → JVM Stack frames + Heap object references.",
   steps: [
    {
     label: "Compile .class",
     story: "JDK javac converts Student.java into portable JVM bytecode inside Student.class.",
     left: { title: "JAVA CODE", tag: "Main.java", type: "code", lines: ["class Student { String name; }", "Student st = new Student();", "st.name = \"Asha\";", "System.out.println(st.name);"], hi: 0 },
     mid: { title: "JVM PIPELINE", tag: "COMPILE", type: "flow", items: [["JDK javac", ".java -> .class bytecode", "hi"], ["ClassLoader", "Loads bytecode into JVM", "ok"]] },
     right: { title: "PORTABILITY", tag: "WORA", type: "app", url: "jvm / loader", items: [{ title: "Same .class everywhere", sub: "Windows, Linux, macOS JVMs", meta: "Bytecode" }] },
    },
    {
     label: "Stack & Heap",
     story: "st lives on the main() stack frame as a reference pointing to the Student object allocated on Heap.",
     left: { title: "EXECUTION", tag: "RUNTIME", type: "code", lines: ["class Student { String name; }", "Student st = new Student();", "st.name = \"Asha\";", "System.out.println(st.name);"], hi: 3 },
     mid: { title: "JVM MEMORY", tag: "STACK -> HEAP", type: "flow", items: [["Stack · main()", "st = @Heap#402", "hi"], ["Heap · #402", "name: \"Asha\"", "ok"]] },
     right: { title: "CONSOLE OUTPUT", tag: "EXIT 0", type: "app", url: "System.out", items: [{ title: "Asha", sub: "GC automatically reclaims unreferenced heap objects", meta: "JRE" }] },
    },
   ],
  },
  "dom manipulation and events": {
   subtitle: "Watch HTML become DOM nodes and a JavaScript click handler update the live UI.",
   steps: [
    {
     label: "Render DOM",
     story: "Browser builds DOM tree from HTML + styles from CSSOM to paint the initial Like button.",
     left: { title: "HTML + JS", tag: "PARSED", type: "code", lines: ["<button id=\"like\">Like (0)</button>", "let count = 0;", "btn.onclick = () => {", "  btn.textContent = `Like (${++count})`;", "};"], hi: 0 },
     mid: { title: "RENDER TREE", tag: "PAINTED", type: "flow", items: [["DOM Node", "<button#like>", "ok"], ["Event Listener", "click attached", "hi"]] },
     right: { title: "BROWSER VIEW", tag: "count=0", type: "app", url: "localhost:3000", items: [{ title: "[ Like (0) ]", sub: "Waiting for user interaction", meta: "DOM" }] },
    },
    {
     label: "Handle Click",
     story: "Click triggers the JS callback, mutating textContent directly without reloading the page.",
     left: { title: "JS CALLBACK", tag: "CLICK EVENT", type: "code", lines: ["btn.onclick = () => {", "  count++; // 0 -> 1", "  btn.textContent = `Like (${count})`;", "};"], hi: 2 },
     mid: { title: "DOM PATCH", tag: "REPAINT", type: "flow", items: [["Click dispatched", "button#like", "hi"], ["textContent", "Updated -> Like (1)", "ok"]] },
     right: { title: "UPDATED UI", tag: "count=1", type: "app", url: "localhost:3000", items: [{ title: "[ Like (1) ]", sub: "Instant partial DOM update", meta: "Live" }] },
    },
   ],
  },
  "lists, mutability and aliasing": {
   subtitle: "See why b = a shares the same Python list while b = a.copy() creates an independent list.",
   steps: [
    {
     label: "Alias vs Copy",
     story: "Python binds variable names to object references. b = a makes both point to the exact same heap list.",
     left: { title: "PYTHON CODE", tag: "REFS", type: "code", lines: ["a = [10, 20]", "b = a          # alias", "c = a.copy()   # clone", "b.append(30)", "print(a, c)"], hi: 1 },
     mid: { title: "OBJECT REFERENCES", tag: "HEAP", type: "flow", items: [["name a", "-> List#1 [10, 20]", "hi"], ["name b", "-> List#1 [10, 20]", "hi"], ["name c", "-> List#2 [10, 20]", "ok"]] },
     right: { title: "IS IDENTITY", tag: "id()", type: "app", url: "python3 / memory", items: [{ title: "a is b -> True", sub: "Same object in memory", meta: "Alias" }, { title: "a is c -> False", sub: "Independent copy", meta: "Safe" }] },
    },
    {
     label: "Append mutates",
     story: "Appending 30 via b modifies List#1 in place, so a sees 30 too while c remains [10, 20].",
     left: { title: "PYTHON CODE", tag: "STDOUT", type: "code", lines: ["a = [10, 20]", "b = a", "c = a.copy()", "b.append(30)", "print(a, c)"], hi: 4 },
     mid: { title: "HEAP AFTER APPEND", tag: "LIST#1 MUTATED", type: "flow", items: [["List#1 (a, b)", "[10, 20, 30]", "hi"], ["List#2 (c)", "[10, 20]", "ok"]] },
     right: { title: "OUTPUT", tag: "COMPLETE", type: "app", url: "python3", items: [{ title: "[10, 20, 30]  [10, 20]", sub: "Always copy() before mutating shared lists", meta: "Done" }] },
    },
   ],
  },
  "pointer basics and address operator": {
   subtitle: "See integer x at RAM address 0x100, p storing &x, and *p modifying x.",
   steps: [
    {
     label: "Address &x",
     story: "int *p = &x stores the hexadecimal address of variable x inside pointer p.",
     left: { title: "C PROGRAM", tag: "& ADDRESS", type: "code", lines: ["int x = 10;", "int *p = &x;", "*p = 42;", "printf(\"%d\", x);"], hi: 1 },
     mid: { title: "RAM MAP", tag: "MEMORY", type: "table", cols: ["var", "addr", "value"], rows: [["x", "0x100", "10", "ok"], ["p", "0x108", "0x100", "hi"]] },
     right: { title: "DEREFERENCE", tag: "*p == 10", type: "app", url: "c / stack", items: [{ title: "p stores 0x100", sub: "Points to variable x", meta: "&x" }] },
    },
    {
     label: "Write *p = 42",
     story: "Dereferencing *p writes 42 into address 0x100, updating x directly to 42.",
     left: { title: "C PROGRAM", tag: "* DEREF", type: "code", lines: ["int x = 10;", "int *p = &x;", "*p = 42;", "printf(\"%d\", x);"], hi: 2 },
     mid: { title: "RAM MAP", tag: "0x100 = 42", type: "table", cols: ["var", "addr", "value"], rows: [["x", "0x100", "42", "hi"], ["p", "0x108", "0x100", "ok"]] },
     right: { title: "PRINTF OUTPUT", tag: "42", type: "app", url: "stdout", items: [{ title: "Output: 42", sub: "Enables dynamic memory, linked structures & swap()", meta: "C" }] },
    },
   ],
  },
 };

 function cleanUnitName(u) {
  return String(u || "").replace(/^Unit\s+[IVX]+\s*·\s*/i, "");
 }

 function synthesizeSnippet(courseCode, topicName, unitName) {
  const n = topicName.toLowerCase();
  if (courseCode === "INT306") {
   if (n.includes("pl/sql") || n.includes("cursor") || n.includes("exception") || n.includes("procedure") || n.includes("trigger")) {
    return [
     "DECLARE v_count NUMBER := 0;",
     "BEGIN",
     "  SELECT COUNT(*) INTO v_count FROM employees;",
     "  DBMS_OUTPUT.PUT_LINE('Rows: ' || v_count);",
     "END;"
    ];
   }
   if (n.includes("create table") || n.includes("ddl") || n.includes("alter") || n.includes("view") || n.includes("sequence")) {
    return [
     "CREATE TABLE course_log (",
     "  log_id NUMBER PRIMARY KEY,",
     "  topic  VARCHAR2(80) NOT NULL,",
     "  status VARCHAR2(20) DEFAULT 'READY'",
     ");"
    ];
   }
   if (n.includes("insert") || n.includes("update") || n.includes("delete") || n.includes("commit") || n.includes("rollback")) {
    return [
     "UPDATE students SET marks = marks + 5",
     "WHERE course_code = 'INT306';",
     "COMMIT; -- make change permanent"
    ];
   }
   return [
    "-- " + topicName,
    "SELECT employee_id, first_name, salary",
    "FROM employees",
    "WHERE salary > 5000 ORDER BY salary DESC;"
   ];
  }
  if (courseCode === "INT108") {
   if (n.includes("class") || n.includes("object") || n.includes("inherit") || n.includes("encap")) {
    return ["class Student:", "    def __init__(self, name):", "        self.name = name", "s = Student('Asha'); print(s.name)"];
   }
   if (n.includes("file") || n.includes("regex") || n.includes("match")) {
    return ["import re", "text = 'Score: 95'", "m = re.search(r'\\d+', text)", "print(m.group() if m else 'None')"];
   }
   if (n.includes("list") || n.includes("dict") || n.includes("tuple")) {
    return ["scores = [72, 88, 95]", "passed = [x for x in scores if x >= 75]", "print(len(passed), passed)"];
   }
   return ["# " + topicName, "def study(item):", "    return f'Processed: {item}'", "print(study('" + topicName.slice(0, 22) + "'))"];
  }
  if (courseCode === "CSE326") {
   if (n.includes("css") || n.includes("flex") || n.includes("grid") || n.includes("box model") || n.includes("selector")) {
    return [".card { display: flex;", "  gap: 12px; padding: 16px;", "  border-radius: 14px; }", "/* Responsive layout applied */"];
   }
   if (n.includes("javascript") || n.includes("function") || n.includes("array") || n.includes("object") || n.includes("event") || n.includes("async") || n.includes("promise")) {
    return ["const items = [10, 20, 30];", "const doubled = items.map(x => x * 2);", "console.log(doubled);"];
   }
   return ["<section aria-label=\"" + topicName.slice(0, 24) + "\">", "  <h2>" + topicName.slice(0, 28) + "</h2>", "  <p>Structured semantic markup</p>", "</section>"];
  }
  if (courseCode === "CSE310") {
   return ["// " + topicName, "public class Demo {", "  public static void main(String[] args) {", "    System.out.println(\"Verified: \" + \"" + topicName.slice(0, 20) + "\");", "  }", "}"];
  }
  if (courseCode === "CSE101") {
   return ["#include <stdio.h>", "int main(void) {", "  int val = 10; // " + topicName.slice(0, 24), "  printf(\"%d\\n\", val);", "  return 0;", "}"];
  }
  if (courseCode === "CSE202") {
   return ["#include <iostream>", "using namespace std;", "int main() {", "  // " + topicName, "  cout << \"TraceLab C++ OOP\\n\";", "}"];
  }
  // CSE205 DSA
  if (n.includes("sort")) return ["for (int i = 0; i < n - 1; i++)", "  for (int j = 0; j < n - i - 1; j++)", "    if (a[j] > a[j + 1]) swap(a[j], a[j + 1]);", "// Ordering elements step by step"];
  if (n.includes("tree") || n.includes("bst") || n.includes("traversal")) return ["void walk(Node* root) {", "  if (!root) return;", "  walk(root->left);", "  visit(root->val); walk(root->right);", "}"];
  if (n.includes("graph") || n.includes("bfs") || n.includes("dfs") || n.includes("dijkstra") || n.includes("bellman") || n.includes("floyd")) {
   return ["visited[src] = true; q.push(src);", "while (!q.empty()) {", "  int u = q.front(); q.pop();", "  for (int v : adj[u]) relaxOrVisit(u, v);", "}"];
  }
  if (n.includes("hash") || n.includes("probing") || n.includes("chaining")) {
   return ["int idx = key % tableSize;", "while (table[idx] != EMPTY)", "  idx = (idx + step) % tableSize;", "table[idx] = key;"];
  }
  return ["// " + topicName, "void executeStep(State& st) {", "  if (!st.valid()) return;", "  st.advance();", "}"];
 }

 function buildWalkthroughForTopic(courseObj, unitIdx, unitTitle, topicName) {
  const key = topicName.toLowerCase();
  if (FLAGSHIP[key]) {
   return { ...FLAGSHIP[key], isFlagship: true };
  }
  const codeLines = synthesizeSnippet(courseObj.code, topicName, unitTitle);
  const unitShort = cleanUnitName(unitTitle);
  return {
   isFlagship: false,
   subtitle: "Interactive 4-step breakdown of " + topicName + " in " + courseObj.code + " (" + unitShort + ").",
   steps: [
    {
     label: "1. Input & Setup",
     story: topicName + " belongs to " + unitShort + ". Step 1 initializes inputs, types, and invariants cleanly before processing starts.",
     left: { title: courseObj.lang + " SOURCE", tag: "SETUP", type: "code", lines: codeLines, hi: 0 },
     mid: { title: "INITIAL STATE", tag: "READY", type: "flow", items: [["Course", courseObj.code + " · " + unitShort, "ok"], ["Focus", topicName, "hi"], ["Stage", "Variables & preconditions set", ""]] },
     right: { title: "PRECONDITIONS", tag: "INPUTS", type: "app", url: courseObj.code.toLowerCase() + " / setup", items: [{ title: "Starting State", sub: "Valid inputs loaded into workspace", meta: "Step 1" }] },
    },
    {
     label: "2. Core Step",
     story: "Now the primary operation for " + topicName + " executes, transforming data according to its exact language or algorithmic rule.",
     left: { title: courseObj.lang + " EXECUTION", tag: "ACTIVE", type: "code", lines: codeLines, hi: Math.min(1, codeLines.length - 1) },
     mid: { title: "INTERNAL PIPELINE", tag: "RUNNING", type: "table", cols: ["stage", "action", "status"], rows: [["Parse", "Validate syntax/types", "ok"], ["Transform", topicName.slice(0, 22), "hi"], ["Verify", "Invariant check pending", "dim"]] },
     right: { title: "INTERMEDIATE STATE", tag: "TRACE", type: "app", url: courseObj.code.toLowerCase() + " / trace", items: [{ title: "Core Operation Running", sub: "Applying " + topicName + " rule", meta: "Step 2" }] },
    },
    {
     label: "3. Edge Case Check",
     story: "Boundary cases (empty inputs, duplicates, nulls, or overflow/zero checks) are guarded so behavior stays deterministic under exam test cases.",
     left: { title: courseObj.lang + " GUARD", tag: "BOUNDARY", type: "code", lines: codeLines, hi: Math.min(2, codeLines.length - 1) },
     mid: { title: "GUARDRAILS", tag: "VERIFIED", type: "flow", items: [["Empty / Null check", "Handled safely", "ok"], ["Boundary index / key", "Within range", "ok"], ["Post-condition", "Guaranteed valid", "hi"]] },
     right: { title: "EXAM INSIGHT", tag: "KEY RULE", type: "app", url: "exam / verification", items: [{ title: "Invariant Preserved", sub: "Test boundaries alongside typical values", meta: "Verified" }] },
    },
    {
     label: "4. Output & Use",
     story: topicName + " completes cleanly and outputs the verified result used across real-world applications and course practicals.",
     left: { title: courseObj.lang + " RESULT", tag: "COMPLETE", type: "code", lines: codeLines, hi: codeLines.length - 1 },
     mid: { title: "FINAL TRACE", tag: "DONE", type: "table", cols: ["phase", "outcome", "state"], rows: [["Setup", "Initialized", "ok"], ["Execution", "Completed", "ok"], ["Output", "Verified", "ok"]] },
     right: { title: "REAL APPLICATION", tag: "READY", type: "app", url: courseObj.code.toLowerCase() + " / output", items: [{ title: topicName + " Mastered", sub: "Jump directly to the full interactive Visualizer or Code tab", meta: "Done" }] },
    },
   ],
  };
 }

 function renderPane(pane) {
  if (!pane) return "";
  let body = "";
  if (pane.type === "code") {
   body = '<pre class="wt-code-box">' + pane.lines.map((l, i) => '<span class="wt-code-line ' + (i === pane.hi ? "is-hi" : "") + '">' + esc(l) + "</span>").join("") + "</pre>";
  } else if (pane.type === "table") {
   body = '<div class="wt-table-wrap"><table class="wt-mini-table"><thead><tr>' + pane.cols.map((c) => "<th>" + esc(c) + "</th>").join("") + "</tr></thead><tbody>" +
    pane.rows.map((r) => {
     const state = r[pane.cols.length] || "";
     const cls = state === "hi" ? "is-hi" : state === "ok" ? "is-ok" : state === "dim" ? "is-dim" : "";
     return '<tr class="' + cls + '">' + r.slice(0, pane.cols.length).map((cell) => "<td>" + esc(cell) + "</td>").join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
  } else if (pane.type === "flow") {
   body = '<div class="wt-flow-nodes">' + pane.items.map(([k, v, st]) => '<div class="wt-flow-item ' + (st === "hi" ? "is-hi" : st === "ok" ? "is-ok" : "") + '"><strong>' + esc(k) + "</strong><span>" + esc(v) + "</span></div>").join("") + "</div>";
  } else {
   body = '<div class="wt-app-card"><div class="wt-app-url">' + esc(pane.url || "live output") + "</div>" +
    pane.items.map((it) => '<div class="wt-app-row"><div><strong>' + esc(it.title) + '</strong><div class="muted" style="font-size:11px">' + esc(it.sub) + "</div></div><small>" + esc(it.meta) + "</small></div>").join("") + "</div>";
  }
  return '<section class="wt-pane"><div class="wt-pane-head"><b>' + esc(pane.title) + '</b><span class="wt-pane-tag">' + esc(pane.tag) + "</span></div>" + body + "</section>";
 }

 function openStudio(targetCode) {
  stopPlay();
  if (typeof stop === "function") stop();
  if (typeof destroyTopicVideo === "function") destroyTopicVideo();

  const courseMap = new Map(COURSE_META.map((c) => [c.code, c]));
  let activeCourse = courseMap.has(targetCode) ? targetCode : (typeof activeSubjectCode !== "undefined" && courseMap.has(activeSubjectCode) ? activeSubjectCode : "INT306");
  let unitIdx = 0;
  let topicIdx = 0;
  let stepIdx = 0;
  let filterUnit = "all";
  let searchQuery = "";
  let onlyFlagship = false;
  let expandTopics = false;

  const paint = () => {
   const cObj = courseMap.get(activeCourse) || COURSE_META[0];
   const unitsArr = cObj.getUnits() || [];
   const flatTopics = [];
   unitsArr.forEach((u, ui) => u[1].forEach((name, ti) => flatTopics.push({ ui, ti, unitTitle: u[0], name })));

   if (!unitsArr[unitIdx] || !unitsArr[unitIdx][1][topicIdx]) {
    unitIdx = 0;
    topicIdx = 0;
   }
   const currentUnit = unitsArr[unitIdx] || ["Unit I", [""]];
   const topicName = currentUnit[1][topicIdx] || currentUnit[1][0] || cObj.title;
   const wt = buildWalkthroughForTopic(cObj, unitIdx, currentUnit[0], topicName);
   const stepsList = wt.steps;
   if (stepIdx >= stepsList.length) stepIdx = 0;
   const step = stepsList[stepIdx] || stepsList[0];

   const contentEl = document.getElementById("content");
   if (!contentEl) return;

   const totalCurriculum = COURSE_META.reduce((acc, m) => acc + (m.getUnits() || []).reduce((s, u) => s + u[1].length, 0), 0);
   const subjectPills = COURSE_META.map((m) => {
    const cnt = (m.getUnits() || []).reduce((s, u) => s + u[1].length, 0);
    return '<button type="button" class="wt-course-tab ' + (m.code === activeCourse ? "is-active" : "") + '" data-wt-course="' + m.code + '"><span class="wt-ct-top"><b>' + m.code + "</b><small>" + cnt + '</small></span><span class="wt-ct-name">' + esc(m.short) + "</span></button>";
   }).join("");

   const unitOptions = '<option value="all">All Units (' + flatTopics.length + ")</option>" +
    unitsArr.map((u, ui) => '<option value="' + ui + '"' + (String(ui) === String(filterUnit) ? " selected" : "") + ">Unit " + (ui + 1) + " · " + esc(cleanUnitName(u[0])) + " (" + u[1].length + ")</option>").join("");

   const computeFiltered = () => {
    const q = searchQuery.trim().toLowerCase();
    return flatTopics.filter((it) => {
     if (filterUnit !== "all" && it.ui !== Number(filterUnit)) return false;
     if (onlyFlagship && !FLAGSHIP[it.name.toLowerCase()]) return false;
     if (q && !it.name.toLowerCase().includes(q)) return false;
     return true;
    });
   };

   const buildRibbonHtml = (items) =>
    items.length
     ? items.map((it) => {
       const isAct = it.ui === unitIdx && it.ti === topicIdx;
       const isFlag = !!FLAGSHIP[it.name.toLowerCase()];
       return '<button type="button" class="wt-chip-btn ' + (isAct ? "is-active" : "") + (isFlag ? " is-flagship" : "") + '" data-wt-unit="' + it.ui + '" data-wt-topic="' + it.ti + '">' + (isFlag ? '<span class="wt-star-dot" aria-label="Featured">★</span>' : "") + "<span>" + esc(it.name) + "</span></button>";
      }).join("")
     : '<span class="muted" style="font-size:12px;padding:6px 4px">No syllabus topics match that filter.</span>';

   const filteredChips = computeFiltered();
   const q = searchQuery.trim().toLowerCase();
   const ribbonHtml = buildRibbonHtml(filteredChips);

   const stepRail = stepsList.map((s, idx) => '<li><button type="button" class="wt-step-btn ' + (idx === stepIdx ? "is-on" : idx < stepIdx ? "is-past" : "") + '" data-wt-step="' + idx + '"><span class="wt-step-dot">' + (idx + 1) + "</span><span>" + esc(s.label) + "</span></button></li>").join("");

   const jumpToVisualizer = () => {
    stopPlay();
    playSfx("launch");
    if (typeof switchSubject === "function" && activeCourse !== activeSubjectCode) switchSubject(activeCourse);
    const allTopics = Array.isArray(topics) ? topics : [];
    const found = allTopics.findIndex((t) => t.i === unitIdx && t.j === topicIdx);
    if (typeof window.__tracelabOpenTopicIndex === "function") {
     window.__tracelabOpenTopicIndex(found >= 0 ? found : 0, "Visualize");
    }
   };

   contentEl.innerHTML =
    '<div class="wt-studio" id="wtStudioRoot">' +
     '<header class="wt-hero">' +
      '<div class="wt-hero-copy"><span class="wt-eyebrow">✦ CONCEPT FLOW STUDIO · ' + totalCurriculum + ' SYLLABUS TOPICS</span><h1>Trace code, internals &amp; live output together</h1><p>Step through synchronized mental models with interactive sound cues across all 7 courses — switch to <b>Visualizer Lab</b> anytime for custom inputs.</p></div>' +
      '<div class="wt-hero-actions"><button type="button" class="wt-btn-ghost" id="wtGoHome">← Course Home</button><button type="button" class="wt-btn-primary" id="wtOpenSyllabusTopicTop">⚡ Open in Visualizer Lab →</button></div>' +
     "</header>" +
     '<section class="wt-console">' +
      '<div class="wt-course-dock" role="tablist" aria-label="Choose course">' + subjectPills + "</div>" +
      '<div class="wt-toolbar">' +
       '<div class="wt-search-field"><span aria-hidden="true">⌕</span><input type="search" id="wtTopicSearch" class="wt-search-input" value="' + esc(searchQuery) + '" placeholder="Filter ' + flatTopics.length + " topics in " + cObj.code + '…"></div>' +
       '<select id="wtUnitSelect" class="wt-unit-select" aria-label="Filter by unit">' + unitOptions + "</select>" +
       '<button type="button" class="wt-toggle-pill ' + (onlyFlagship ? "is-active" : "") + '" id="wtToggleFlagship">' + (onlyFlagship ? "★ Featured Only" : "★ Featured Sims") + "</button>" +
       '<button type="button" class="wt-toggle-pill ' + (expandTopics ? "is-active" : "") + '" id="wtExpandTopics">' + (expandTopics ? "Compact Strip" : "Browse All (" + filteredChips.length + ")") + "</button>" +
      "</div>" +
      '<div class="wt-topic-rail ' + (expandTopics || Boolean(q) ? "is-expanded" : "") + '" id="wtTopicRail" aria-label="Course Concept Flow topics">' + ribbonHtml + "</div>" +
     "</section>" +
     '<section class="wt-stage-card">' +
      '<div class="wt-stage-head"><div><span class="wt-stage-eyebrow">' + esc(cObj.code) + " · UNIT " + (unitIdx + 1) + " · " + esc(cleanUnitName(currentUnit[0])) + (wt.isFlagship ? " · ★ FEATURED FLOW" : "") + "</span><h2>" + esc(topicName) + "</h2><p>" + esc(wt.subtitle) + '</p></div><button type="button" class="wt-btn-subtle" id="wtOpenSyllabusTopic">⚡ Launch Topic Visualizer →</button></div>' +
      '<div class="wt-rail-bar"><ul class="wt-steps-rail">' + stepRail + '</ul><div class="wt-controls"><button type="button" class="wt-sound-btn ' + (soundEnabled ? "is-on" : "") + '" id="wtSoundToggle" aria-pressed="' + String(soundEnabled) + '" title="Toggle Concept Flow sound effects">' + (soundEnabled ? "🔊 Sound On" : "🔇 Muted") + '</button><button type="button" id="wtPrev"' + (stepIdx <= 0 ? " disabled" : "") + '>← Prev</button><button type="button" class="wt-play-btn" id="wtPlay">' + (playTimer ? "⏸ Pause" : "▶ Play Flow") + '</button><button type="button" id="wtNext"' + (stepIdx >= stepsList.length - 1 ? " disabled" : "") + '>Next →</button><button type="button" id="wtReset" title="Reset flow">↻</button></div></div>' +
      '<div class="wt-story-banner"><small>FRAME ' + (stepIdx + 1) + " OF " + stepsList.length + " · " + esc(step.label) + "</small><p>" + esc(step.story) + "</p></div>" +
      '<div class="wt-tri-flow">' +
       '<div class="wt-tri-col"><div class="wt-col-role"><span>01</span> TRIGGER / SYNTAX</div>' + renderPane(step.left) + "</div>" +
       '<div class="wt-flow-arrow" aria-hidden="true">→</div>' +
       '<div class="wt-tri-col"><div class="wt-col-role"><span>02</span> INTERNAL EXECUTION</div>' + renderPane(step.mid) + "</div>" +
       '<div class="wt-flow-arrow" aria-hidden="true">→</div>' +
       '<div class="wt-tri-col"><div class="wt-col-role"><span>03</span> LIVE OUTCOME</div>' + renderPane(step.right) + "</div>" +
      "</div>" +
      '<div class="wt-footer-links"><small class="muted">Concept Flow isolates mental models without the Course Map. Use Launch Topic Visualizer to run interactive custom inputs.</small><span class="wt-frame-pill">' + esc(cObj.code) + " · FRAME " + (stepIdx + 1) + " / " + stepsList.length + "</span></div>" +
     "</section>" +
    "</div>";

   const bindTopicClicks = () => {
    contentEl.querySelectorAll("[data-wt-unit]").forEach((b) =>
     b.addEventListener("click", () => {
      stopPlay();
      playSfx("select");
      unitIdx = Number(b.dataset.wtUnit) || 0;
      topicIdx = Number(b.dataset.wtTopic) || 0;
      stepIdx = 0;
      paint();
     })
    );
   };
   bindTopicClicks();

   const searchInput = contentEl.querySelector("#wtTopicSearch");
   if (searchInput) {
    searchInput.addEventListener("input", () => {
     searchQuery = searchInput.value;
     const nextItems = computeFiltered();
     const railEl = contentEl.querySelector("#wtTopicRail");
     if (railEl) {
      railEl.classList.toggle("is-expanded", expandTopics || Boolean(searchQuery.trim()));
      railEl.innerHTML = buildRibbonHtml(nextItems);
      bindTopicClicks();
     }
     const expBtn = contentEl.querySelector("#wtExpandTopics");
     if (expBtn && !expandTopics) expBtn.textContent = "Browse All (" + nextItems.length + ")";
    });
   }
   contentEl.querySelector("#wtUnitSelect")?.addEventListener("change", (ev) => {
    stopPlay();
    playSfx("select");
    filterUnit = ev.target.value;
    if (filterUnit !== "all") {
     unitIdx = Number(filterUnit) || 0;
     topicIdx = 0;
     stepIdx = 0;
    }
    paint();
   });
   contentEl.querySelector("#wtToggleFlagship")?.addEventListener("click", () => {
    stopPlay();
    playSfx("select");
    onlyFlagship = !onlyFlagship;
    paint();
   });
   contentEl.querySelector("#wtExpandTopics")?.addEventListener("click", () => {
    playSfx("select");
    expandTopics = !expandTopics;
    paint();
   });
   contentEl.querySelector("#wtSoundToggle")?.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    try { localStorage.setItem("tracelab-flow-sound", soundEnabled ? "on" : "off"); } catch (_e) {}
    if (soundEnabled) playSfx("select");
    paint();
   });
   contentEl.querySelectorAll("[data-wt-course]").forEach((b) =>
    b.addEventListener("click", () => {
     stopPlay();
     playSfx("select");
     activeCourse = b.dataset.wtCourse;
     filterUnit = "all";
     unitIdx = 0;
     topicIdx = 0;
     stepIdx = 0;
     searchQuery = "";
     paint();
    })
   );
   contentEl.querySelectorAll("[data-wt-step]").forEach((b) =>
    b.addEventListener("click", () => {
     stopPlay();
     const targetStep = Number(b.dataset.wtStep) || 0;
     if (targetStep === stepsList.length - 1 && targetStep !== stepIdx) playSfx("complete");
     else if (targetStep < stepIdx) playSfx("back");
     else playSfx("step");
     stepIdx = targetStep;
     paint();
    })
   );
   contentEl.querySelector("#wtPrev")?.addEventListener("click", () => {
    stopPlay();
    if (stepIdx > 0) {
     playSfx("back");
     stepIdx--;
     paint();
    }
   });
   contentEl.querySelector("#wtNext")?.addEventListener("click", () => {
    stopPlay();
    if (stepIdx < stepsList.length - 1) {
     stepIdx++;
     playSfx(stepIdx >= stepsList.length - 1 ? "complete" : "step");
     paint();
    }
   });
   contentEl.querySelector("#wtReset")?.addEventListener("click", () => {
    stopPlay();
    playSfx("reset");
    stepIdx = 0;
    paint();
   });
   contentEl.querySelector("#wtPlay")?.addEventListener("click", () => {
    if (playTimer) { stopPlay(); playSfx("back"); paint(); return; }
    if (stepIdx >= stepsList.length - 1) stepIdx = 0;
    playSfx("play");
    paint();
    playTimer = setInterval(() => {
     if (stepIdx < stepsList.length - 1) {
      stepIdx++;
      playSfx(stepIdx >= stepsList.length - 1 ? "complete" : "step");
      paint();
     } else {
      stopPlay();
      playSfx("complete");
      paint();
     }
    }, 1800);
   });
   contentEl.querySelector("#wtGoHome")?.addEventListener("click", () => {
    stopPlay();
    playSfx("back");
    if (typeof window.__tracelabGoHome === "function") window.__tracelabGoHome();
   });
   contentEl.querySelector("#wtOpenSyllabusTopic")?.addEventListener("click", jumpToVisualizer);
   contentEl.querySelector("#wtOpenSyllabusTopicTop")?.addEventListener("click", jumpToVisualizer);
  };

  paint();
  playSfx("open");
 }

 const studioApi = {
  COURSE_META,
  open: openStudio,
  stop: stopPlay,
  playSfx,
  isSoundEnabled: () => soundEnabled,
 };
 window.TraceLabWalkthrough = studioApi;
 window.TraceLabConceptFlow = studioApi;
})();
