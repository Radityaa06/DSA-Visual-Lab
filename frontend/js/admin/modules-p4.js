// TraceLab Super Admin Studio · Phase 4: Visualizers, Exams, Compiler & AI, Daily Learning & Prompt Vault
(() => {
  "use strict";
  const Admin = window.TraceLabAdmin;
  if (!Admin) return;

  // ========================================================================
  // MODULE 06: VISUALIZER & LAB MANAGER
  // ========================================================================
  Admin.registerModule("visualizers", async (host, ctx) => {
    const canWrite = ctx.hasPerm("visualizers:edit");
    const vState = { subjectCode: "CSE205", topicKey: "0-13", topicTitle: "Bubble sort", configuredMap: new Map() };

    async function loadAndRender() {
      const [vizResp, curResp] = await Promise.all([
        ctx.api("/api/v1/admin/visualizers"),
        ctx.api(`/api/v1/admin/notes/topics?course=${encodeURIComponent(vState.subjectCode)}&limit=150`),
      ]);
      vState.configuredMap = new Map();
      (vizResp.visualizers || []).forEach((v) => vState.configuredMap.set(`${v.subjectCode}::${v.topicKey}`, v));

      const topics = curResp.items || [];
      if (!topics.some((t) => t.topicKey === vState.topicKey) && topics.length) {
        vState.topicKey = topics[0].topicKey;
        vState.topicTitle = topics[0].title;
      } else {
        const curT = topics.find((t) => t.topicKey === vState.topicKey);
        if (curT) vState.topicTitle = curT.title;
      }

      const activeCfg = vState.configuredMap.get(`${vState.subjectCode}::${vState.topicKey}`) || {
        subjectCode: vState.subjectCode,
        topicKey: vState.topicKey,
        title: vState.topicTitle + " Interactive Visualizer",
        description: "Declarative visualization guide and playback defaults for students.",
        instructions: "Use Step, Play/Pause, and custom array inputs to trace complexity in real time.",
        exampleInputs: ["5, 1, 4, 2, 8", "9, 7, 5, 3, 1"],
        defaultValues: { array: [5, 1, 4, 2, 8], speed: 1 },
        speedPresets: [0.5, 1, 1.5, 2],
        isEnabled: true,
        isVisible: true,
        status: "published"
      };
      const defaultArray = Array.isArray(activeCfg.defaultValues?.array)
        ? activeCfg.defaultValues.array.join(", ")
        : "5, 1, 4, 2, 8";
      const defaultSpeed = Number(activeCfg.defaultValues?.speed || 1);

      host.innerHTML = `
        <div class="ad-card" style="padding:12px 14px;margin-bottom:14px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;align-items:center">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <select class="ad-select" id="vzCourseSel" style="width:auto">
              ${["CSE205", "CSE202", "CSE310", "CSE326", "INT108", "INT306", "CSE101"].map((c) => `<option ${vState.subjectCode === c ? "selected" : ""}>${c}</option>`).join("")}
            </select>
            <select class="ad-select" id="vzTopicSel" style="min-width:260px">
              ${topics.map((t) => `<option value="${ctx.esc(t.topicKey)}" ${t.topicKey === vState.topicKey ? "selected" : ""}>[${ctx.esc(t.topicKey)}] ${ctx.esc(t.title)}${vState.configuredMap.has(`${vState.subjectCode}::${t.topicKey}`) ? " ★" : ""}</option>`).join("")}
            </select>
          </div>
          <span class="ad-badge is-blue">Safe Declarative Config · Algorithm Engines Protected</span>
        </div>

        <form id="vzForm" class="ad-grid-2">
          <div class="ad-card">
            <h3 style="margin-bottom:10px">Visualizer Metadata &amp; Controls</h3>
            <div style="display:flex;flex-direction:column;gap:10px">
              <div class="ad-field"><label>Visualizer Title</label><input class="ad-input" name="title" value="${ctx.esc(activeCfg.title)}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Description</label><textarea class="ad-textarea" name="description" rows="2" ${canWrite ? "" : "disabled"}>${ctx.esc(activeCfg.description)}</textarea></div>
              <div class="ad-field"><label>Student Instructions</label><textarea class="ad-textarea" name="instructions" rows="2" ${canWrite ? "" : "disabled"}>${ctx.esc(activeCfg.instructions)}</textarea></div>
              <div class="ad-grid-2">
                <div class="ad-field"><label>Playback Speed Presets</label><input class="ad-input" name="speedPresets" value="${ctx.esc((activeCfg.speedPresets || [0.5, 1, 1.5, 2]).join(", "))}" ${canWrite ? "" : "disabled"}></div>
                <div class="ad-field"><label>Publication Status</label>
                  <select class="ad-select" name="status" ${canWrite ? "" : "disabled"}><option value="published" ${activeCfg.status === "published" ? "selected" : ""}>Published</option><option value="draft" ${activeCfg.status === "draft" ? "selected" : ""}>Draft</option></select>
                </div>
              </div>
              <div style="display:flex;gap:16px;font-size:13px">
                <label><input type="checkbox" name="isEnabled" ${activeCfg.isEnabled !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Enable Interactive Visualizer</label>
                <label><input type="checkbox" name="isVisible" ${activeCfg.isVisible !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Visible in Topic Tabs</label>
              </div>
            </div>
          </div>

          <div class="ad-card">
            <h3 style="margin-bottom:10px">Examples &amp; Default Inputs</h3>
            <div style="display:flex;flex-direction:column;gap:10px">
              <div class="ad-field"><label>Example Input Presets (one per line)</label><textarea class="ad-textarea" name="exampleInputs" rows="3" ${canWrite ? "" : "disabled"}>${ctx.esc((activeCfg.exampleInputs || []).join("\n"))}</textarea></div>
              <div class="ad-field"><label>Default Numbers (comma separated)</label><input class="ad-input" name="defaultArray" value="${ctx.esc(defaultArray)}" ${canWrite ? "" : "disabled"}><small>Use 2–12 whole numbers.</small></div>
              <div class="ad-field"><label>Default Playback Speed</label><input class="ad-input" name="defaultSpeed" type="number" min="0.1" max="4" step="0.1" value="${ctx.esc(defaultSpeed)}" ${canWrite ? "" : "disabled"}></div>
              ${canWrite ? `<button type="submit" class="ad-btn is-primary">Save Visualizer Config</button>` : ""}
            </div>
          </div>
        </form>
      `;

      host.querySelector("#vzCourseSel")?.addEventListener("change", (e) => { vState.subjectCode = e.target.value; vState.topicKey = ""; loadAndRender(); });
      host.querySelector("#vzTopicSel")?.addEventListener("change", (e) => { vState.topicKey = e.target.value; loadAndRender(); });
      host.querySelector("#vzForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const arrayParts = String(fd.get("defaultArray") || "").split(",").map((value) => value.trim());
        const defaultArray = arrayParts.map(Number);
        const speedParts = String(fd.get("speedPresets") || "0.5,1,1.5,2").split(",").map((value) => Number(value.trim()));
        const defaultSpeed = Number(fd.get("defaultSpeed"));
        if (
          arrayParts.length < 2 ||
          arrayParts.length > 12 ||
          arrayParts.some((value, index) => !value || !Number.isSafeInteger(defaultArray[index]))
        ) {
          ctx.toast("Default numbers must contain 2–12 whole numbers.", "error");
          return;
        }
        if (
          !speedParts.length ||
          speedParts.some((value) => !Number.isFinite(value) || value <= 0 || value > 4)
        ) {
          ctx.toast("Playback speeds must be numbers greater than 0 and no greater than 4.", "error");
          return;
        }
        if (!Number.isFinite(defaultSpeed) || !speedParts.includes(defaultSpeed)) {
          ctx.toast("Choose a default speed included in the playback speed presets.", "error");
          return;
        }
        const defaultValues = {
          ...activeCfg.defaultValues,
          array: defaultArray,
          speed: defaultSpeed,
        };
        try {
          await ctx.api(`/api/v1/admin/visualizers/${encodeURIComponent(vState.subjectCode)}/${encodeURIComponent(vState.topicKey)}`, {
            method: "PUT",
            body: {
              title: fd.get("title"),
              description: fd.get("description"),
              instructions: fd.get("instructions"),
              exampleInputs: String(fd.get("exampleInputs") || "").split("\n").map((s) => s.trim()).filter(Boolean),
              defaultValues,
              speedPresets: speedParts,
              isEnabled: fd.get("isEnabled") === "on",
              isVisible: fd.get("isVisible") === "on",
              status: fd.get("status"),
            }
          });
          ctx.toast("Visualizer configuration saved & versioned.");
          await loadAndRender();
        } catch (error) {
          ctx.toast(error instanceof Error ? error.message : "Visualizer configuration could not be saved.", "error");
        }
      });
    }

    await loadAndRender();
  });

  // ========================================================================
  // MODULE 07: EXAM & ASSESSMENT MANAGER
  // ========================================================================
  Admin.registerModule("exams", async (host, ctx) => {
    const canWrite = ctx.hasPerm("exams:edit");
    let exState = { tab: "bank", subject: "ALL" };

    async function load() {
      const data = await ctx.api(`/api/v1/admin/exams/summary?subject=${encodeURIComponent(exState.subject)}`);
      const questions = data.questions || [];
      const examSets = data.examSets || [];
      const analytics = data.analytics || [];

      host.innerHTML = `
        <div class="ad-tabs">
          <button class="ad-tab ${exState.tab === "bank" ? "is-active" : ""}" data-ex-tab="bank">Question Bank (${questions.length})</button>
          <button class="ad-tab ${exState.tab === "sets" ? "is-active" : ""}" data-ex-tab="sets">Exam Sets &amp; Scheduling (${examSets.length})</button>
          <button class="ad-tab ${exState.tab === "io" ? "is-active" : ""}" data-ex-tab="io">Import / Export</button>
          <button class="ad-tab ${exState.tab === "analytics" ? "is-active" : ""}" data-ex-tab="analytics">Performance Analytics</button>
        </div>

        ${exState.tab === "bank" ? `
          <div class="ad-card">
            <div class="ad-toolbar" style="justify-content:space-between">
              <select class="ad-select" id="exSubjSel" style="width:auto">
                <option value="ALL">All Subjects</option>
                ${["CSE205", "CSE202", "CSE310", "CSE326", "INT108", "INT306", "CSE101"].map((c) => `<option ${exState.subject === c ? "selected" : ""}>${c}</option>`).join("")}
              </select>
              ${canWrite ? `<button class="ad-btn is-primary is-sm" id="exAddQBtn">+ New Question (MCQ / Descriptive)</button>` : ""}
            </div>
            <div class="ad-table-wrap">
              <table class="ad-table">
                <thead><tr><th>Subject</th><th>Type</th><th>Question</th><th>Marks</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  ${questions.map((q) => `
                    <tr>
                      <td><span class="ad-badge is-blue">${ctx.esc(q.subject_code)} · U${Number(q.unit_index || 0) + 1}</span></td>
                      <td><span class="ad-badge is-gray">${ctx.esc((q.question_type || "mcq").toUpperCase())}</span></td>
                      <td><strong>${ctx.esc(q.question)}</strong><div style="font-size:12px;color:var(--ad-muted)">${ctx.esc(q.explanation || "")}</div></td>
                      <td>${Number(q.points || 10)}</td>
                      <td><span class="ad-badge ${q.status === "draft" ? "is-amber" : "is-green"}">${ctx.esc(q.status || "published")}</span></td>
                      <td>
                        ${canWrite ? `
                          <div style="display:flex;gap:4px">
                            <button class="ad-btn is-sm" data-q-edit="${ctx.esc(q.id)}">Edit</button>
                            <button class="ad-btn is-sm is-danger" data-q-del="${ctx.esc(q.id)}">Delete</button>
                          </div>
                        ` : "—"}
                      </td>
                    </tr>
                  `).join("") || `<tr><td colspan="6" style="color:var(--ad-muted)">No questions found.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        ` : ""}

        ${exState.tab === "sets" ? `
          <div class="ad-card">
            <div class="ad-card-head">
              <h3>Mock Tests &amp; Practice Assessments</h3>
              ${canWrite ? `<button class="ad-btn is-primary is-sm" id="exNewSetBtn">+ Create Exam Set</button>` : ""}
            </div>
            <div class="ad-table-wrap" style="margin-top:12px">
              <table class="ad-table">
                <thead><tr><th>Title</th><th>Subject / Type</th><th>Duration &amp; Marks</th><th>Window</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  ${examSets.map((es) => `
                    <tr>
                      <td><strong>${ctx.esc(es.title)}</strong><div style="font-size:12px;color:var(--ad-muted)">${ctx.esc(es.description || "")}</div></td>
                      <td>${ctx.esc(es.subject_code)} · ${ctx.esc(es.exam_type)}</td>
                      <td>${es.duration_minutes}m · ${es.total_marks} marks${es.negative_marking ? ` (-${es.negative_marking})` : ""}</td>
                      <td style="font-size:12px">${es.scheduled_start ? ctx.esc(es.scheduled_start.slice(0, 10)) : "Always"} → ${es.scheduled_end ? ctx.esc(es.scheduled_end.slice(0, 10)) : "Open"}</td>
                      <td><span class="ad-badge ${es.status === "published" ? "is-green" : "is-amber"}">${ctx.esc(es.status)}</span></td>
                      <td>
                        ${canWrite ? `
                          <div style="display:flex;gap:4px">
                            <button class="ad-btn is-sm" data-es-toggle="${ctx.esc(es.id)}">${es.status === "published" ? "Set Draft" : "Publish"}</button>
                            <button class="ad-btn is-sm is-danger" data-es-del="${ctx.esc(es.id)}">Delete</button>
                          </div>
                        ` : "—"}
                      </td>
                    </tr>
                  `).join("") || `<tr><td colspan="6" style="color:var(--ad-muted)">No exam sets created yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        ` : ""}

        ${exState.tab === "io" ? `
          <div class="ad-grid-2">
            <div class="ad-card">
              <h3>Export Question Bank JSON</h3>
              <p style="font-size:13px;color:var(--ad-muted)">Download all filtered questions cleanly for backup or review.</p>
              <button class="ad-btn is-primary" id="exExportBtn">↓ Download Questions JSON (${questions.length})</button>
            </div>
            <div class="ad-card">
              <h3>Bulk Import Questions (JSON Array)</h3>
              <textarea class="ad-textarea" id="exImportJson" rows="6" style="font-family:var(--ad-mono);font-size:12px" placeholder='[{"subjectCode":"CSE205","unitIndex":0,"questionType":"mcq","question":"What is binary search complexity?","options":["O(1)","O(log n)","O(n)","O(n log n)"],"correctIndex":1,"explanation":"Halves search range each step.","points":10}]'></textarea>
              ${canWrite ? `<button class="ad-btn is-primary" id="exImportBtn" style="margin-top:8px">Import Validated Questions</button>` : ""}
            </div>
          </div>
        ` : ""}

        ${exState.tab === "analytics" ? `
          <div class="ad-card">
            <h3>Real Assessment Performance Breakdown</h3>
            <div class="ad-table-wrap" style="margin-top:10px">
              <table class="ad-table">
                <thead><tr><th>Subject</th><th>Total Attempts</th><th>Average Score %</th><th>Total XP Awarded</th></tr></thead>
                <tbody>
                  ${analytics.map((a) => `<tr><td><strong>${ctx.esc(a.subject_code)}</strong></td><td>${a.attempts}</td><td>${a.avgPct ?? 0}%</td><td>${a.totalPoints ?? 0}</td></tr>`).join("") || `<tr><td colspan="4" style="color:var(--ad-muted)">No quiz attempts recorded in D1 yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        ` : ""}
      `;

      host.querySelectorAll("[data-ex-tab]").forEach((b) => b.addEventListener("click", () => { exState.tab = b.dataset.exTab; load(); }));
      host.querySelector("#exSubjSel")?.addEventListener("change", (e) => { exState.subject = e.target.value; load(); });

      const openQuestionModal = (q = null) => {
        ctx.openModal(`
          <h3>${q ? "Edit Question" : "Create Question"}</h3>
          <form id="qModalForm" style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
            <div class="ad-grid-3">
              <div class="ad-field"><label>Subject</label><select class="ad-select" name="subjectCode">${["CSE205", "CSE202", "CSE310", "CSE326", "INT108", "INT306", "CSE101"].map((c) => `<option ${(q?.subject_code || "CSE205") === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
              <div class="ad-field"><label>Unit # (0-based)</label><input class="ad-input" type="number" name="unitIndex" value="${Number(q?.unit_index || 0)}"></div>
              <div class="ad-field"><label>Question Type</label><select class="ad-select" name="questionType"><option value="mcq" ${(q?.question_type || "mcq") === "mcq" ? "selected" : ""}>MCQ</option><option value="descriptive" ${q?.question_type === "descriptive" ? "selected" : ""}>Descriptive</option></select></div>
            </div>
            <div class="ad-field"><label>Question</label><textarea class="ad-textarea" name="question" rows="2" required>${ctx.esc(q?.question || "")}</textarea></div>
            <div class="ad-field"><label>MCQ Options (one per line)</label><textarea class="ad-textarea" name="options" rows="3">${ctx.esc((q?.options || ["Option A", "Option B", "Option C", "Option D"]).join("\n"))}</textarea></div>
            <div class="ad-grid-3">
              <div class="ad-field"><label>Correct Option Index (0-based)</label><input class="ad-input" type="number" name="correctIndex" value="${Number(q?.correct_index || 0)}"></div>
              <div class="ad-field"><label>Marks / XP</label><input class="ad-input" type="number" name="points" value="${Number(q?.points || 10)}"></div>
              <div class="ad-field"><label>Status</label><select class="ad-select" name="status"><option value="published" ${q?.status !== "draft" ? "selected" : ""}>Published</option><option value="draft" ${q?.status === "draft" ? "selected" : ""}>Draft</option></select></div>
            </div>
            <div class="ad-field"><label>Explanation / Model Answer</label><textarea class="ad-textarea" name="explanation" rows="2">${ctx.esc(q?.explanation || q?.sample_answer || "")}</textarea></div>
            <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCancel">Cancel</button><button type="submit" class="ad-btn is-primary">Save</button></div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#qModalForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = {
              subjectCode: fd.get("subjectCode"),
              unitIndex: Number(fd.get("unitIndex") || 0),
              questionType: fd.get("questionType"),
              question: fd.get("question"),
              options: String(fd.get("options") || "").split("\n").map((s) => s.trim()).filter(Boolean),
              correctIndex: Number(fd.get("correctIndex") || 0),
              points: Number(fd.get("points") || 10),
              status: fd.get("status"),
              explanation: fd.get("explanation"),
              sampleAnswer: fd.get("explanation")
            };
            if (q) await ctx.api(`/api/v1/admin/quizzes/${encodeURIComponent(q.id)}`, { method: "PATCH", body: payload });
            else await ctx.api("/api/v1/admin/quizzes", { method: "POST", body: payload });
            close();
            ctx.toast("Question saved.");
            await load();
          };
        });
      };

      host.querySelector("#exAddQBtn")?.addEventListener("click", () => openQuestionModal(null));
      host.querySelectorAll("[data-q-edit]").forEach((b) => b.addEventListener("click", () => openQuestionModal(questions.find((x) => x.id === b.dataset.qEdit))));
      host.querySelectorAll("[data-q-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!await ctx.confirmDialog({ title: "Delete Question?", message: "Delete this question permanently from D1?", confirmLabel: "Delete", danger: true })) return;
        await ctx.api(`/api/v1/admin/quizzes/${encodeURIComponent(b.dataset.qDel)}`, { method: "DELETE" });
        ctx.toast("Question deleted.");
        await load();
      }));

      host.querySelector("#exNewSetBtn")?.addEventListener("click", () => {
        ctx.openModal(`
          <h3>Create Exam / Practice Set</h3>
          <form id="esForm" style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
            <div class="ad-field"><label>Title</label><input class="ad-input" name="title" placeholder="CSE205 Mid-Term Mock #1" required></div>
            <div class="ad-grid-3">
              <div class="ad-field"><label>Subject</label><select class="ad-select" name="subjectCode"><option>ALL</option>${["CSE205", "CSE202", "CSE310", "CSE326", "INT108", "INT306", "CSE101"].map((c) => `<option>${c}</option>`).join("")}</select></div>
              <div class="ad-field"><label>Type</label><select class="ad-select" name="examType"><option value="mock">Mock Exam</option><option value="practice">Practice Test</option></select></div>
              <div class="ad-field"><label>Status</label><select class="ad-select" name="status"><option value="published">Published</option><option value="draft">Draft</option></select></div>
            </div>
            <div class="ad-grid-3">
              <div class="ad-field"><label>Duration (min)</label><input class="ad-input" type="number" name="durationMinutes" value="30"></div>
              <div class="ad-field"><label>Total Marks</label><input class="ad-input" type="number" name="totalMarks" value="50"></div>
              <div class="ad-field"><label>Neg. Marking</label><input class="ad-input" type="number" step="0.25" name="negativeMarking" value="0"></div>
            </div>
            <div class="ad-grid-2">
              <div class="ad-field"><label>Start Date (ISO optional)</label><input class="ad-input" type="date" name="scheduledStart"></div>
              <div class="ad-field"><label>End Date (ISO optional)</label><input class="ad-input" type="date" name="scheduledEnd"></div>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCancel">Cancel</button><button type="submit" class="ad-btn is-primary">Create Exam Set</button></div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#esForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            await ctx.api("/api/v1/admin/exam-sets", {
              method: "POST",
              body: {
                title: fd.get("title"),
                subjectCode: fd.get("subjectCode"),
                examType: fd.get("examType"),
                status: fd.get("status"),
                durationMinutes: Number(fd.get("durationMinutes") || 30),
                totalMarks: Number(fd.get("totalMarks") || 50),
                negativeMarking: Number(fd.get("negativeMarking") || 0),
                scheduledStart: fd.get("scheduledStart") || null,
                scheduledEnd: fd.get("scheduledEnd") || null,
              }
            });
            close();
            ctx.toast("Exam set created.");
            await load();
          };
        });
      });

      host.querySelectorAll("[data-es-toggle]").forEach((b) => b.addEventListener("click", async () => {
        const es = examSets.find((x) => x.id === b.dataset.esToggle);
        if (!es) return;
        await ctx.api(`/api/v1/admin/exam-sets/${encodeURIComponent(es.id)}`, { method: "PATCH", body: { status: es.status === "published" ? "draft" : "published" } });
        ctx.toast("Exam set status updated.");
        await load();
      }));

      host.querySelectorAll("[data-es-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!await ctx.confirmDialog({ title: "Delete Exam Set?", message: "Delete this exam set?", confirmLabel: "Delete", danger: true })) return;
        await ctx.api(`/api/v1/admin/exam-sets/${encodeURIComponent(b.dataset.esDel)}`, { method: "DELETE" });
        ctx.toast("Exam set deleted.");
        await load();
      }));

      host.querySelector("#exExportBtn")?.addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(questions, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `tracelab-questions-${exState.subject}.json`;
        a.click();
      });

      host.querySelector("#exImportBtn")?.addEventListener("click", async () => {
        try {
          const parsed = JSON.parse(host.querySelector("#exImportJson").value);
          const r = await ctx.api("/api/v1/admin/quizzes/import", { method: "POST", body: { questions: parsed } });
          ctx.toast(`Imported ${r.inserted} questions.`);
          exState.tab = "bank";
          await load();
        } catch (err) {
          ctx.toast("Import error: " + err.message, "error");
        }
      });
    }

    await load();
  });

  // ========================================================================
  // MODULE 08: COMPILER & AI MANAGER
  // ========================================================================
  Admin.registerModule("compiler-ai", async (host, ctx) => {
    const canWrite = ctx.hasPerm("compiler:edit");
    const data = await ctx.api("/api/v1/admin/compiler-ai");
    const cfg = JSON.parse(JSON.stringify(data.config));
    const sec = data.secretStatus || {};

    host.innerHTML = `
      <div class="ad-kpi-grid" style="margin-bottom:14px">
        <div class="ad-kpi"><span class="ad-kpi-label">Gemini API Secret</span><strong class="ad-kpi-val">${sec.geminiKeyConfigured ? "Configured (Server)" : "Fallback Mode"}</strong><small class="ad-kpi-sub">Stored only as Worker secret</small></div>
        <div class="ad-kpi"><span class="ad-kpi-label">Cloudflare Workers AI</span><strong class="ad-kpi-val">${sec.workersAiBound ? "Bound" : "Standby"}</strong></div>
        <div class="ad-kpi"><span class="ad-kpi-label">Usage Events Logged</span><strong class="ad-kpi-val">${(data.usageLogs || []).length}</strong></div>
      </div>

      <form id="caForm" class="ad-card" style="margin-bottom:14px">
        <div class="ad-card-head">
          <h3>Compiler &amp; AI Bot Configuration</h3>
          ${canWrite ? `<button type="submit" class="ad-btn is-primary is-sm">Save Configuration</button>` : ""}
        </div>
        <div class="ad-grid-3" style="gap:10px;margin-top:10px">
          <label style="display:flex;align-items:center;gap:8px;padding:10px;border:1px solid var(--ad-line);border-radius:10px"><input type="checkbox" name="compilerEnabled" ${cfg.compilerEnabled !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Enable Code Compiler</label>
          <label style="display:flex;align-items:center;gap:8px;padding:10px;border:1px solid var(--ad-line);border-radius:10px"><input type="checkbox" name="aiEnabled" ${cfg.aiEnabled !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Enable AI Bot Tutor</label>
          <div class="ad-field"><label>Requests / Hour Limit</label><input class="ad-input" type="number" name="rateLimitPerHour" value="${Number(cfg.rateLimitPerHour || 40)}" ${canWrite ? "" : "disabled"}></div>
        </div>
        <div class="ad-grid-2" style="gap:10px;margin-top:10px">
          <div class="ad-field"><label>Preferred Provider / Model</label>
            <select class="ad-select" name="preferredProvider" ${canWrite ? "" : "disabled"}>
              <option value="gemini-2.5-flash" ${cfg.preferredProvider === "gemini-2.5-flash" ? "selected" : ""}>Gemini 2.5 Flash (Secret)</option>
              <option value="cloudflare-workers-ai" ${cfg.preferredProvider === "cloudflare-workers-ai" ? "selected" : ""}>Cloudflare Workers AI</option>
              <option value="tracelab-built-in-analyzer" ${cfg.preferredProvider === "tracelab-built-in-analyzer" ? "selected" : ""}>Static Analyzer Only</option>
            </select>
          </div>
          <div class="ad-field"><label>AI Bot System Instructions</label><textarea class="ad-textarea" name="systemPromptPrefix" rows="2" ${canWrite ? "" : "disabled"}>${ctx.esc(cfg.systemPromptPrefix || "")}</textarea></div>
        </div>
        <h4 style="margin:14px 0 8px">Supported Languages &amp; Starter Templates</h4>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${(cfg.supportedLanguages || []).map((lang, idx) => `
            <div style="border:1px solid var(--ad-line);border-radius:10px;padding:10px;background:var(--ad-surface-2)">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                <strong>${ctx.esc(lang.label)} (${ctx.esc(lang.id)})</strong>
                <label style="font-size:12.5px"><input type="checkbox" name="lang_en_${idx}" ${lang.enabled !== false ? "checked" : ""} ${canWrite ? "" : "disabled"}> Enabled</label>
              </div>
              <textarea class="ad-textarea" rows="2" name="lang_code_${idx}" style="font-family:var(--ad-mono);font-size:12px" ${canWrite ? "" : "disabled"}>${ctx.esc(lang.starterCode || "")}</textarea>
            </div>
          `).join("")}
        </div>
      </form>

      <div class="ad-card">
        <h3>Recent Compiler &amp; AI Usage / Error Logs</h3>
        <div class="ad-table-wrap" style="margin-top:10px">
          <table class="ad-table">
            <thead><tr><th>Time</th><th>Action</th><th>Language</th><th>Provider</th><th>Status</th><th>Error</th></tr></thead>
            <tbody>
              ${(data.usageLogs || []).map((l) => `<tr><td style="font-size:12px">${ctx.esc((l.created_at || "").slice(0, 19).replace("T", " "))}</td><td>${ctx.esc(l.action_type)}</td><td>${ctx.esc(l.language || "—")}</td><td>${ctx.esc(l.provider || "—")}</td><td><span class="ad-badge ${l.status === "ok" ? "is-green" : "is-red"}">${ctx.esc(l.status)}</span></td><td style="font-size:12px;color:var(--ad-red)">${ctx.esc(l.error_message || "")}</td></tr>`).join("") || `<tr><td colspan="6" style="color:var(--ad-muted)">No compile/AI events logged yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    host.querySelector("#caForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      cfg.compilerEnabled = fd.get("compilerEnabled") === "on";
      cfg.aiEnabled = fd.get("aiEnabled") === "on";
      cfg.rateLimitPerHour = Number(fd.get("rateLimitPerHour") || 40);
      cfg.preferredProvider = fd.get("preferredProvider");
      cfg.systemPromptPrefix = fd.get("systemPromptPrefix");
      cfg.supportedLanguages.forEach((l, i) => {
        l.enabled = fd.get(`lang_en_${i}`) === "on";
        l.starterCode = fd.get(`lang_code_${i}`);
      });
      await ctx.api("/api/v1/admin/compiler-ai", { method: "PUT", body: { config: cfg } });
      ctx.toast("Compiler & AI configuration saved.");
    });
  });

  // ========================================================================
  // MODULE 09: DAILY LEARNING MANAGER
  // ========================================================================
  Admin.registerModule("daily-learning", async (host, ctx) => {
    const canWrite = ctx.hasPerm("daily:edit");
    let dlTab = "problems";

    async function load() {
      const data = await ctx.api("/api/v1/admin/daily-learning");
      host.innerHTML = `
        <div class="ad-tabs">
          <button class="ad-tab ${dlTab === "problems" ? "is-active" : ""}" data-dl-tab="problems">Daily Problems (${data.problems.length})</button>
          <button class="ad-tab ${dlTab === "submissions" ? "is-active" : ""}" data-dl-tab="submissions">Submissions (${data.submissions.length})</button>
          <button class="ad-tab ${dlTab === "gems" ? "is-active" : ""}" data-dl-tab="gems">Daily Gems (${data.gems.length})</button>
          <button class="ad-tab ${dlTab === "interview" ? "is-active" : ""}" data-dl-tab="interview">Interview Q&amp;A (${data.interviewQuestions.length})</button>
        </div>

        ${dlTab === "problems" ? `
          <div class="ad-grid-2">
            <div class="ad-card">
              <h3>Schedule / Publish Daily Problem</h3>
              <form id="dpForm" style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
                <div class="ad-grid-3">
                  <div class="ad-field"><label>Date</label><input class="ad-input" type="date" name="activeDate" value="${new Date().toISOString().slice(0, 10)}" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field"><label>Subject</label><input class="ad-input" name="subjectCode" value="CSE205" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field"><label>Difficulty</label><select class="ad-select" name="difficulty" ${canWrite ? "" : "disabled"}><option>Easy</option><option selected>Medium</option><option>Hard</option></select></div>
                </div>
                <div class="ad-field"><label>Problem Title</label><input class="ad-input" name="title" required ${canWrite ? "" : "disabled"}></div>
                <div class="ad-field"><label>Statement</label><textarea class="ad-textarea" name="statement" rows="3" required ${canWrite ? "" : "disabled"}></textarea></div>
                <div class="ad-field"><label>Starter Code</label><textarea class="ad-textarea" name="starterCode" rows="3" style="font-family:var(--ad-mono);font-size:12px" ${canWrite ? "" : "disabled"}></textarea></div>
                <div class="ad-grid-2">
                  <div class="ad-field"><label>Sample I/O</label><input class="ad-input" name="sampleIO" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field"><label>XP Reward</label><input class="ad-input" type="number" name="points" value="30" ${canWrite ? "" : "disabled"}></div>
                </div>
                ${canWrite ? `<button type="submit" class="ad-btn is-primary is-sm">Publish / Schedule Problem</button>` : ""}
              </form>
            </div>
            <div class="ad-card">
              <h3>Scheduled Problems</h3>
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
                ${data.problems.map((p) => `
                  <div style="padding:10px;border:1px solid var(--ad-line);border-radius:10px;display:flex;justify-content:space-between;align-items:center">
                    <div><span class="ad-badge is-blue">${ctx.esc(p.active_date)}</span> <strong>${ctx.esc(p.title)}</strong> <small style="color:var(--ad-muted)">(${ctx.esc(p.difficulty)} · ${p.points} XP)</small></div>
                    ${canWrite ? `<button class="ad-btn is-sm is-danger" data-del-dp="${ctx.esc(p.id)}">Delete</button>` : ""}
                  </div>
                `).join("") || `<p style="color:var(--ad-muted)">No daily problems scheduled yet.</p>`}
              </div>
            </div>
          </div>
        ` : ""}

        ${dlTab === "submissions" ? `
          <div class="ad-card">
            <h3>Student Daily Problem Submissions</h3>
            <div class="ad-table-wrap" style="margin-top:10px">
              <table class="ad-table">
                <thead><tr><th>Student</th><th>Problem ID</th><th>Language</th><th>Status</th><th>XP</th><th>Submitted</th></tr></thead>
                <tbody>
                  ${data.submissions.map((s) => `<tr><td>${ctx.esc(s.full_name || s.email || s.user_id)}</td><td>${ctx.esc(s.problem_id)}</td><td>${ctx.esc(s.language)}</td><td><span class="ad-badge is-green">${ctx.esc(s.status)}</span></td><td>${s.points_awarded}</td><td style="font-size:12px">${ctx.esc((s.submitted_at || "").slice(0, 16))}</td></tr>`).join("") || `<tr><td colspan="6" style="color:var(--ad-muted)">No submissions yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        ` : ""}

        ${dlTab === "gems" ? `
          <div class="ad-grid-2">
            <div class="ad-card">
              <h3>Schedule Daily Gem</h3>
              <form id="dgForm" style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
                <div class="ad-grid-3">
                  <div class="ad-field"><label>Date</label><input class="ad-input" type="date" name="activeDate" value="${new Date().toISOString().slice(0, 10)}" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field"><label>Category</label><input class="ad-input" name="category" value="Algorithm Insight" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field"><label>XP Reward</label><input class="ad-input" type="number" name="points" value="15" ${canWrite ? "" : "disabled"}></div>
                </div>
                <div class="ad-field"><label>Title</label><input class="ad-input" name="title" required ${canWrite ? "" : "disabled"}></div>
                <div class="ad-field"><label>Summary</label><textarea class="ad-textarea" name="summary" rows="3" required ${canWrite ? "" : "disabled"}></textarea></div>
                <div class="ad-field"><label>Code Snippet</label><textarea class="ad-textarea" name="codeSnippet" rows="3" style="font-family:var(--ad-mono);font-size:12px" ${canWrite ? "" : "disabled"}></textarea></div>
                ${canWrite ? `<button type="submit" class="ad-btn is-primary is-sm">Publish Daily Gem</button>` : ""}
              </form>
            </div>
            <div class="ad-card">
              <h3>Published Gems</h3>
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
                ${data.gems.map((g) => `
                  <div style="padding:10px;border:1px solid var(--ad-line);border-radius:10px;display:flex;justify-content:space-between;align-items:center">
                    <div><span class="ad-badge is-green">${ctx.esc(g.active_date)}</span> <strong>${ctx.esc(g.title)}</strong></div>
                    ${canWrite ? `<button class="ad-btn is-sm is-danger" data-del-dg="${ctx.esc(g.id)}">Delete</button>` : ""}
                  </div>
                `).join("") || `<p style="color:var(--ad-muted)">No gems yet.</p>`}
              </div>
            </div>
          </div>
        ` : ""}

        ${dlTab === "interview" ? `
          <div class="ad-grid-2">
            <div class="ad-card">
              <h3>Add Interview Question</h3>
              <form id="iqForm" style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
                <div class="ad-grid-2">
                  <div class="ad-field"><label>Subject</label><select class="ad-select" name="subjectCode">${["CSE205", "CSE202", "CSE310", "CSE326", "INT108", "INT306", "CSE101"].map((c) => `<option>${c}</option>`).join("")}</select></div>
                  <div class="ad-field"><label>Difficulty</label><select class="ad-select" name="difficulty"><option>Easy</option><option selected>Medium</option><option>Hard</option></select></div>
                </div>
                <div class="ad-field"><label>Question</label><textarea class="ad-textarea" name="question" rows="2" required></textarea></div>
                <div class="ad-field"><label>Structured Model Answer</label><textarea class="ad-textarea" name="answer" rows="3" required></textarea></div>
                <div class="ad-field"><label>Tags</label><input class="ad-input" name="tags" placeholder="arrays, hashing, amazon"></div>
                ${canWrite ? `<button type="submit" class="ad-btn is-primary is-sm">Publish Question</button>` : ""}
              </form>
            </div>
            <div class="ad-card">
              <h3>Interview Bank (${data.interviewQuestions.length})</h3>
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;max-height:420px;overflow:auto">
                ${data.interviewQuestions.map((iq) => `
                  <div style="padding:10px;border:1px solid var(--ad-line);border-radius:10px;display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
                    <div><span class="ad-badge is-blue">${ctx.esc(iq.subject_code)}</span> <span class="ad-badge is-gray">${ctx.esc(iq.difficulty)}</span> <strong style="display:block;margin-top:4px">${ctx.esc(iq.question)}</strong></div>
                    ${canWrite ? `<button class="ad-btn is-sm is-danger" data-del-iq="${ctx.esc(iq.id)}">Delete</button>` : ""}
                  </div>
                `).join("") || `<p style="color:var(--ad-muted)">No interview questions added yet.</p>`}
              </div>
            </div>
          </div>
        ` : ""}
      `;

      host.querySelectorAll("[data-dl-tab]").forEach((b) => b.addEventListener("click", () => { dlTab = b.dataset.dlTab; load(); }));
      host.querySelector("#dpForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        await ctx.api("/api/v1/admin/daily-problem", { method: "POST", body: { activeDate: fd.get("activeDate"), subjectCode: fd.get("subjectCode"), difficulty: fd.get("difficulty"), title: fd.get("title"), statement: fd.get("statement"), starterCode: fd.get("starterCode"), sampleIO: fd.get("sampleIO"), points: Number(fd.get("points") || 30) } });
        ctx.toast("Daily Problem scheduled.");
        await load();
      });
      host.querySelector("#dgForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        await ctx.api("/api/v1/admin/daily-gem", { method: "POST", body: { activeDate: fd.get("activeDate"), category: fd.get("category"), points: Number(fd.get("points") || 15), title: fd.get("title"), summary: fd.get("summary"), codeSnippet: fd.get("codeSnippet") } });
        ctx.toast("Daily Gem scheduled.");
        await load();
      });
      host.querySelector("#iqForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        await ctx.api("/api/v1/admin/interview-questions", { method: "POST", body: { subjectCode: fd.get("subjectCode"), difficulty: fd.get("difficulty"), question: fd.get("question"), answer: fd.get("answer"), tags: fd.get("tags") } });
        ctx.toast("Interview question published.");
        await load();
      });
      host.querySelectorAll("[data-del-dp]").forEach((b) => b.addEventListener("click", async () => { await ctx.api(`/api/v1/admin/daily-problem/${encodeURIComponent(b.dataset.delDp)}`, { method: "DELETE" }); ctx.toast("Deleted."); load(); }));
      host.querySelectorAll("[data-del-dg]").forEach((b) => b.addEventListener("click", async () => { await ctx.api(`/api/v1/admin/daily-gem/${encodeURIComponent(b.dataset.delDg)}`, { method: "DELETE" }); ctx.toast("Deleted."); load(); }));
      host.querySelectorAll("[data-del-iq]").forEach((b) => b.addEventListener("click", async () => { await ctx.api(`/api/v1/admin/interview-questions/${encodeURIComponent(b.dataset.delIq)}`, { method: "DELETE" }); ctx.toast("Deleted."); load(); }));
    }

    await load();
  });

  // ========================================================================
  // MODULE 10: PROMPT VAULT MANAGER
  // ========================================================================
  Admin.registerModule("prompt-vault", async (host, ctx) => {
    const canWrite = ctx.hasPerm("prompts:edit");
    let pvSearch = "";

    async function load() {
      const data = await ctx.api("/api/v1/admin/prompts");
      const list = (data.prompts || []).filter((p) => !pvSearch || (p.title + p.category + p.tags).toLowerCase().includes(pvSearch.toLowerCase()));

      host.innerHTML = `
        <div class="ad-card" style="margin-bottom:14px">
          <div class="ad-toolbar" style="justify-content:space-between">
            <input class="ad-input" id="pvSearch" placeholder="Search prompts, templates, tags…" value="${ctx.esc(pvSearch)}" style="min-width:240px">
            ${canWrite ? `<button class="ad-btn is-primary is-sm" id="pvNewBtn">+ Add Vault Entry</button>` : ""}
          </div>
          <div class="ad-table-wrap">
            <table class="ad-table">
              <thead><tr><th>Title</th><th>Kind &amp; Category</th><th>Subject</th><th>Featured</th><th>Actions</th></tr></thead>
              <tbody>
                ${list.map((p) => `
                  <tr>
                    <td><strong>${ctx.esc(p.title)}</strong><div style="font-size:12px;color:var(--ad-muted)">${ctx.esc(p.tags || "")}</div></td>
                    <td><span class="ad-badge is-gray">${ctx.esc(p.kind)}</span> · ${ctx.esc(p.category)}</td>
                    <td>${ctx.esc(p.subject_code)}</td>
                    <td>${Number(p.is_featured) === 1 ? `<span class="ad-badge is-amber">★ Featured</span>` : "Standard"}</td>
                    <td>
                      ${canWrite ? `
                        <div style="display:flex;gap:4px">
                          <button class="ad-btn is-sm" data-pv-edit="${ctx.esc(p.id)}">Edit</button>
                          <button class="ad-btn is-sm is-danger" data-pv-del="${ctx.esc(p.id)}">Delete</button>
                        </div>
                      ` : "—"}
                    </td>
                  </tr>
                `).join("") || `<tr><td colspan="5" style="color:var(--ad-muted)">No prompt vault entries found.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;

      host.querySelector("#pvSearch")?.addEventListener("input", (e) => { pvSearch = e.target.value; load(); });

      const openVaultModal = (p = null) => {
        ctx.openModal(`
          <h3>${p ? "Edit Vault Entry" : "New Vault Entry"}</h3>
          <form id="pvForm" style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
            <div class="ad-grid-3">
              <div class="ad-field"><label>Kind</label><select class="ad-select" name="kind"><option value="prompt" ${p?.kind === "prompt" ? "selected" : ""}>AI Prompt</option><option value="template" ${p?.kind === "template" ? "selected" : ""}>Code Template</option><option value="chatgpt-code" ${p?.kind === "chatgpt-code" ? "selected" : ""}>ChatGPT Snippet</option></select></div>
              <div class="ad-field"><label>Subject</label><select class="ad-select" name="subjectCode"><option>ALL</option>${["CSE205", "CSE202", "CSE310", "CSE326", "INT108", "INT306", "CSE101"].map((c) => `<option ${p?.subject_code === c ? "selected" : ""}>${c}</option>`).join("")}</select></div>
              <div class="ad-field"><label>Category</label><input class="ad-input" name="category" value="${ctx.esc(p?.category || "DSA & Coding")}"></div>
            </div>
            <div class="ad-field"><label>Title</label><input class="ad-input" name="title" value="${ctx.esc(p?.title || "")}" required></div>
            <div class="ad-field"><label>Description</label><input class="ad-input" name="description" value="${ctx.esc(p?.description || "")}"></div>
            <div class="ad-field"><label>Prompt / Code Content</label><textarea class="ad-textarea" name="content" rows="5" style="font-family:var(--ad-mono);font-size:12px" required>${ctx.esc(p?.content || "")}</textarea></div>
            <div class="ad-grid-2">
              <div class="ad-field"><label>Tags</label><input class="ad-input" name="tags" value="${ctx.esc(p?.tags || "")}"></div>
              <label style="display:flex;align-items:center;gap:6px;margin-top:18px"><input type="checkbox" name="isFeatured" ${Number(p?.is_featured) === 1 ? "checked" : ""}> Feature at Top</label>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCancel">Cancel</button><button type="submit" class="ad-btn is-primary">Save</button></div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#pvForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = {
              kind: fd.get("kind"),
              subjectCode: fd.get("subjectCode"),
              category: fd.get("category"),
              title: fd.get("title"),
              description: fd.get("description"),
              content: fd.get("content"),
              tags: fd.get("tags"),
              isFeatured: fd.get("isFeatured") === "on",
            };
            if (p) await ctx.api(`/api/v1/admin/prompts/${encodeURIComponent(p.id)}`, { method: "PATCH", body: payload });
            else await ctx.api("/api/v1/admin/prompts", { method: "POST", body: payload });
            close();
            ctx.toast("Vault entry saved.");
            await load();
          };
        });
      };

      host.querySelector("#pvNewBtn")?.addEventListener("click", () => openVaultModal(null));
      host.querySelectorAll("[data-pv-edit]").forEach((b) => b.addEventListener("click", () => openVaultModal((data.prompts || []).find((x) => x.id === b.dataset.pvEdit))));
      host.querySelectorAll("[data-pv-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!await ctx.confirmDialog({ title: "Delete Prompt Entry?", message: "Remove this entry from D1?", confirmLabel: "Delete", danger: true })) return;
        await ctx.api(`/api/v1/admin/prompts/${encodeURIComponent(b.dataset.pvDel)}`, { method: "DELETE" });
        ctx.toast("Prompt deleted.");
        await load();
      }));
    }

    await load();
  });
})();
