// TraceLab Super Admin Studio · Phase 2: Course & Curriculum Manager + Universal Notes & Content Studio
(() => {
  "use strict";
  const Admin = window.TraceLabAdmin;
  if (!Admin) return;

  // Deep-link shared state so Curriculum can open a topic straight in Notes Studio
  window.__tlAdminNoteTarget = window.__tlAdminNoteTarget || null;

  // ========================================================================
  // MODULE 04: COURSE & CURRICULUM MANAGER
  // ========================================================================
  let curState = {
    search: "",
    semester: "all",
    includeArchived: false,
    selectedCourseCode: "CSE205",
    expandedUnitId: null,
  };

  Admin.registerModule("curriculum", async (host, ctx) => {
    const canWrite = ctx.hasPerm("curriculum:edit");

    async function loadAndRender() {
      const qs = new URLSearchParams();
      if (curState.search) qs.set("search", curState.search);
      if (curState.semester && curState.semester !== "all") qs.set("semester", curState.semester);
      if (curState.includeArchived) qs.set("includeArchived", "1");

      const data = await ctx.api("/api/v1/admin/curriculum?" + qs.toString());
      const courses = data.courses || [];
      let selected = courses.find((c) => c.subjectCode === curState.selectedCourseCode) || courses[0] || null;
      if (selected) curState.selectedCourseCode = selected.subjectCode;
      if (selected && (!curState.expandedUnitId || !(selected.units || []).some((u) => u.id === curState.expandedUnitId))) {
        curState.expandedUnitId = selected.units?.[0]?.id || null;
      }

      host.innerHTML = `
        <div class="ad-toolbar" style="justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:14px">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <input class="ad-input" id="curSearchInp" placeholder="Search courses, units, or topics…" value="${ctx.esc(curState.search)}" style="min-width:240px">
            <select class="ad-select" id="curSemSel" style="width:auto">
              <option value="all" ${curState.semester === "all" ? "selected" : ""}>All Semesters</option>
              <option value="sem-1" ${curState.semester === "sem-1" ? "selected" : ""}>Semester 1</option>
              <option value="sem-2" ${curState.semester === "sem-2" ? "selected" : ""}>Semester 2</option>
              <option value="sem-3" ${curState.semester === "sem-3" ? "selected" : ""}>Semester 3</option>
            </select>
            <label style="display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ad-muted);cursor:pointer">
              <input type="checkbox" id="curShowArch" ${curState.includeArchived ? "checked" : ""}> Show Archived
            </label>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${canWrite ? `<button class="ad-btn is-sm" id="curSafeSyncBtn" title="Safely import any missing topics from catalog without overwriting edits">↻ Safe Sync Static Catalog</button>` : ""}
            ${canWrite ? `<button class="ad-btn is-primary is-sm" id="curNewCourseBtn">+ New Course</button>` : ""}
          </div>
        </div>

        <div class="ad-kpi-grid" style="margin-bottom:16px">
          <div class="ad-kpi"><span class="ad-kpi-label">Courses Loaded</span><strong class="ad-kpi-val">${data.totalCourses || 0}</strong></div>
          <div class="ad-kpi"><span class="ad-kpi-label">Syllabus Units</span><strong class="ad-kpi-val">${data.totalUnits || 0}</strong></div>
          <div class="ad-kpi"><span class="ad-kpi-label">Topics Visible</span><strong class="ad-kpi-val">${data.totalTopics || 0}</strong></div>
        </div>

        <div style="display:grid;grid-template-columns:minmax(250px,310px) minmax(0,1fr);gap:16px;align-items:start" id="curSplitGrid">
          <div class="ad-card" style="padding:12px">
            <div style="font-weight:800;font-size:13px;color:var(--ad-muted);text-transform:uppercase;letter-spacing:.06em;margin-bottom:10px">Courses (${courses.length})</div>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${courses.map((c) => `
                <button type="button" class="ad-nav-btn ${selected?.id === c.id ? "is-active" : ""}" data-cur-pick="${ctx.esc(c.subjectCode)}"
                  style="padding:10px;border:1px solid ${selected?.id === c.id ? "var(--ad-accent)" : "var(--ad-line)"};display:block;text-align:left">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                    <strong style="font-size:13px">${ctx.esc(c.subjectCode)} · ${ctx.esc(c.semesterLabel)}</strong>
                    <span class="ad-badge ${c.isArchived ? "is-red" : c.status === "published" ? "is-green" : "is-amber"}">${c.isArchived ? "archived" : ctx.esc(c.status)}</span>
                  </div>
                  <div style="font-size:13.5px;font-weight:700;margin-top:3px;color:var(--ad-ink)">${ctx.esc(c.displayName)}</div>
                  <div style="font-size:12px;color:var(--ad-muted);margin-top:2px">${c.unitCount} units · ${c.topicCount} topics</div>
                </button>
              `).join("") || `<p style="color:var(--ad-muted);font-size:13px">No matching courses.</p>`}
            </div>
          </div>

          <div>
            ${selected ? renderCourseEditor(selected) : `<div class="ad-card"><p>Select a course to inspect or edit units and topics.</p></div>`}
          </div>
        </div>
      `;

      // Responsive fallback for narrow screens
      if (window.innerWidth < 920) {
        const g = document.getElementById("curSplitGrid");
        if (g) g.style.gridTemplateColumns = "1fr";
      }

      bindEvents(selected);
    }

    function renderCourseEditor(c) {
      return `
        <div class="ad-card" style="margin-bottom:14px">
          <div class="ad-card-head">
            <div>
              <span class="ad-badge is-blue">${ctx.esc(c.subjectCode)}</span>
              <h2 style="margin:6px 0 2px;font-size:19px">${ctx.esc(c.displayName)}</h2>
              <small style="color:var(--ad-muted)">${c.unitCount} units · ${c.topicCount} topics · Last updated ${(c.updatedAt || "").slice(0, 10)}</small>
            </div>
            ${canWrite ? `
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="ad-btn is-sm" id="curDupBtn">Duplicate</button>
                <button class="ad-btn is-sm" id="curLockBtn">${c.status === "published" ? "Lock course" : "Unlock course"}</button>
                <button class="ad-btn is-sm ${c.isArchived ? "is-primary" : "is-danger"}" id="curArchBtn">${c.isArchived ? "Restore to catalog" : "Remove from catalog"}</button>
              </div>
            ` : ""}
          </div>
          <form id="curCourseMetaForm" class="ad-grid-2" style="gap:10px;margin-top:10px">
            <div class="ad-field"><label>Course Title</label><input class="ad-input" name="title" value="${ctx.esc(c.displayName)}" ${canWrite ? "" : "disabled"} required></div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
              <div class="ad-field"><label>Semester</label>
                <select class="ad-select" name="semesterId" ${canWrite ? "" : "disabled"}>
                  <option value="sem-1" ${c.semesterId === "sem-1" ? "selected" : ""}>Sem 1</option>
                  <option value="sem-2" ${c.semesterId === "sem-2" ? "selected" : ""}>Sem 2</option>
                  <option value="sem-3" ${c.semesterId === "sem-3" ? "selected" : ""}>Sem 3</option>
                </select>
              </div>
              <div class="ad-field"><label>Short Tag</label><input class="ad-input" name="tag" value="${ctx.esc(c.tag)}" ${canWrite ? "" : "disabled"}></div>
              <div class="ad-field"><label>Student access</label>
                <select class="ad-select" name="status" ${canWrite ? "" : "disabled"}>
                  <option value="published" ${c.status === "published" ? "selected" : ""}>Unlocked · Visible to students</option>
                  <option value="draft" ${c.status === "draft" ? "selected" : ""}>Locked · Hidden from students</option>
                </select>
              </div>
            </div>
            <div class="ad-field" style="grid-column:1 / -1">
              <label>Course Description &amp; Accent Color</label>
              <div style="display:flex;gap:8px">
                <input class="ad-input" name="description" value="${ctx.esc(c.description || "")}" placeholder="Course summary shown on overview" style="flex:1" ${canWrite ? "" : "disabled"}>
                <input type="color" name="color" value="${ctx.esc(c.color || "#2563eb")}" style="width:46px;height:38px;border:1px solid var(--ad-line);border-radius:8px;padding:2px;background:var(--ad-surface)" ${canWrite ? "" : "disabled"}>
              </div>
            </div>
            ${canWrite ? `<div style="grid-column:1 / -1;display:flex;justify-content:flex-end"><button type="submit" class="ad-btn is-primary is-sm">Save Course Details</button></div>` : ""}
          </form>
        </div>

        <div class="ad-card">
          <div class="ad-card-head">
            <div>
              <h3>Syllabus Units &amp; Topics</h3>
              <small style="color:var(--ad-muted)">Manage unit hierarchy, reorder topics, set difficulty &amp; prerequisites, or jump to Notes Studio.</small>
            </div>
            ${canWrite ? `<button class="ad-btn is-primary is-sm" id="curAddUnitBtn">+ Add Unit</button>` : ""}
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
            ${(c.units || []).map((u, uIdx) => {
              const isOpen = curState.expandedUnitId === u.id;
              return `
                <div style="border:1px solid var(--ad-line);border-radius:12px;background:var(--ad-surface-2);overflow:hidden">
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:11px 14px;gap:8px;flex-wrap:wrap;cursor:pointer;background:var(--ad-surface)" data-unit-toggle="${ctx.esc(u.id)}">
                    <div style="display:flex;align-items:center;gap:8px;min-width:0">
                      <span class="ad-badge is-gray">${isOpen ? "▾" : "▸"} Unit ${uIdx + 1}</span>
                      <strong style="font-size:14px">${ctx.esc(u.title)}</strong>
                      <small style="color:var(--ad-muted)">(${u.topicCount} topics)</small>
                      ${u.status !== "published" ? `<span class="ad-badge is-amber">${ctx.esc(u.status)}</span>` : ""}
                    </div>
                    ${canWrite ? `
                      <div style="display:flex;gap:5px" onclick="event.stopPropagation()">
                        <button type="button" class="ad-btn is-sm" data-unit-move="${ctx.esc(u.id)}" data-dir="-1" title="Move unit up" ${uIdx === 0 ? "disabled" : ""}>↑</button>
                        <button type="button" class="ad-btn is-sm" data-unit-move="${ctx.esc(u.id)}" data-dir="1" title="Move unit down" ${uIdx === c.units.length - 1 ? "disabled" : ""}>↓</button>
                        <button type="button" class="ad-btn is-sm" data-unit-edit="${ctx.esc(u.id)}">Rename</button>
                        <button type="button" class="ad-btn is-sm is-danger" data-unit-del="${ctx.esc(u.id)}">Delete</button>
                      </div>
                    ` : ""}
                  </div>
                  ${isOpen ? `
                    <div style="padding:12px 14px;border-top:1px solid var(--ad-line)">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
                        <span style="font-size:12px;font-weight:700;color:var(--ad-muted)">TOPICS IN THIS UNIT</span>
                        ${canWrite ? `<button type="button" class="ad-btn is-primary is-sm" data-add-topic-unit="${ctx.esc(u.id)}">+ Add Topic</button>` : ""}
                      </div>
                      <div class="ad-table-wrap">
                        <table class="ad-table">
                          <thead><tr><th>#</th><th>Topic Title</th><th>Difficulty</th><th>Notes</th><th>Status</th><th>Actions</th></tr></thead>
                          <tbody>
                            ${(u.topics || []).map((t, tIdx) => `
                              <tr>
                                <td style="font-family:var(--ad-mono);font-size:12px">${uIdx + 1}.${tIdx + 1}</td>
                                <td><strong>${ctx.esc(t.title)}</strong>${t.prerequisites?.length ? `<div style="font-size:11.5px;color:var(--ad-muted)">Prereqs: ${ctx.esc(t.prerequisites.join(", "))}</div>` : ""}</td>
                                <td><span class="ad-badge is-gray">${ctx.esc(t.difficulty)}</span></td>
                                <td><span class="ad-badge ${t.noteStatus === "published" ? "is-green" : t.noteStatus === "unedited" ? "is-gray" : "is-amber"}">${ctx.esc(t.noteStatus)}</span></td>
                                <td><span class="ad-badge ${t.status === "published" ? "is-green" : "is-amber"}">${ctx.esc(t.status)}</span></td>
                                <td>
                                  <div style="display:flex;gap:4px;flex-wrap:wrap">
                                    <button type="button" class="ad-btn is-sm" data-open-notes="${ctx.esc(c.subjectCode)}|${ctx.esc(t.topicKey)}">Notes →</button>
                                    ${canWrite ? `
                                      <button type="button" class="ad-btn is-sm" data-topic-move="${ctx.esc(u.id)}|${ctx.esc(t.id)}" data-dir="-1" ${tIdx === 0 ? "disabled" : ""}>↑</button>
                                      <button type="button" class="ad-btn is-sm" data-topic-move="${ctx.esc(u.id)}|${ctx.esc(t.id)}" data-dir="1" ${tIdx === u.topics.length - 1 ? "disabled" : ""}>↓</button>
                                      <button type="button" class="ad-btn is-sm" data-topic-edit="${ctx.esc(t.id)}">Edit</button>
                                      <button type="button" class="ad-btn is-sm is-danger" data-topic-del="${ctx.esc(t.id)}">×</button>
                                    ` : ""}
                                  </div>
                                </td>
                              </tr>
                            `).join("") || `<tr><td colspan="6" style="color:var(--ad-muted)">No topics yet in this unit.</td></tr>`}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ` : ""}
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }

    function bindEvents(selected) {
      let timer = null;
      host.querySelector("#curSearchInp")?.addEventListener("input", (e) => {
        curState.search = e.target.value.trim();
        clearTimeout(timer);
        timer = setTimeout(loadAndRender, 260);
      });
      host.querySelector("#curSemSel")?.addEventListener("change", (e) => { curState.semester = e.target.value; loadAndRender(); });
      host.querySelector("#curShowArch")?.addEventListener("change", (e) => { curState.includeArchived = e.target.checked; loadAndRender(); });

      host.querySelectorAll("[data-cur-pick]").forEach((btn) => btn.addEventListener("click", () => {
        curState.selectedCourseCode = btn.dataset.curPick;
        curState.expandedUnitId = null;
        loadAndRender();
      }));

      host.querySelector("#curSafeSyncBtn")?.addEventListener("click", async () => {
        const res = await ctx.api("/api/v1/admin/curriculum/import", { method: "POST" });
        ctx.toast(`Safe sync complete: +${res.summary?.insertedCourses || 0} courses, +${res.summary?.insertedUnits || 0} units, +${res.summary?.insertedTopics || 0} topics.`);
        await loadAndRender();
      });

      host.querySelector("#curNewCourseBtn")?.addEventListener("click", () => {
        ctx.openModal(`
          <h3>Create New Course</h3>
          <form id="newCourseForm" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
            <div class="ad-grid-2">
              <div class="ad-field"><label>Subject Code</label><input class="ad-input" name="subjectCode" placeholder="e.g. CSE401" required></div>
              <div class="ad-field"><label>Semester</label>
                <select class="ad-select" name="semesterId"><option value="sem-1">Semester 1</option><option value="sem-2">Semester 2</option><option value="sem-3">Semester 3</option></select>
              </div>
            </div>
            <div class="ad-field"><label>Course Title</label><input class="ad-input" name="title" placeholder="Operating Systems & Concurrency" required></div>
            <div class="ad-grid-2">
              <div class="ad-field"><label>Short Tag</label><input class="ad-input" name="tag" placeholder="OS" required></div>
              <div class="ad-field"><label>Accent Color</label><input type="color" name="color" value="#2563eb" style="width:100%;height:38px;border:1px solid var(--ad-line);border-radius:8px"></div>
            </div>
            <div class="ad-field"><label>Description</label><textarea class="ad-textarea" name="description" rows="2"></textarea></div>
            <div style="display:flex;justify-content:flex-end;gap:8px">
              <button type="button" class="ad-btn" id="mCancel">Cancel</button>
              <button type="submit" class="ad-btn is-primary">Create Course</button>
            </div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#newCourseForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const semId = fd.get("semesterId");
            const r = await ctx.api("/api/v1/admin/courses", {
              method: "POST",
              body: {
                subjectCode: fd.get("subjectCode"),
                title: fd.get("title"),
                semesterId: semId,
                semesterLabel: semId.replace("sem-", "Sem "),
                tag: fd.get("tag"),
                color: fd.get("color"),
                description: fd.get("description")
              }
            });
            curState.selectedCourseCode = r.subjectCode;
            close();
            ctx.toast("Course created cleanly.");
            await loadAndRender();
          };
        });
      });

      if (!selected) return;

      host.querySelector("#curCourseMetaForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const semId = fd.get("semesterId");
        await ctx.api(`/api/v1/admin/courses/${encodeURIComponent(selected.id)}`, {
          method: "PATCH",
          body: {
            title: fd.get("title"),
            semesterId: semId,
            semesterLabel: semId.replace("sem-", "Sem "),
            tag: fd.get("tag"),
            status: fd.get("status"),
            description: fd.get("description"),
            color: fd.get("color"),
          }
        });
        ctx.toast("Course details saved.");
        await loadAndRender();
      });

      host.querySelector("#curLockBtn")?.addEventListener("click", async () => {
        const nextStatus = selected.status === "published" ? "draft" : "published";
        const locking = nextStatus === "draft";
        const ok = await ctx.confirmDialog({
          title: locking ? `Lock ${selected.subjectCode}?` : `Unlock ${selected.subjectCode}?`,
          message: locking ? "Students will no longer see or open this course. Its syllabus, notes, and progress records will be preserved." : "This course will become visible to students again.",
          confirmLabel: locking ? "Lock course" : "Unlock course",
          danger: locking
        });
        if (!ok) return;
        await ctx.api(`/api/v1/admin/courses/${encodeURIComponent(selected.id)}`, { method: "PATCH", body: { status: nextStatus } });
        ctx.toast(locking ? "Course locked. Existing data preserved." : "Course unlocked and visible.");
        await loadAndRender();
      });

      host.querySelector("#curArchBtn")?.addEventListener("click", async () => {
        const nextArch = !selected.isArchived;
        const ok = await ctx.confirmDialog({
          title: nextArch ? `Archive ${selected.subjectCode}?` : `Restore ${selected.subjectCode}?`,
          message: nextArch ? "Archived courses are hidden from students but all topics and notes remain safely stored." : "Restore course back to active list?",
          confirmLabel: nextArch ? "Archive Course" : "Restore Course",
          danger: nextArch
        });
        if (!ok) return;
        await ctx.api(`/api/v1/admin/courses/${encodeURIComponent(selected.id)}`, { method: "PATCH", body: { isArchived: nextArch } });
        ctx.toast(nextArch ? "Course archived." : "Course restored.");
        await loadAndRender();
      });

      host.querySelector("#curDupBtn")?.addEventListener("click", () => {
        ctx.openModal(`
          <h3>Duplicate Course (${ctx.esc(selected.subjectCode)})</h3>
          <form id="dupCourseForm" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
            <div class="ad-field"><label>New Subject Code</label><input class="ad-input" name="newCode" value="${ctx.esc(selected.subjectCode)}_V2" required></div>
            <div class="ad-field"><label>New Title</label><input class="ad-input" name="newTitle" value="${ctx.esc(selected.displayName)} (Draft Copy)" required></div>
            <div style="display:flex;justify-content:flex-end;gap:8px">
              <button type="button" class="ad-btn" id="mCancel">Cancel</button>
              <button type="submit" class="ad-btn is-primary">Duplicate</button>
            </div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#dupCourseForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const res = await ctx.api(`/api/v1/admin/courses/${encodeURIComponent(selected.id)}/duplicate`, {
              method: "POST",
              body: { newCode: fd.get("newCode"), newTitle: fd.get("newTitle") }
            });
            curState.selectedCourseCode = res.subjectCode;
            close();
            ctx.toast("Course duplicated as Draft.");
            await loadAndRender();
          };
        });
      });

      host.querySelectorAll("[data-unit-toggle]").forEach((el) => el.addEventListener("click", () => {
        curState.expandedUnitId = curState.expandedUnitId === el.dataset.unitToggle ? null : el.dataset.unitToggle;
        loadAndRender();
      }));

      host.querySelector("#curAddUnitBtn")?.addEventListener("click", () => {
        ctx.openModal(`
          <h3>Add Unit to ${ctx.esc(selected.subjectCode)}</h3>
          <form id="addUnitForm" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
            <div class="ad-field"><label>Unit Title</label><input class="ad-input" name="title" placeholder="Unit VII · Advanced Systems" required></div>
            <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCancel">Cancel</button><button type="submit" class="ad-btn is-primary">Create Unit</button></div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#addUnitForm").onsubmit = async (e) => {
            e.preventDefault();
            const r = await ctx.api("/api/v1/admin/units", { method: "POST", body: { courseId: selected.id, title: new FormData(e.target).get("title") } });
            curState.expandedUnitId = r.id;
            close();
            ctx.toast("Unit created.");
            await loadAndRender();
          };
        });
      });

      host.querySelectorAll("[data-unit-move]").forEach((btn) => btn.addEventListener("click", async () => {
        const list = (selected.units || []).map((u) => u.id);
        const i = list.indexOf(btn.dataset.unitMove);
        const j = i + Number(btn.dataset.dir);
        if (i < 0 || j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        await ctx.api("/api/v1/admin/curriculum/reorder", { method: "POST", body: { kind: "unit", parentId: selected.id, orderedIds: list } });
        ctx.toast("Units reordered.");
        await loadAndRender();
      }));

      host.querySelectorAll("[data-unit-edit]").forEach((btn) => btn.addEventListener("click", () => {
        const u = (selected.units || []).find((x) => x.id === btn.dataset.unitEdit);
        if (!u) return;
        ctx.openModal(`
          <h3>Edit Unit</h3>
          <form id="editUnitForm" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
            <div class="ad-field"><label>Unit Title</label><input class="ad-input" name="title" value="${ctx.esc(u.title)}" required></div>
            <div class="ad-field"><label>Status</label>
              <select class="ad-select" name="status"><option value="published" ${u.status === "published" ? "selected" : ""}>Published</option><option value="draft" ${u.status === "draft" ? "selected" : ""}>Draft</option></select>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCancel">Cancel</button><button type="submit" class="ad-btn is-primary">Save</button></div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#editUnitForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            await ctx.api(`/api/v1/admin/units/${encodeURIComponent(u.id)}`, { method: "PATCH", body: { title: fd.get("title"), status: fd.get("status") } });
            close();
            ctx.toast("Unit updated.");
            await loadAndRender();
          };
        });
      }));

      host.querySelectorAll("[data-unit-del]").forEach((btn) => btn.addEventListener("click", async () => {
        const u = (selected.units || []).find((x) => x.id === btn.dataset.unitDel);
        if (!u) return;
        const ok = await ctx.confirmDialog({ title: "Delete Unit?", message: `Delete "${u.title}" and its ${u.topicCount} topic entries?`, confirmLabel: "Delete Unit", danger: true });
        if (!ok) return;
        await ctx.api(`/api/v1/admin/units/${encodeURIComponent(u.id)}`, { method: "DELETE" });
        ctx.toast("Unit deleted.");
        await loadAndRender();
      }));

      host.querySelectorAll("[data-add-topic-unit]").forEach((btn) => btn.addEventListener("click", () => {
        const unitId = btn.dataset.addTopicUnit;
        ctx.openModal(`
          <h3>Add Topic</h3>
          <form id="addTopicForm" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
            <div class="ad-field"><label>Topic Title</label><input class="ad-input" name="title" placeholder="AVL Tree Rotations" required></div>
            <div class="ad-grid-2">
              <div class="ad-field"><label>Difficulty</label><select class="ad-select" name="difficulty"><option>Beginner</option><option selected>Intermediate</option><option>Advanced</option></select></div>
              <div class="ad-field"><label>Status</label><select class="ad-select" name="status"><option value="published">Published</option><option value="draft">Draft</option></select></div>
            </div>
            <div class="ad-field"><label>Prerequisites (comma separated)</label><input class="ad-input" name="prereqs" placeholder="Binary search tree, Recursion"></div>
            <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCancel">Cancel</button><button type="submit" class="ad-btn is-primary">Add Topic</button></div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#addTopicForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const prerequisites = String(fd.get("prereqs") || "").split(",").map((s) => s.trim()).filter(Boolean);
            await ctx.api("/api/v1/admin/topics", { method: "POST", body: { unitId, title: fd.get("title"), difficulty: fd.get("difficulty"), status: fd.get("status"), prerequisites } });
            close();
            ctx.toast("Topic added.");
            await loadAndRender();
          };
        });
      }));

      host.querySelectorAll("[data-topic-move]").forEach((btn) => btn.addEventListener("click", async () => {
        const [unitId, topicId] = btn.dataset.topicMove.split("|");
        const u = (selected.units || []).find((x) => x.id === unitId);
        if (!u) return;
        const list = (u.topics || []).map((t) => t.id);
        const i = list.indexOf(topicId);
        const j = i + Number(btn.dataset.dir);
        if (i < 0 || j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        await ctx.api("/api/v1/admin/curriculum/reorder", { method: "POST", body: { kind: "topic", parentId: unitId, orderedIds: list } });
        ctx.toast("Topics reordered.");
        await loadAndRender();
      }));

      host.querySelectorAll("[data-topic-edit]").forEach((btn) => btn.addEventListener("click", () => {
        let tObj = null;
        for (const u of selected.units || []) {
          tObj = (u.topics || []).find((t) => t.id === btn.dataset.topicEdit);
          if (tObj) break;
        }
        if (!tObj) return;
        ctx.openModal(`
          <h3>Edit Topic</h3>
          <form id="editTopicForm" style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
            <div class="ad-field"><label>Topic Title</label><input class="ad-input" name="title" value="${ctx.esc(tObj.title)}" required></div>
            <div class="ad-grid-2">
              <div class="ad-field"><label>Difficulty</label>
                <select class="ad-select" name="difficulty">
                  <option ${tObj.difficulty === "Beginner" ? "selected" : ""}>Beginner</option>
                  <option ${tObj.difficulty === "Intermediate" ? "selected" : ""}>Intermediate</option>
                  <option ${tObj.difficulty === "Advanced" ? "selected" : ""}>Advanced</option>
                </select>
              </div>
              <div class="ad-field"><label>Status</label>
                <select class="ad-select" name="status">
                  <option value="published" ${tObj.status === "published" ? "selected" : ""}>Published</option>
                  <option value="draft" ${tObj.status === "draft" ? "selected" : ""}>Draft</option>
                </select>
              </div>
            </div>
            <div class="ad-field"><label>Prerequisites (comma separated)</label><input class="ad-input" name="prereqs" value="${ctx.esc((tObj.prerequisites || []).join(", "))}"></div>
            <div style="display:flex;justify-content:flex-end;gap:8px"><button type="button" class="ad-btn" id="mCancel">Cancel</button><button type="submit" class="ad-btn is-primary">Save Changes</button></div>
          </form>
        `, (box, close) => {
          box.querySelector("#mCancel").onclick = close;
          box.querySelector("#editTopicForm").onsubmit = async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const prerequisites = String(fd.get("prereqs") || "").split(",").map((s) => s.trim()).filter(Boolean);
            await ctx.api(`/api/v1/admin/topics/${encodeURIComponent(tObj.id)}`, {
              method: "PATCH",
              body: { title: fd.get("title"), difficulty: fd.get("difficulty"), status: fd.get("status"), prerequisites }
            });
            close();
            ctx.toast("Topic updated.");
            await loadAndRender();
          };
        });
      }));

      host.querySelectorAll("[data-topic-del]").forEach((btn) => btn.addEventListener("click", async () => {
        const ok = await ctx.confirmDialog({ title: "Delete Topic?", message: "This removes the topic from this syllabus unit.", confirmLabel: "Delete", danger: true });
        if (!ok) return;
        await ctx.api(`/api/v1/admin/topics/${encodeURIComponent(btn.dataset.topicDel)}`, { method: "DELETE" });
        ctx.toast("Topic deleted.");
        await loadAndRender();
      }));

      host.querySelectorAll("[data-open-notes]").forEach((btn) => btn.addEventListener("click", () => {
        const [subjectCode, topicKey] = btn.dataset.openNotes.split("|");
        window.__tlAdminNoteTarget = { subjectCode, topicKey };
        ctx.navigate("notes-studio");
      }));
    }

    await loadAndRender();
  });

  // ========================================================================
  // MODULE 05: UNIVERSAL NOTES & CONTENT STUDIO
  // ========================================================================
  const BLOCK_CATALOG = [
    { type: "heading", label: "Heading", make: () => ({ id: "blk_" + Date.now().toString(36), type: "heading", level: 2, text: "Section Heading" }) },
    { type: "paragraph", label: "Paragraph", make: () => ({ id: "blk_" + Date.now().toString(36), type: "paragraph", text: "" }) },
    { type: "list", label: "Bullet / Num List", make: () => ({ id: "blk_" + Date.now().toString(36), type: "list", ordered: false, title: "Key Takeaways", items: ["First point", "Second point"] }) },
    { type: "code", label: "Code Example", make: () => ({ id: "blk_" + Date.now().toString(36), type: "code", language: "cpp", title: "Implementation", code: "// Write code here\n" }) },
    { type: "table", label: "Table", make: () => ({ id: "blk_" + Date.now().toString(36), type: "table", title: "Comparison", headers: ["Operation", "Average", "Worst"], rows: [["Access", "O(1)", "O(1)"], ["Search", "O(n)", "O(n)"]] }) },
    { type: "image", label: "Image", make: () => ({ id: "blk_" + Date.now().toString(36), type: "image", url: "", alt: "", caption: "" }) },
    { type: "diagram", label: "Diagram / Mermaid", make: () => ({ id: "blk_" + Date.now().toString(36), type: "diagram", title: "Architecture Flow", syntax: "flowchart LR\n  Input --> Process --> Output" }) },
    { type: "example", label: "Worked Example", make: () => ({ id: "blk_" + Date.now().toString(36), type: "example", title: "Example Walkthrough", input: "arr = [4, 2, 7, 1]", output: "[1, 2, 4, 7]", explanation: "Compare adjacent elements and swap." }) },
    { type: "dry_run", label: "Dry Run Trace", make: () => ({ id: "blk_" + Date.now().toString(36), type: "dry_run", title: "Dry Run Trace", steps: ["Pass 1: i=0, compare 4 and 2 -> swap", "Pass 2: array reaches sorted invariant"] }) },
    { type: "exam_tips", label: "Exam Tips", make: () => ({ id: "blk_" + Date.now().toString(36), type: "exam_tips", title: "Exam Tips", items: ["Highlight best, average, and worst complexity bounds."] }) },
    { type: "important_questions", label: "Important Questions", make: () => ({ id: "blk_" + Date.now().toString(36), type: "important_questions", title: "Important Questions", items: [{ marks: "5M", question: "Write question text…", answer: "Concise marking-scheme answer…" }] }) },
  ];

  Admin.registerModule("notes-studio", async (host, ctx) => {
    const canWrite = ctx.hasPerm("notes:edit");
    const ns = {
      courseFilter: window.__tlAdminNoteTarget?.subjectCode || "CSE205",
      search: "",
      statusFilter: "all",
      selectedCode: window.__tlAdminNoteTarget?.subjectCode || "CSE205",
      selectedTopicKey: window.__tlAdminNoteTarget?.topicKey || "0-0",
      viewMode: "split", // split | edit | preview
      noteResp: null,
      doc: null,
      dirty: false,
      saveLabel: "Synced",
      autosaveTid: null,
    };
    window.__tlAdminNoteTarget = null;

    function renderNoteHtmlPreview(doc) {
      if (!doc) return "";
      const c = doc.complexity || {};
      const renderBlock = (b) => {
        if (b.type === "heading") {
          const tag = b.level === 3 ? "h4" : "h3";
          return `<${tag} style="margin:14px 0 6px;font-weight:800">${ctx.esc(b.text)}</${tag}>`;
        }
        if (b.type === "paragraph") {
          return `<p style="margin:6px 0;line-height:1.65">${ctx.esc(b.text)}</p>`;
        }
        if (b.type === "list") {
          const tag = b.ordered ? "ol" : "ul";
          return `${b.title ? `<strong style="display:block;margin-top:10px">${ctx.esc(b.title)}</strong>` : ""}<${tag} style="margin:6px 0 10px 18px">${(b.items || []).map((i) => `<li>${ctx.esc(i)}</li>`).join("")}</${tag}>`;
        }
        if (b.type === "code") {
          return `<div style="margin:10px 0;border:1px solid var(--ad-line);border-radius:10px;overflow:hidden">
            <div style="background:var(--ad-surface-3);padding:6px 12px;font:700 11.5px var(--ad-mono);display:flex;justify-content:space-between">
              <span>${ctx.esc(b.title || "Code")}</span><span>${ctx.esc(b.language || "text")}</span>
            </div>
            <pre class="ad-pre" style="border:0;border-radius:0;margin:0">${ctx.esc(b.code || "")}</pre>
          </div>`;
        }
        if (b.type === "table") {
          return `<div style="margin:10px 0">
            ${b.title ? `<strong style="display:block;margin-bottom:4px">${ctx.esc(b.title)}</strong>` : ""}
            <table class="ad-table"><thead><tr>${(b.headers || []).map((h) => `<th>${ctx.esc(h)}</th>`).join("")}</tr></thead>
            <tbody>${(b.rows || []).map((r) => `<tr>${r.map((cell) => `<td>${ctx.esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>
          </div>`;
        }
        if (b.type === "image") {
          return b.url
            ? `<figure style="margin:12px 0"><img src="${ctx.esc(b.url)}" alt="${ctx.esc(b.alt || "")}" style="max-width:100%;border-radius:10px;border:1px solid var(--ad-line)"><figcaption style="font-size:12px;color:var(--ad-muted);margin-top:4px">${ctx.esc(b.caption || "")}</figcaption></figure>`
            : `<div style="padding:12px;border:1px dashed var(--ad-line-strong);border-radius:10px;color:var(--ad-muted);font-size:12.5px">Image block (no URL yet)</div>`;
        }
        if (b.type === "diagram") {
          return `<div style="margin:10px 0;padding:12px;border:1px solid var(--ad-line);border-radius:10px;background:var(--ad-surface-2)">
            <div style="font-size:11.5px;font-weight:800;color:var(--ad-accent);margin-bottom:6px">DIAGRAM · ${ctx.esc(b.title || "Flow")}</div>
            <pre class="ad-pre">${ctx.esc(b.syntax || "")}</pre>
          </div>`;
        }
        if (b.type === "example") {
          return `<div style="margin:10px 0;padding:12px;border-left:3px solid var(--ad-blue);background:var(--ad-surface-2);border-radius:8px">
            <strong>${ctx.esc(b.title || "Example")}</strong>
            <div style="font-family:var(--ad-mono);font-size:12px;margin-top:6px"><b>Input:</b> ${ctx.esc(b.input || "")} &nbsp;|&nbsp; <b>Output:</b> ${ctx.esc(b.output || "")}</div>
            <p style="margin:6px 0 0;font-size:13px">${ctx.esc(b.explanation || "")}</p>
          </div>`;
        }
        if (b.type === "dry_run") {
          return `<div style="margin:10px 0;padding:12px;border:1px solid var(--ad-line);border-radius:10px">
            <strong>${ctx.esc(b.title || "Dry Run")}</strong>
            <ol style="margin:6px 0 0 18px;font-family:var(--ad-mono);font-size:12.5px">${(b.steps || []).map((s) => `<li>${ctx.esc(s)}</li>`).join("")}</ol>
          </div>`;
        }
        if (b.type === "exam_tips") {
          return `<div style="margin:10px 0;padding:12px;border-radius:10px;background:var(--ad-amber-soft);border:1px solid rgba(217,119,6,.25)">
            <strong style="color:var(--ad-amber)">★ ${ctx.esc(b.title || "Exam Tips")}</strong>
            <ul style="margin:6px 0 0 18px">${(b.items || []).map((i) => `<li>${ctx.esc(i)}</li>`).join("")}</ul>
          </div>`;
        }
        if (b.type === "important_questions") {
          return `<div style="margin:10px 0">
            <strong>${ctx.esc(b.title || "Important Questions")}</strong>
            ${(b.items || []).map((qa) => `<div style="margin-top:8px;padding:10px;border:1px solid var(--ad-line);border-radius:8px"><span class="ad-badge is-blue">${ctx.esc(qa.marks || "5M")}</span> <b>${ctx.esc(qa.question)}</b><p style="margin:6px 0 0;font-size:13px;color:var(--ad-muted)">${ctx.esc(qa.answer)}</p></div>`).join("")}
          </div>`;
        }
        return "";
      };

      return `
        <div style="padding:18px;background:var(--ad-surface);border:1px solid var(--ad-line);border-radius:14px">
          <div style="font:700 11px var(--ad-mono);color:var(--ad-accent);text-transform:uppercase">${ctx.esc(doc.subtitle || "")}</div>
          <h2 style="margin:4px 0 8px;font-size:21px">${ctx.esc(doc.title || "Untitled")}</h2>
          ${doc.introduction ? `<p style="font-size:14px;color:var(--ad-muted);margin:0 0 12px">${ctx.esc(doc.introduction)}</p>` : ""}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
            ${c.timeBest ? `<span class="ad-badge is-green">Best: ${ctx.esc(c.timeBest)}</span>` : ""}
            ${c.timeAvg ? `<span class="ad-badge is-blue">Avg: ${ctx.esc(c.timeAvg)}</span>` : ""}
            ${c.timeWorst ? `<span class="ad-badge is-amber">Worst: ${ctx.esc(c.timeWorst)}</span>` : ""}
            ${c.space ? `<span class="ad-badge is-gray">Space: ${ctx.esc(c.space)}</span>` : ""}
          </div>
          ${(doc.blocks || []).map(renderBlock).join("")}
          ${(doc.advantages || []).length || (doc.disadvantages || []).length ? `
            <div class="ad-grid-2" style="margin-top:14px;gap:10px">
              <div style="padding:10px;border-radius:10px;background:var(--ad-green-soft)"><strong>Advantages</strong><ul style="margin:6px 0 0 18px">${(doc.advantages || []).map((a) => `<li>${ctx.esc(a)}</li>`).join("")}</ul></div>
              <div style="padding:10px;border-radius:10px;background:var(--ad-red-soft)"><strong>Disadvantages</strong><ul style="margin:6px 0 0 18px">${(doc.disadvantages || []).map((d) => `<li>${ctx.esc(d)}</li>`).join("")}</ul></div>
            </div>
          ` : ""}
          ${(doc.applications || []).length ? `<div style="margin-top:12px"><strong>Applications:</strong> ${ctx.esc(doc.applications.join(" · "))}</div>` : ""}
          ${doc.summary ? `<div style="margin-top:14px;padding:12px;border-radius:10px;background:var(--ad-surface-2);border:1px solid var(--ad-line)"><strong>Summary:</strong> ${ctx.esc(doc.summary)}</div>` : ""}
        </div>
      `;
    }

    async function scheduleAutosave() {
      if (!canWrite || !ns.doc) return;
      ns.dirty = true;
      ns.saveLabel = "Unsaved changes…";
      const lbl = host.querySelector("#nsSaveStatus");
      if (lbl) lbl.textContent = ns.saveLabel;
      clearTimeout(ns.autosaveTid);
      ns.autosaveTid = setTimeout(async () => {
        try {
          if (lbl) lbl.textContent = "Autosaving draft…";
          await ctx.api(`/api/v1/admin/notes/${encodeURIComponent(ns.selectedCode)}/${encodeURIComponent(ns.selectedTopicKey)}/draft`, {
            method: "PUT",
            body: { document: ns.doc, autosave: true }
          });
          ns.dirty = false;
          ns.saveLabel = "Draft autosaved " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          if (lbl) lbl.textContent = ns.saveLabel;
        } catch (err) {
          if (lbl) lbl.textContent = "Autosave failed: " + err.message;
        }
      }, 2200);
    }

    function updatePreviewOnly() {
      const pEl = host.querySelector("#nsPreviewHost");
      if (pEl) pEl.innerHTML = renderNoteHtmlPreview(ns.doc);
    }

    async function loadTopicDocument(code, topicKey) {
      ns.selectedCode = code;
      ns.selectedTopicKey = topicKey;
      const resp = await ctx.api(`/api/v1/admin/notes/${encodeURIComponent(code)}/${encodeURIComponent(topicKey)}`);
      ns.noteResp = resp;
      ns.doc = JSON.parse(JSON.stringify(resp.draft));
      ns.dirty = false;
      ns.saveLabel = resp.draftStatus === "published" ? "Live Published" : resp.draftStatus === "unedited" ? "Starter Template (Unedited)" : "Draft Loaded";
    }

    async function renderStudio() {
      const topicsQs = new URLSearchParams({ course: ns.courseFilter, status: ns.statusFilter, limit: "200" });
      if (ns.search) topicsQs.set("search", ns.search);
      const topicsResp = await ctx.api("/api/v1/admin/notes/topics?" + topicsQs.toString());
      const items = topicsResp.items || [];
      if (!items.some((i) => i.subjectCode === ns.selectedCode && i.topicKey === ns.selectedTopicKey) && items.length) {
        ns.selectedCode = items[0].subjectCode;
        ns.selectedTopicKey = items[0].topicKey;
      }
      if (!ns.noteResp || ns.noteResp.subjectCode !== ns.selectedCode || ns.noteResp.topicKey !== ns.selectedTopicKey) {
        await loadTopicDocument(ns.selectedCode, ns.selectedTopicKey);
      }

      const d = ns.doc;
      const statusBadge = ns.noteResp?.draftStatus === "published" ? "is-green" : ns.noteResp?.draftStatus === "unedited" ? "is-gray" : "is-amber";

      host.innerHTML = `
        <div class="ad-card" style="padding:12px 14px;margin-bottom:14px">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between">
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
              <select class="ad-select" id="nsCourseSel" style="width:auto">
                <option value="ALL" ${ns.courseFilter === "ALL" ? "selected" : ""}>All Courses</option>
                ${["CSE205", "CSE202", "CSE310", "CSE326", "INT108", "INT306", "CSE101"].map((c) => `<option value="${c}" ${ns.courseFilter === c ? "selected" : ""}>${c}</option>`).join("")}
              </select>
              <input class="ad-input" id="nsTopicSearch" placeholder="Filter topics…" value="${ctx.esc(ns.search)}" style="width:170px">
              <select class="ad-select" id="nsTopicPick" style="min-width:250px;max-width:340px">
                ${items.map((it) => `<option value="${ctx.esc(it.subjectCode)}|${ctx.esc(it.topicKey)}" ${it.subjectCode === ns.selectedCode && it.topicKey === ns.selectedTopicKey ? "selected" : ""}>[${ctx.esc(it.subjectCode)} ${ctx.esc(it.topicKey)}] ${ctx.esc(it.title)} (${ctx.esc(it.noteStatus)})</option>`).join("")}
              </select>
              <span class="ad-badge ${statusBadge}">${ctx.esc(ns.noteResp?.draftStatus || "draft")}</span>
              <span id="nsSaveStatus" style="font-size:12px;color:var(--ad-muted)">${ctx.esc(ns.saveLabel)}</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              <div style="display:inline-flex;border:1px solid var(--ad-line);border-radius:8px;overflow:hidden">
                ${["split", "edit", "preview"].map((m) => `<button type="button" class="ad-btn is-sm" data-ns-view="${m}" style="border:0;border-radius:0;${ns.viewMode === m ? "background:var(--ad-accent-soft);color:var(--ad-accent)" : ""}">${m === "split" ? "Split" : m === "edit" ? "Edit" : "Preview"}</button>`).join("")}
              </div>
              <button type="button" class="ad-btn is-sm" id="nsRevisionsBtn">Revisions (${ns.noteResp?.revisions?.length || 0})</button>
              ${canWrite ? `<button type="button" class="ad-btn is-sm" id="nsSaveDraftBtn">Save Draft</button>` : ""}
              ${canWrite ? `<button type="button" class="ad-btn is-primary is-sm" id="nsPublishBtn">Publish Notes</button>` : ""}
              ${canWrite && ns.noteResp?.published ? `<button type="button" class="ad-btn is-sm is-danger" id="nsUnpubBtn">Unpublish</button>` : ""}
            </div>
          </div>
        </div>

        <div id="nsWorkspaceGrid" style="display:grid;grid-template-columns:${ns.viewMode === "split" ? "minmax(0,1.1fr) minmax(0,.9fr)" : "1fr"};gap:14px;align-items:start">
          ${ns.viewMode !== "preview" ? `
            <div style="display:flex;flex-direction:column;gap:12px">
              <div class="ad-card">
                <h3 style="margin-bottom:10px">Note Header &amp; Metadata</h3>
                <div class="ad-grid-2" style="gap:10px">
                  <div class="ad-field"><label>Note Title</label><input class="ad-input" id="nsDocTitle" value="${ctx.esc(d.title)}" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field"><label>Subtitle / Syllabus Tag</label><input class="ad-input" id="nsDocSub" value="${ctx.esc(d.subtitle || "")}" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field" style="grid-column:1 / -1"><label>Introduction</label><textarea class="ad-textarea" id="nsDocIntro" rows="2" ${canWrite ? "" : "disabled"}>${ctx.esc(d.introduction || "")}</textarea></div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:10px">
                  <div class="ad-field"><label>Best Time</label><input class="ad-input" id="nsCmpBest" value="${ctx.esc(d.complexity?.timeBest || "")}" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field"><label>Average Time</label><input class="ad-input" id="nsCmpAvg" value="${ctx.esc(d.complexity?.timeAvg || "")}" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field"><label>Worst Time</label><input class="ad-input" id="nsCmpWorst" value="${ctx.esc(d.complexity?.timeWorst || "")}" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field"><label>Space</label><input class="ad-input" id="nsCmpSpace" value="${ctx.esc(d.complexity?.space || "")}" ${canWrite ? "" : "disabled"}></div>
                </div>
              </div>

              <div class="ad-card">
                <div class="ad-card-head">
                  <div><h3>Content Blocks (${(d.blocks || []).length})</h3><small style="color:var(--ad-muted)">Drag or use arrows to reorder content sections.</small></div>
                </div>
                <div id="nsBlocksList" style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
                  ${(d.blocks || []).map((b, idx) => renderBlockEditor(b, idx, d.blocks.length)).join("")}
                </div>
                ${canWrite ? `
                  <div style="margin-top:12px;padding-top:12px;border-top:1px dashed var(--ad-line-strong)">
                    <div style="font-size:11.5px;font-weight:700;color:var(--ad-muted);margin-bottom:6px">+ INSERT BLOCK</div>
                    <div style="display:flex;flex-wrap:wrap;gap:6px">
                      ${BLOCK_CATALOG.map((bt) => `<button type="button" class="ad-btn is-sm" data-add-block="${bt.type}">+ ${ctx.esc(bt.label)}</button>`).join("")}
                    </div>
                  </div>
                ` : ""}
              </div>

              <div class="ad-card">
                <h3 style="margin-bottom:10px">Advantages, Disadvantages, Applications &amp; Summary</h3>
                <div class="ad-grid-2" style="gap:10px">
                  <div class="ad-field"><label>Advantages (one per line)</label><textarea class="ad-textarea" id="nsAdv" rows="3" ${canWrite ? "" : "disabled"}>${ctx.esc((d.advantages || []).join("\n"))}</textarea></div>
                  <div class="ad-field"><label>Disadvantages (one per line)</label><textarea class="ad-textarea" id="nsDisadv" rows="3" ${canWrite ? "" : "disabled"}>${ctx.esc((d.disadvantages || []).join("\n"))}</textarea></div>
                  <div class="ad-field"><label>Applications (one per line)</label><textarea class="ad-textarea" id="nsApps" rows="2" ${canWrite ? "" : "disabled"}>${ctx.esc((d.applications || []).join("\n"))}</textarea></div>
                  <div class="ad-field"><label>Related Topics (comma separated)</label><input class="ad-input" id="nsRelated" value="${ctx.esc((d.relatedTopics || []).join(", "))}" ${canWrite ? "" : "disabled"}></div>
                  <div class="ad-field" style="grid-column:1 / -1"><label>Summary Section</label><textarea class="ad-textarea" id="nsSummary" rows="2" ${canWrite ? "" : "disabled"}>${ctx.esc(d.summary || "")}</textarea></div>
                </div>
              </div>
            </div>
          ` : ""}

          ${ns.viewMode !== "edit" ? `
            <div style="position:sticky;top:74px" id="nsPreviewHost">${renderNoteHtmlPreview(d)}</div>
          ` : ""}
        </div>
      `;

      if (window.innerWidth < 1020) {
        const g = document.getElementById("nsWorkspaceGrid");
        if (g) g.style.gridTemplateColumns = "1fr";
      }

      bindStudioEvents(items);
    }

    function renderBlockEditor(b, idx, total) {
      let bodyHtml = "";
      if (b.type === "heading") {
        bodyHtml = `<div style="display:flex;gap:8px"><select class="ad-select" data-blk-f="${idx}|level" style="width:90px"><option value="2" ${b.level !== 3 ? "selected" : ""}>H2</option><option value="3" ${b.level === 3 ? "selected" : ""}>H3</option></select><input class="ad-input" data-blk-f="${idx}|text" value="${ctx.esc(b.text || "")}" style="flex:1"></div>`;
      } else if (b.type === "paragraph") {
        bodyHtml = `<textarea class="ad-textarea" rows="3" data-blk-f="${idx}|text">${ctx.esc(b.text || "")}</textarea>`;
      } else if (b.type === "list" || b.type === "exam_tips") {
        bodyHtml = `<div style="display:flex;flex-direction:column;gap:6px">
          <div style="display:flex;gap:8px"><input class="ad-input" placeholder="Section title" data-blk-f="${idx}|title" value="${ctx.esc(b.title || "")}" style="flex:1">${b.type === "list" ? `<select class="ad-select" data-blk-f="${idx}|ordered" style="width:120px"><option value="0" ${!b.ordered ? "selected" : ""}>Bullets</option><option value="1" ${b.ordered ? "selected" : ""}>Numbered</option></select>` : ""}</div>
          <textarea class="ad-textarea" rows="3" placeholder="One item per line" data-blk-lines="${idx}|items">${ctx.esc((b.items || []).join("\n"))}</textarea>
        </div>`;
      } else if (b.type === "code") {
        bodyHtml = `<div style="display:flex;flex-direction:column;gap:6px">
          <div style="display:flex;gap:8px"><input class="ad-input" placeholder="Code title" data-blk-f="${idx}|title" value="${ctx.esc(b.title || "")}" style="flex:1"><select class="ad-select" data-blk-f="${idx}|language" style="width:130px">${["cpp", "c", "java", "python", "javascript", "sql"].map((l) => `<option ${b.language === l ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          <textarea class="ad-textarea" rows="6" style="font-family:var(--ad-mono);font-size:12.5px" data-blk-f="${idx}|code">${ctx.esc(b.code || "")}</textarea>
        </div>`;
      } else if (b.type === "table") {
        bodyHtml = `<div style="display:flex;flex-direction:column;gap:6px">
          <input class="ad-input" placeholder="Table title" data-blk-f="${idx}|title" value="${ctx.esc(b.title || "")}">
          <input class="ad-input" placeholder="Headers (comma separated)" data-blk-table-h="${idx}" value="${ctx.esc((b.headers || []).join(", "))}">
          <textarea class="ad-textarea" rows="3" placeholder="Rows: one row per line, columns separated by |" data-blk-table-r="${idx}">${ctx.esc((b.rows || []).map((r) => r.join(" | ")).join("\n"))}</textarea>
        </div>`;
      } else if (b.type === "image") {
        bodyHtml = `<div style="display:flex;flex-direction:column;gap:6px">
          <div style="display:flex;gap:6px"><input class="ad-input" placeholder="Image URL (/api/v1/media/… or https://…)" data-blk-f="${idx}|url" value="${ctx.esc(b.url || "")}" style="flex:1">${typeof window.__adPickMedia === "function" ? `<button type="button" class="ad-btn is-sm" data-pick-media="${idx}">Pick Media</button>` : ""}</div>
          <div class="ad-grid-2"><input class="ad-input" placeholder="Alt text" data-blk-f="${idx}|alt" value="${ctx.esc(b.alt || "")}"><input class="ad-input" placeholder="Caption" data-blk-f="${idx}|caption" value="${ctx.esc(b.caption || "")}"></div>
        </div>`;
      } else if (b.type === "diagram") {
        bodyHtml = `<div style="display:flex;flex-direction:column;gap:6px">
          <input class="ad-input" placeholder="Diagram title" data-blk-f="${idx}|title" value="${ctx.esc(b.title || "")}">
          <textarea class="ad-textarea" rows="4" style="font-family:var(--ad-mono);font-size:12px" placeholder="Mermaid or structured diagram syntax" data-blk-f="${idx}|syntax">${ctx.esc(b.syntax || "")}</textarea>
        </div>`;
      } else if (b.type === "example") {
        bodyHtml = `<div style="display:flex;flex-direction:column;gap:6px">
          <input class="ad-input" placeholder="Title" data-blk-f="${idx}|title" value="${ctx.esc(b.title || "")}">
          <div class="ad-grid-2"><input class="ad-input" placeholder="Input" data-blk-f="${idx}|input" value="${ctx.esc(b.input || "")}"><input class="ad-input" placeholder="Output" data-blk-f="${idx}|output" value="${ctx.esc(b.output || "")}"></div>
          <textarea class="ad-textarea" rows="2" placeholder="Explanation" data-blk-f="${idx}|explanation">${ctx.esc(b.explanation || "")}</textarea>
        </div>`;
      } else if (b.type === "dry_run") {
        bodyHtml = `<div style="display:flex;flex-direction:column;gap:6px">
          <input class="ad-input" placeholder="Dry run title" data-blk-f="${idx}|title" value="${ctx.esc(b.title || "")}">
          <textarea class="ad-textarea" rows="3" placeholder="One step per line" data-blk-lines="${idx}|steps">${ctx.esc((b.steps || []).join("\n"))}</textarea>
        </div>`;
      } else if (b.type === "important_questions") {
        bodyHtml = `<div style="display:flex;flex-direction:column;gap:6px">
          <input class="ad-input" placeholder="Section title" data-blk-f="${idx}|title" value="${ctx.esc(b.title || "")}">
          <textarea class="ad-textarea" rows="4" placeholder="Format per line: Marks | Question | Answer" data-blk-qa="${idx}">${ctx.esc((b.items || []).map((i) => `${i.marks || "5M"} | ${i.question || ""} | ${i.answer || ""}`).join("\n"))}</textarea>
        </div>`;
      }

      return `
        <div draggable="${canWrite ? "true" : "false"}" data-blk-drag="${idx}" style="border:1px solid var(--ad-line);border-radius:10px;padding:10px 12px;background:var(--ad-surface-2)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <span class="ad-badge is-gray" style="cursor:grab">⋮⋮ ${ctx.esc(b.type.toUpperCase())}</span>
            ${canWrite ? `
              <div style="display:flex;gap:4px">
                <button type="button" class="ad-btn is-sm" data-blk-move="${idx}" data-dir="-1" ${idx === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="ad-btn is-sm" data-blk-move="${idx}" data-dir="1" ${idx === total - 1 ? "disabled" : ""}>↓</button>
                <button type="button" class="ad-btn is-sm is-danger" data-blk-del="${idx}">Remove</button>
              </div>
            ` : ""}
          </div>
          ${bodyHtml}
        </div>
      `;
    }

    function bindStudioEvents() {
      let sTimer = null;
      host.querySelector("#nsCourseSel")?.addEventListener("change", (e) => { ns.courseFilter = e.target.value; renderStudio(); });
      host.querySelector("#nsTopicSearch")?.addEventListener("input", (e) => {
        ns.search = e.target.value.trim();
        clearTimeout(sTimer);
        sTimer = setTimeout(renderStudio, 260);
      });
      host.querySelector("#nsTopicPick")?.addEventListener("change", async (e) => {
        const [c, tk] = e.target.value.split("|");
        await loadTopicDocument(c, tk);
        await renderStudio();
      });
      host.querySelectorAll("[data-ns-view]").forEach((btn) => btn.addEventListener("click", () => {
        ns.viewMode = btn.dataset.nsView;
        renderStudio();
      }));

      // Bind metadata fields
      const bindMeta = (id, fn) => host.querySelector(id)?.addEventListener("input", (e) => { fn(e.target.value); updatePreviewOnly(); scheduleAutosave(); });
      bindMeta("#nsDocTitle", (v) => { ns.doc.title = v; });
      bindMeta("#nsDocSub", (v) => { ns.doc.subtitle = v; });
      bindMeta("#nsDocIntro", (v) => { ns.doc.introduction = v; });
      bindMeta("#nsCmpBest", (v) => { ns.doc.complexity = ns.doc.complexity || {}; ns.doc.complexity.timeBest = v; });
      bindMeta("#nsCmpAvg", (v) => { ns.doc.complexity = ns.doc.complexity || {}; ns.doc.complexity.timeAvg = v; });
      bindMeta("#nsCmpWorst", (v) => { ns.doc.complexity = ns.doc.complexity || {}; ns.doc.complexity.timeWorst = v; });
      bindMeta("#nsCmpSpace", (v) => { ns.doc.complexity = ns.doc.complexity || {}; ns.doc.complexity.space = v; });
      bindMeta("#nsAdv", (v) => { ns.doc.advantages = v.split("\n").map((s) => s.trim()).filter(Boolean); });
      bindMeta("#nsDisadv", (v) => { ns.doc.disadvantages = v.split("\n").map((s) => s.trim()).filter(Boolean); });
      bindMeta("#nsApps", (v) => { ns.doc.applications = v.split("\n").map((s) => s.trim()).filter(Boolean); });
      bindMeta("#nsRelated", (v) => { ns.doc.relatedTopics = v.split(",").map((s) => s.trim()).filter(Boolean); });
      bindMeta("#nsSummary", (v) => { ns.doc.summary = v; });

      // Block fields
      host.querySelectorAll("[data-blk-f]").forEach((el) => el.addEventListener("input", () => {
        const [i, field] = el.dataset.blkF.split("|");
        const blk = ns.doc.blocks[Number(i)];
        if (!blk) return;
        blk[field] = field === "level" ? Number(el.value) : field === "ordered" ? el.value === "1" : el.value;
        updatePreviewOnly();
        scheduleAutosave();
      }));
      host.querySelectorAll("[data-blk-lines]").forEach((el) => el.addEventListener("input", () => {
        const [i, field] = el.dataset.blkLines.split("|");
        const blk = ns.doc.blocks[Number(i)];
        if (blk) blk[field] = el.value.split("\n").map((s) => s.trim()).filter(Boolean);
        updatePreviewOnly();
        scheduleAutosave();
      }));
      host.querySelectorAll("[data-blk-table-h]").forEach((el) => el.addEventListener("input", () => {
        const blk = ns.doc.blocks[Number(el.dataset.blkTableH)];
        if (blk) blk.headers = el.value.split(",").map((s) => s.trim());
        updatePreviewOnly();
        scheduleAutosave();
      }));
      host.querySelectorAll("[data-blk-table-r]").forEach((el) => el.addEventListener("input", () => {
        const blk = ns.doc.blocks[Number(el.dataset.blkTableR)];
        if (blk) blk.rows = el.value.split("\n").filter((r) => r.trim()).map((r) => r.split("|").map((c) => c.trim()));
        updatePreviewOnly();
        scheduleAutosave();
      }));
      host.querySelectorAll("[data-blk-qa]").forEach((el) => el.addEventListener("input", () => {
        const blk = ns.doc.blocks[Number(el.dataset.blkQa)];
        if (blk) blk.items = el.value.split("\n").filter((r) => r.trim()).map((line) => {
          const parts = line.split("|").map((s) => s.trim());
          return { marks: parts[0] || "5M", question: parts[1] || "", answer: parts[2] || "" };
        });
        updatePreviewOnly();
        scheduleAutosave();
      }));

      host.querySelectorAll("[data-blk-move]").forEach((btn) => btn.addEventListener("click", () => {
        const i = Number(btn.dataset.blkMove);
        const j = i + Number(btn.dataset.dir);
        if (j < 0 || j >= ns.doc.blocks.length) return;
        [ns.doc.blocks[i], ns.doc.blocks[j]] = [ns.doc.blocks[j], ns.doc.blocks[i]];
        scheduleAutosave();
        renderStudio();
      }));

      // Drag and drop block reorder
      let dragIdx = null;
      host.querySelectorAll("[data-blk-drag]").forEach((card) => {
        card.addEventListener("dragstart", () => { dragIdx = Number(card.dataset.blkDrag); });
        card.addEventListener("dragover", (e) => e.preventDefault());
        card.addEventListener("drop", (e) => {
          e.preventDefault();
          const dropIdx = Number(card.dataset.blkDrag);
          if (dragIdx === null || dragIdx === dropIdx) return;
          const [moved] = ns.doc.blocks.splice(dragIdx, 1);
          ns.doc.blocks.splice(dropIdx, 0, moved);
          dragIdx = null;
          scheduleAutosave();
          renderStudio();
        });
      });

      host.querySelectorAll("[data-blk-del]").forEach((btn) => btn.addEventListener("click", () => {
        ns.doc.blocks.splice(Number(btn.dataset.blkDel), 1);
        scheduleAutosave();
        renderStudio();
      }));

      host.querySelectorAll("[data-add-block]").forEach((btn) => btn.addEventListener("click", () => {
        const def = BLOCK_CATALOG.find((x) => x.type === btn.dataset.addBlock);
        if (!def) return;
        ns.doc.blocks.push(def.make());
        scheduleAutosave();
        renderStudio();
      }));

      host.querySelectorAll("[data-pick-media]").forEach((btn) => btn.addEventListener("click", async () => {
        if (typeof window.__adPickMedia === "function") {
          const pickedUrl = await window.__adPickMedia();
          if (pickedUrl) {
            const blk = ns.doc.blocks[Number(btn.dataset.pickMedia)];
            if (blk) { blk.url = pickedUrl; scheduleAutosave(); renderStudio(); }
          }
        }
      }));

      host.querySelector("#nsSaveDraftBtn")?.addEventListener("click", async () => {
        clearTimeout(ns.autosaveTid);
        await ctx.api(`/api/v1/admin/notes/${encodeURIComponent(ns.selectedCode)}/${encodeURIComponent(ns.selectedTopicKey)}/draft`, {
          method: "PUT",
          body: { document: ns.doc, summary: "Manual draft checkpoint" }
        });
        ns.dirty = false;
        ctx.toast("Draft saved & revision created.");
        await loadTopicDocument(ns.selectedCode, ns.selectedTopicKey);
        await renderStudio();
      });

      host.querySelector("#nsPublishBtn")?.addEventListener("click", async () => {
        clearTimeout(ns.autosaveTid);
        await ctx.api(`/api/v1/admin/notes/${encodeURIComponent(ns.selectedCode)}/${encodeURIComponent(ns.selectedTopicKey)}/publish`, {
          method: "POST",
          body: { document: ns.doc, summary: "Published via Notes Studio" }
        });
        ns.dirty = false;
        ctx.toast("Notes published live to students!");
        await loadTopicDocument(ns.selectedCode, ns.selectedTopicKey);
        await renderStudio();
      });

      host.querySelector("#nsUnpubBtn")?.addEventListener("click", async () => {
        const ok = await ctx.confirmDialog({ title: "Unpublish Topic Notes?", message: "Students will fall back to default built-in syllabus notes until republished.", confirmLabel: "Unpublish", danger: true });
        if (!ok) return;
        await ctx.api(`/api/v1/admin/notes/${encodeURIComponent(ns.selectedCode)}/${encodeURIComponent(ns.selectedTopicKey)}/unpublish`, { method: "POST" });
        ctx.toast("Notes unpublished (draft preserved).");
        await loadTopicDocument(ns.selectedCode, ns.selectedTopicKey);
        await renderStudio();
      });

      host.querySelector("#nsRevisionsBtn")?.addEventListener("click", () => {
        const revs = ns.noteResp?.revisions || [];
        ctx.openModal(`
          <h3>Revision History · ${ctx.esc(ns.selectedCode)} (${ctx.esc(ns.selectedTopicKey)})</h3>
          <div style="margin-top:12px;max-height:360px;overflow:auto">
            ${revs.length ? revs.map((r) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--ad-line)">
                <div>
                  <strong>v${r.version_num} · ${ctx.esc(r.status)}</strong>
                  <div style="font-size:12px;color:var(--ad-muted)">${ctx.esc(r.summary || "")} · ${ctx.esc(r.author_email || "")}</div>
                </div>
                ${canWrite ? `<button type="button" class="ad-btn is-sm" data-ns-restore="${ctx.esc(r.id)}">Restore Draft</button>` : ""}
              </div>
            `).join("") : `<p style="color:var(--ad-muted)">No revisions recorded yet for this topic.</p>`}
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="ad-btn is-sm" id="mClose">Close</button></div>
        `, (box, close) => {
          box.querySelector("#mClose").onclick = close;
          box.querySelectorAll("[data-ns-restore]").forEach((rb) => rb.addEventListener("click", async () => {
            await ctx.api(`/api/v1/admin/notes/${encodeURIComponent(ns.selectedCode)}/${encodeURIComponent(ns.selectedTopicKey)}/restore`, {
              method: "POST",
              body: { revisionId: rb.dataset.nsRestore }
            });
            close();
            ctx.toast("Revision restored into draft.");
            await loadTopicDocument(ns.selectedCode, ns.selectedTopicKey);
            await renderStudio();
          }));
        });
      });
    }

    await renderStudio();
  });
})();
