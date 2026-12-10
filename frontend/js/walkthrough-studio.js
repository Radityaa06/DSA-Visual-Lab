(function () {
 "use strict";
 let playTimer = null;

 function esc(v) {
  return String(v).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[ch]));
 }

 function stopPlay() {
  if (playTimer) {
   clearInterval(playTimer);
   playTimer = null;
  }
 }

 const COURSES = {
  INT306: {
   title: "Database Management Systems",
   lessons: [
    {
     id: "app-db-sql",
     name: "How Apps Talk to Databases",
     subtitle: "Watch one user request travel from app UI → SQL engine → table rows → rendered cards.",
     topicName: "WHERE Clause and Comparison Operators",
     steps: [
      {
       label: "App request",
       story: "A student opens shop.app/products filtering for Graphics Laptops under ₹60,000. The app sends a parameterized SQL query over the connection to PostgreSQL/Oracle.",
       left: { title: "DATABASE · products", tag: "4 ROWS", type: "table", cols: ["id", "name", "cat", "price"], rows: [[1, "StudioBook 14", "Laptop", "58000", "dim"], [2, "AlgoPad Note", "Tablet", "24000", "dim"], [3, "DevRig Pro", "Laptop", "82000", "dim"], [4, "CodeAir 13", "Laptop", "52000", "dim"]] },
       mid: { title: "SQL QUERY", tag: "PARSED", type: "code", lines: ["SELECT name, price", "FROM products", "WHERE cat = 'Laptop' AND price <= 60000", "ORDER BY price ASC;"], hi: 0 },
       right: { title: "LIVE APP UI · shop.app", tag: "LOADING", type: "app", url: "shop.app/products?cat=Laptop&max=60000", items: [{ title: "Waiting for database…", sub: "Query dispatched to DB engine", meta: "0 rows" }] },
      },
      {
       label: "FROM + Scan",
       story: "FROM products opens the table pages on disk/buffer cache. Every row enters the pipeline before any WHERE filter runs.",
       left: { title: "DATABASE · products", tag: "SCANNING", type: "table", cols: ["id", "name", "cat", "price"], rows: [[1, "StudioBook 14", "Laptop", "58000", "hi"], [2, "AlgoPad Note", "Tablet", "24000", "hi"], [3, "DevRig Pro", "Laptop", "82000", "hi"], [4, "CodeAir 13", "Laptop", "52000", "hi"]] },
       mid: { title: "EXECUTION PIPELINE", tag: "FROM", type: "flow", items: [["1. Read table rows", "4 rows loaded", "hi"], ["2. WHERE predicate", "pending", ""], ["3. ORDER BY price", "pending", ""], ["4. Project columns", "pending", ""]] },
       right: { title: "CANDIDATE SET", tag: "4 ROWS", type: "app", url: "pipeline / scan buffer", items: [{ title: "StudioBook 14", sub: "cat=Laptop · ₹58000", meta: "queued" }, { title: "AlgoPad Note", sub: "cat=Tablet · ₹24000", meta: "queued" }, { title: "DevRig Pro", sub: "cat=Laptop · ₹82000", meta: "queued" }, { title: "CodeAir 13", sub: "cat=Laptop · ₹52000", meta: "queued" }] },
      },
      {
       label: "WHERE filter",
       story: "WHERE tests both conditions: Row 2 fails cat='Laptop', Row 3 fails price <= 60000. Only Row 1 and Row 4 survive!",
       left: { title: "DATABASE · products", tag: "2 MATCHED", type: "table", cols: ["id", "name", "cat", "price"], rows: [[1, "StudioBook 14", "Laptop", "58000", "ok"], [2, "AlgoPad Note", "Tablet", "24000", "dim"], [3, "DevRig Pro", "Laptop", "82000", "dim"], [4, "CodeAir 13", "Laptop", "52000", "ok"]] },
       mid: { title: "SQL PREDICATE TRACE", tag: "WHERE", type: "code", lines: ["SELECT name, price", "FROM products", "WHERE cat = 'Laptop' AND price <= 60000", "ORDER BY price ASC;"], hi: 2 },
       right: { title: "FILTERED ROWS", tag: "UNSORTED", type: "table", cols: ["name", "price"], rows: [["StudioBook 14", "58000", "hi"], ["CodeAir 13", "52000", "hi"]] },
      },
      {
       label: "ORDER + Render",
       story: "ORDER BY price ASC puts ₹52,000 before ₹58,000, projects only (name, price), and the frontend renders clean product cards.",
       left: { title: "QUERY RESULT SET", tag: "SORTED · 2", type: "table", cols: ["name", "price"], rows: [["CodeAir 13", "52000", "ok"], ["StudioBook 14", "58000", "ok"]] },
       mid: { title: "SQL QUERY", tag: "COMPLETE", type: "code", lines: ["SELECT name, price", "FROM products", "WHERE cat = 'Laptop' AND price <= 60000", "ORDER BY price ASC;"], hi: 3 },
       right: { title: "LIVE APP UI · shop.app", tag: "2 CARDS", type: "app", url: "shop.app/products · 2 results", items: [{ title: "CodeAir 13", sub: "Laptop · Lowest price first", meta: "₹52,000" }, { title: "StudioBook 14", sub: "Laptop · Matched filter", meta: "₹58,000" }] },
      },
     ],
    },
    {
     id: "sql-joins",
     name: "How Joins Connect Tables",
     subtitle: "See foreign keys match students to their enrolled courses without duplicating data.",
     topicName: "Relational Database Concepts and Terminology",
     steps: [
      {
       label: "Two tables",
       story: "Normalized databases split students and courses into separate tables linked by course_id so course titles are stored once.",
       left: { title: "TABLE · students", tag: "3 ROWS", type: "table", cols: ["sid", "name", "cid"], rows: [[10, "Asha", "C1", "hi"], [11, "Rohan", "C2", "hi"], [12, "Meera", "C1", "hi"]] },
       mid: { title: "TABLE · courses", tag: "LOOKUP", type: "table", cols: ["cid", "title"], rows: [["C1", "DSA", "hi"], ["C2", "DBMS", "hi"]] },
       right: { title: "JOIN QUERY", tag: "READY", type: "code", lines: ["SELECT s.name, c.title", "FROM students s", "INNER JOIN courses c ON s.cid = c.cid;"], hi: 2 },
      },
      {
       label: "Match keys",
       story: "For each student row, the engine looks up matching c.cid = s.cid: Asha (C1) → DSA, Rohan (C2) → DBMS, Meera (C1) → DSA.",
       left: { title: "students.cid → courses.cid", tag: "MATCHING", type: "flow", items: [["Asha (C1)", "= C1 (DSA)", "ok"], ["Rohan (C2)", "= C2 (DBMS)", "hi"], ["Meera (C1)", "= C1 (DSA)", "ok"]] },
       mid: { title: "SQL ENGINE", tag: "HASH JOIN", type: "code", lines: ["Hash table on courses(cid):", "  C1 -> { title: 'DSA' }", "  C2 -> { title: 'DBMS' }", "Probe with each student.cid"], hi: 3 },
       right: { title: "JOINED OUTPUT", tag: "3 ROWS", type: "app", url: "portal / enrollments", items: [{ title: "Asha", sub: "Enrolled via cid=C1", meta: "DSA" }, { title: "Rohan", sub: "Enrolled via cid=C2", meta: "DBMS" }, { title: "Meera", sub: "Enrolled via cid=C1", meta: "DSA" }] },
      },
     ],
    },
   ],
  },
  CSE205: {
   title: "Data Structures & Algorithms",
   lessons: [
    {
     id: "dsa-binary-search",
     name: "How Binary Search Halves the Array",
     subtitle: "Watch low, mid, and high boundaries collapse an array of 7 elements in just 3 checks.",
     topicName: "Binary search",
     steps: [
      {
       label: "Set bounds",
       story: "Array must be sorted. Initialize low=0 and high=6. We want to find target key = 23.",
       left: { title: "BINARY SEARCH CODE", tag: "INIT", type: "code", lines: ["int l = 0, r = n - 1;", "while (l <= r) {", "  int mid = l + (r - l) / 2;", "  if (a[mid] == 23) return mid;", "  if (a[mid] < 23) l = mid + 1;", "  else r = mid - 1;", "}"], hi: 0 },
       mid: { title: "SORTED ARRAY · a[0..6]", tag: "l=0, r=6", type: "table", cols: ["idx", "value", "role"], rows: [[0, 4, "low"], [1, 9, ""], [2, 16, ""], [3, 23, "mid?"], [4, 31, ""], [5, 42, ""], [6, 56, "high"]] },
       right: { title: "COMPLEXITY WATCH", tag: "O(log n)", type: "app", url: "search / state", items: [{ title: "Target key", sub: "Searching for 23", meta: "Comparisons: 0" }, { title: "Remaining elements", sub: "Indices [0..6]", meta: "7 items" }] },
      },
      {
       label: "Check mid",
       story: "mid = 0 + (6 - 0) / 2 = 3. Read a[3] = 23. Since 23 == 23, search terminates immediately at comparison 1!",
       left: { title: "BINARY SEARCH CODE", tag: "HIT!", type: "code", lines: ["int l = 0, r = n - 1;", "while (l <= r) {", "  int mid = l + (r - l) / 2;", "  if (a[mid] == 23) return mid;", "  if (a[mid] < 23) l = mid + 1;", "  else r = mid - 1;", "}"], hi: 3 },
       mid: { title: "ARRAY STATE", tag: "FOUND @ 3", type: "table", cols: ["idx", "value", "status"], rows: [[0, 4, "dim"], [1, 9, "dim"], [2, 16, "dim"], [3, 23, "ok"], [4, 31, "dim"], [5, 42, "dim"], [6, 56, "dim"]] },
       right: { title: "RESULT", tag: "RETURN 3", type: "app", url: "search / done", items: [{ title: "Found at index 3", sub: "Linear search needed 4 checks", meta: "1 comparison" }] },
      },
      {
       label: "Discard half",
       story: "What if target = 42 instead? Since a[3]=23 < 42, set l = mid + 1 = 4, instantly discarding all indices [0..3] in one step.",
       left: { title: "BINARY SEARCH CODE", tag: "SHIFT LEFT", type: "code", lines: ["  if (a[mid] < 42) {", "    l = mid + 1; // now l = 4", "  }"], hi: 1 },
       mid: { title: "REMAINING WINDOW · [4..6]", tag: "l=4, r=6", type: "table", cols: ["idx", "value", "window"], rows: [[2, 16, "dim"], [3, 23, "dim"], [4, 31, "hi"], [5, 42, "ok"], [6, 56, "hi"]] },
       right: { title: "NEXT MID = 5", tag: "a[5] == 42", type: "app", url: "search / halved", items: [{ title: "Discarded 4 items in 1 check", sub: "Next mid = (4+6)/2 = 5 finds 42", meta: "2 total checks" }] },
      },
     ],
    },
    {
     id: "dsa-stack-lifo",
     name: "How Stack Push & Pop Track Calls",
     subtitle: "Trace how PUSH places items onto TOP and POP removes the latest item first (LIFO).",
     topicName: "Push and pop",
     steps: [
      {
       label: "Push values",
       story: "push(10) and push(25) increment top from -1 → 0 → 1 and write values into contiguous stack slots.",
       left: { title: "C++ STACK CODE", tag: "PUSH", type: "code", lines: ["top = -1;", "st[++top] = 10;", "st[++top] = 25;", "int x = st[top--];"], hi: 2 },
       mid: { title: "STACK MEMORY", tag: "top = 1", type: "flow", items: [["Slot [1] (TOP)", "25", "hi"], ["Slot [0]", "10", "ok"]] },
       right: { title: "OUTPUT / STATE", tag: "SIZE 2", type: "app", url: "stack / lifo", items: [{ title: "Top element", sub: "Last in is accessible first", meta: "25" }] },
      },
      {
       label: "Pop top",
       story: "pop() reads st[1] (25) and decrements top from 1 back down to 0, leaving 10 as the new TOP.",
       left: { title: "C++ STACK CODE", tag: "POP", type: "code", lines: ["top = -1;", "st[++top] = 10;", "st[++top] = 25;", "int x = st[top--]; // returns 25"], hi: 3 },
       mid: { title: "STACK MEMORY", tag: "top = 0", type: "flow", items: [["Slot [1]", "(free / popped 25)", ""], ["Slot [0] (TOP)", "10", "ok"]] },
       right: { title: "POPPED VALUE", tag: "O(1) TIME", type: "app", url: "stack / popped", items: [{ title: "x = 25", sub: "New TOP is st[0] = 10", meta: "Size: 1" }] },
      },
     ],
    },
   ],
  },
  CSE202: {
   title: "Object Oriented Programming",
   lessons: [
    {
     id: "cpp-virtual",
     name: "How Virtual Functions Resolve at Runtime",
     subtitle: "See why a Base* pointer calls Derived::draw() instead of Base::draw() using the vtable.",
     topicName: "Virtual functions",
     steps: [
      {
       label: "Create Circle",
       story: "Circle inherits Shape. Because draw() is virtual, the compiler stores a hidden vptr inside Circle pointing to Circle's vtable.",
       left: { title: "C++ CLASSES", tag: "VTABLE READY", type: "code", lines: ["struct Shape { virtual void draw(); };", "struct Circle : Shape { void draw() override; };", "Shape* s = new Circle();", "s->draw();"], hi: 2 },
       mid: { title: "OBJECT MEMORY", tag: "HEAP OBJECT", type: "flow", items: [["s pointer (Stack)", "0x6000 (Heap Circle)", "hi"], ["Circle.vptr", "points to Circle_vtable", "ok"], ["Circle_vtable[0]", "&Circle::draw", "ok"]] },
       right: { title: "STATIC TYPE VS DYNAMIC", tag: "LATE BINDING", type: "app", url: "runtime / dispatch", items: [{ title: "Pointer type: Shape*", sub: "Actual object: Circle", meta: "virtual = true" }] },
      },
      {
       label: "vptr lookup",
       story: "When s->draw() executes, C++ follows s->vptr to Circle's vtable and invokes Circle::draw() instead of Shape::draw().",
       left: { title: "C++ DISPATCH", tag: "CALL", type: "code", lines: ["struct Shape { virtual void draw(); };", "struct Circle : Shape { void draw() override; };", "Shape* s = new Circle();", "s->draw(); // calls *(s->vptr[0])"], hi: 3 },
       mid: { title: "CALL TRACE", tag: "RESOLVED", type: "flow", items: [["1. Read s->vptr", "Circle_vtable", "hi"], ["2. Fetch slot 0", "Circle::draw()", "hi"], ["3. Execute", "Draws circle", "ok"]] },
       right: { title: "CONSOLE OUTPUT", tag: "POLYMORPHISM", type: "app", url: "stdout", items: [{ title: "Output: Drawing Circle", sub: "Achieved runtime polymorphism", meta: "C++ OOP" }] },
      },
     ],
    },
   ],
  },
  CSE310: {
   title: "Programming in Java",
   lessons: [
    {
     id: "java-jvm",
     name: "How Java Executes Bytecode on Stack & Heap",
     subtitle: "Follow javac → bytecode → JVM Stack frames + Heap object references step by step.",
     topicName: "JVM, JRE and JDK Architecture",
     steps: [
      {
       label: "Compile .class",
       story: "javac compiles Main.java into platform-independent bytecode inside Main.class before JVM execution begins.",
       left: { title: "JAVA SOURCE", tag: "Main.java", type: "code", lines: ["class Student { String name; }", "public class Main {", "  public static void main(String[] a) {", "    Student st = new Student();", "    st.name = \"Asha\";", "  }", "}"], hi: 0 },
       mid: { title: "BUILD PIPELINE", tag: "JAVAC -> JVM", type: "flow", items: [["1. Main.java", "Human source code", "ok"], ["2. javac compiler", "Emits bytecode (.class)", "hi"], ["3. ClassLoader", "Loads bytecode into JVM", ""]] },
       right: { title: "BYTECODE", tag: "WORA", type: "app", url: "jvm / classloader", items: [{ title: "Portable .class bytes", sub: "Runs identically on Windows, Mac, Linux", meta: "JVM" }] },
      },
      {
       label: "Stack vs Heap",
       story: "new Student() allocates the object on the Heap; local variable st on the Stack holds only the reference (memory link) to it.",
       left: { title: "EXECUTION LINE", tag: "NEW OBJECT", type: "code", lines: ["Student st = new Student();", "st.name = \"Asha\";", "System.out.println(st.name);"], hi: 1 },
       mid: { title: "JVM MEMORY", tag: "STACK -> HEAP", type: "flow", items: [["Stack · main() frame", "st = @Heap#402", "hi"], ["Heap · #402 Student", "name: \"Asha\"", "ok"]] },
       right: { title: "CONSOLE OUTPUT", tag: "EXECUTED", type: "app", url: "System.out", items: [{ title: "Asha", sub: "Garbage Collector frees #402 when unreferenced", meta: "Exit 0" }] },
      },
     ],
    },
   ],
  },
  CSE326: {
   title: "Internet Programming",
   lessons: [
    {
     id: "web-dom-flow",
     name: "How HTML, CSS & JS Render & Update UI",
     subtitle: "Watch HTML become DOM nodes, CSS attach layout rules, and a JS click handler mutate the DOM.",
     topicName: "DOM Manipulation and Events",
     steps: [
      {
       label: "Parse DOM + CSS",
       story: "The browser parses HTML into a DOM tree, computes CSS styles onto each node, and paints pixels to the viewport.",
       left: { title: "HTML + JS", tag: "LOADED", type: "code", lines: ["<button id=\"like\">Like (0)</button>", "<script>", "let count = 0;", "btn.onclick = () => btn.textContent = `Like (${++count})`;", "</script>"], hi: 0 },
       mid: { title: "BROWSER PIPELINE", tag: "RENDER TREE", type: "flow", items: [["HTML Parser", "<button#like> DOM node", "ok"], ["CSSOM + Layout", "Button box 120×40px", "ok"], ["Paint", "Drawn on screen", "hi"]] },
       right: { title: "VIEWPORT PREVIEW", tag: "IDLE", type: "app", url: "localhost:3000/page.html", items: [{ title: "[ Like (0) ]", sub: "Event listener attached to click", meta: "count = 0" }] },
      },
      {
       label: "Click triggers JS",
       story: "Clicking the button fires the JS callback, increments count to 1, and triggers a targeted repaint of only the button text.",
       left: { title: "EVENT CALLBACK", tag: "FIRED", type: "code", lines: ["let count = 0;", "btn.onclick = () => {", "  count++; // now 1", "  btn.textContent = `Like (${count})`;", "};"], hi: 3 },
       mid: { title: "DOM MUTATION", tag: "REPAINT", type: "flow", items: [["1. Click event", "Target: button#like", "hi"], ["2. State update", "count: 0 -> 1", "hi"], ["3. Update DOM text", "No full page reload!", "ok"]] },
       right: { title: "VIEWPORT PREVIEW", tag: "UPDATED", type: "app", url: "localhost:3000/page.html", items: [{ title: "[ Like (1) ]", sub: "Updated dynamically via DOM API", meta: "count = 1" }] },
      },
     ],
    },
   ],
  },
  INT108: {
   title: "Python Programming",
   lessons: [
    {
     id: "py-refs",
     name: "How Python Variables & List Aliasing Work",
     subtitle: "Understand why b = a shares the same list object while b = a.copy() isolates changes.",
     topicName: "Lists, Mutability and Aliasing",
     steps: [
      {
       label: "Alias vs Copy",
       story: "In Python, assignment binds names to existing objects. Doing b = a makes BOTH names point to the same heap list!",
       left: { title: "PYTHON SCRIPT", tag: "ALIASING", type: "code", lines: ["a = [10, 20]", "b = a         # points to SAME list", "c = a.copy()  # NEW separate list", "b.append(30)", "print(a, c)"], hi: 1 },
       mid: { title: "NAMESPACE -> OBJECTS", tag: "SHARED", type: "flow", items: [["name: a", "-> PyList #1 [10, 20]", "hi"], ["name: b", "-> PyList #1 [10, 20]", "hi"], ["name: c", "-> PyList #2 [10, 20]", "ok"]] },
       right: { title: "IDENTITY CHECK", tag: "id()", type: "app", url: "python3 / memory", items: [{ title: "a is b -> True", sub: "Both bind to PyList #1", meta: "Aliased!" }, { title: "a is c -> False", sub: "c points to independent copy #2", meta: "Safe" }] },
      },
      {
       label: "Mutate list",
       story: "b.append(30) mutates PyList #1 in place—so printing a ALSO shows 30, while copied list c remains [10, 20].",
       left: { title: "PYTHON SCRIPT", tag: "OUTPUT", type: "code", lines: ["a = [10, 20]", "b = a", "c = a.copy()", "b.append(30)", "print(a, c)"], hi: 4 },
       mid: { title: "HEAP OBJECTS AFTER APPEND", tag: "MUTATED #1", type: "flow", items: [["PyList #1 (a & b)", "[10, 20, 30]", "hi"], ["PyList #2 (c)", "[10, 20]", "ok"]] },
       right: { title: "STDOUT", tag: "RESULT", type: "app", url: "python3 / terminal", items: [{ title: "[10, 20, 30]  [10, 20]", sub: "Use .copy() or slicing a[:] to avoid unintended mutation", meta: "Done" }] },
      },
     ],
    },
   ],
  },
  CSE101: {
   title: "Computer Programming",
   lessons: [
    {
     id: "c-pointers",
     name: "How Pointers & Memory Addresses Work in C",
     subtitle: "See x in RAM at 0x100, p storing &x (0x100), and *p modifying x indirectly.",
     topicName: "Pointer Basics and Address Operator",
     steps: [
      {
       label: "Store address",
       story: "int x = 10 allocates 4 bytes at RAM address 0x100. Then int *p = &x stores the address 0x100 inside pointer p.",
       left: { title: "C PROGRAM", tag: "ADDRESS &", type: "code", lines: ["int x = 10;", "int *p = &x;", "*p = 42;", "printf(\"%d\", x);"], hi: 1 },
       mid: { title: "RAM MAP", tag: "BYTES", type: "table", cols: ["var", "addr", "value"], rows: [["x", "0x100", "10", "ok"], ["p", "0x108", "0x100 (&x)", "hi"]] },
       right: { title: "DEREFERENCE", tag: "LINKED", type: "app", url: "c / stack memory", items: [{ title: "p holds 0x100", sub: "Reads address of x using &x", meta: "ptr" }, { title: "*p resolves to x", sub: "Follows 0x100 -> reads 10", meta: "10" }] },
      },
      {
       label: "Dereference *p",
       story: "*p = 42 means 'go to the address stored inside p (0x100) and overwrite it with 42'. Therefore x becomes 42!",
       left: { title: "C PROGRAM", tag: "WRITE *p", type: "code", lines: ["int x = 10;", "int *p = &x;", "*p = 42;", "printf(\"%d\", x);"], hi: 2 },
       mid: { title: "RAM MAP", tag: "UPDATED 0x100", type: "table", cols: ["var", "addr", "value"], rows: [["x", "0x100", "42", "hi"], ["p", "0x108", "0x100", "ok"]] },
       right: { title: "PRINTF OUTPUT", tag: "42", type: "app", url: "stdout", items: [{ title: "Output: 42", sub: "x was modified indirectly through pointer p", meta: "Exit 0" }] },
      },
     ],
    },
   ],
  },
 };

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
  const codes = Object.keys(COURSES);
  let activeCourse = COURSES[targetCode] ? targetCode : (typeof activeSubjectCode !== "undefined" && COURSES[activeSubjectCode] ? activeSubjectCode : "INT306");
  let lessonIdx = 0;
  let stepIdx = 0;

  const paint = () => {
   const course = COURSES[activeCourse];
   const lesson = course.lessons[lessonIdx] || course.lessons[0];
   const step = lesson.steps[stepIdx] || lesson.steps[0];
   const contentEl = document.getElementById("content");
   if (!contentEl) return;

   const crumb = document.getElementById("crumb"), titleEl = document.getElementById("title"), descEl = document.getElementById("desc");
   if (crumb) crumb.textContent = activeCourse + " / INTERACTIVE WALKTHROUGH";
   if (titleEl) titleEl.textContent = "Step-by-Step Visual Explanations";
   if (descEl) descEl.textContent = "Watch inputs, internal state/memory, and final outputs update side by side across all 7 courses.";

   const subjectPills = codes.map((sc) => '<button type="button" class="wt-pill-btn ' + (sc === activeCourse ? "is-active" : "") + '" data-wt-course="' + sc + '">' + sc + " · " + esc(COURSES[sc].title) + "</button>").join("");
   const lessonPills = course.lessons.map((l, idx) => '<button type="button" class="wt-pill-btn ' + (idx === lessonIdx ? "is-active" : "") + '" data-wt-lesson="' + idx + '">' + (idx + 1) + ". " + esc(l.name) + "</button>").join("");
   const stepRail = lesson.steps.map((s, idx) => '<li><button type="button" class="wt-step-btn ' + (idx === stepIdx ? "is-on" : idx < stepIdx ? "is-past" : "") + '" data-wt-step="' + idx + '"><span class="wt-step-dot">' + (idx + 1) + "</span><span>" + esc(s.label) + "</span></button></li>").join("");

   contentEl.innerHTML =
    '<div class="wt-studio" id="wtStudioRoot">' +
     '<div class="wt-header-card">' +
      '<div class="wt-top-bar"><div><span class="video-eyebrow">LIVE CONCEPT EXPLAINER · ALL 7 COURSES</span><h2 style="margin:4px 0 2px;font-family:var(--font-display)">' + esc(lesson.name) + '</h2><p class="muted" style="margin:0;font-size:13px">' + esc(lesson.subtitle) + "</p></div>" +
      '<button type="button" class="primary" id="wtOpenSyllabusTopic">Practice in ' + esc(activeCourse) + " →</button></div>" +
      '<div class="wt-subject-pills" aria-label="Choose course">' + subjectPills + "</div>" +
      '<div class="wt-lesson-pills" aria-label="Choose walkthrough">' + lessonPills + "</div>" +
     "</div>" +
     '<div class="wt-stage-card">' +
      '<div class="wt-rail-bar"><ul class="wt-steps-rail">' + stepRail + '</ul><div class="wt-controls"><button type="button" id="wtPrev"' + (stepIdx <= 0 ? " disabled" : "") + ">← Prev</button><button type=\"button\" class=\"primary\" id=\"wtPlay\">" + (playTimer ? "⏸ Pause" : "▶ Auto-Play") + '</button><button type="button" id="wtNext"' + (stepIdx >= lesson.steps.length - 1 ? " disabled" : "") + '>Next →</button><button type="button" id="wtReset">↻ Reset</button></div></div>' +
      '<div class="wt-story-banner"><small>STEP ' + (stepIdx + 1) + " OF " + lesson.steps.length + " · " + esc(step.label) + "</small><p>" + esc(step.story) + "</p></div>" +
      '<div class="wt-tri-grid">' + renderPane(step.left) + renderPane(step.mid) + renderPane(step.right) + "</div>" +
      '<div class="wt-footer-links"><small class="muted">Inspired by synchronized 3-pane execution tracing — click any step pill above or press Auto-Play.</small><span class="video-count">' + esc(activeCourse) + " · " + (stepIdx + 1) + "/" + lesson.steps.length + "</span></div>" +
     "</div>" +
    "</div>";

   contentEl.querySelectorAll("[data-wt-course]").forEach((b) =>
    b.addEventListener("click", () => {
     stopPlay();
     activeCourse = b.dataset.wtCourse;
     lessonIdx = 0;
     stepIdx = 0;
     paint();
    })
   );
   contentEl.querySelectorAll("[data-wt-lesson]").forEach((b) =>
    b.addEventListener("click", () => {
     stopPlay();
     lessonIdx = Number(b.dataset.wtLesson) || 0;
     stepIdx = 0;
     paint();
    })
   );
   contentEl.querySelectorAll("[data-wt-step]").forEach((b) =>
    b.addEventListener("click", () => {
     stopPlay();
     stepIdx = Number(b.dataset.wtStep) || 0;
     paint();
    })
   );
   contentEl.querySelector("#wtPrev")?.addEventListener("click", () => {
    stopPlay();
    if (stepIdx > 0) { stepIdx--; paint(); }
   });
   contentEl.querySelector("#wtNext")?.addEventListener("click", () => {
    stopPlay();
    if (stepIdx < lesson.steps.length - 1) { stepIdx++; paint(); }
   });
   contentEl.querySelector("#wtReset")?.addEventListener("click", () => {
    stopPlay();
    stepIdx = 0;
    paint();
   });
   contentEl.querySelector("#wtPlay")?.addEventListener("click", () => {
    if (playTimer) { stopPlay(); paint(); return; }
    if (stepIdx >= lesson.steps.length - 1) stepIdx = 0;
    paint();
    playTimer = setInterval(() => {
     if (stepIdx < lesson.steps.length - 1) {
      stepIdx++;
      paint();
     } else {
      stopPlay();
      paint();
     }
    }, 1800);
   });
   contentEl.querySelector("#wtOpenSyllabusTopic")?.addEventListener("click", () => {
    stopPlay();
    if (typeof switchSubject === "function" && activeCourse !== activeSubjectCode) switchSubject(activeCourse);
    const idx = Array.isArray(topics) ? topics.findIndex((t) => t.name.toLowerCase().includes(lesson.topicName.toLowerCase())) : -1;
    if (typeof window.__tracelabOpenTopicIndex === "function") {
     window.__tracelabOpenTopicIndex(idx >= 0 ? idx : 0, "Visualize");
    }
   });
  };

  paint();
 }

 window.TraceLabWalkthrough = {
  COURSES,
  open: openStudio,
  stop: stopPlay,
 };
})();
