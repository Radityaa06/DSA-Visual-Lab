// TraceLab Super Admin Studio · Phase 6: Platform Control Centre
(() => {
  "use strict";
  const Admin = window.TraceLabAdmin;
  if (!Admin) return;

  const FEATURES = [
    ["conceptFlow", "Concept Flow", "Interactive algorithm explanations"],
    ["studyNotes", "Study Notes", "Published course notes and reading pages"],
    ["exams", "Exam Center", "Mock tests, question banks and exam sets"],
    ["compiler", "Compiler + AI", "Code execution and AI assistance"],
    ["daily", "Daily & Gems", "Daily check-ins, problems and rewards"],
    ["interview", "Interview Prep", "Placement question bank"],
    ["promptVault", "Prompt Vault", "Reusable prompts and templates"],
    ["labs", "Visualizer & Labs", "Interactive visualizers and lab practicals"]
  ];
  const COURSES = [
    ["CSE205", "Data Structures & Algorithms"],
    ["CSE202", "Object Oriented Programming"],
    ["CSE310", "Programming in Java"],
    ["CSE326", "Internet Programming"],
    ["INT108", "Python Programming"],
    ["INT306", "Database Management Systems"],
    ["CSE101", "Computer Programming"]
  ];
  const esc = (v) => Admin.escapeHtml ? Admin.escapeHtml(v) : String(v ?? "").replace(/[&<>"]/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const getMode = (obj, key) => ["on", "locked", "off"].includes(obj?.[key]) ? obj[key] : "on";
  const modeSelect = (name, value, canWrite) => '<select class="ad-select ad-ops-mode" name="' + esc(name) + '"' + (canWrite ? "" : " disabled") + '>' +
    '<option value="on"' + (value === "on" ? " selected" : "") + '>On · Available</option>' +
    '<option value="locked"' + (value === "locked" ? " selected" : "") + '>Locked · Show lock screen</option>' +
    '<option value="off"' + (value === "off" ? " selected" : "") + '>Off · Hide / block</option></select>';
  const localInput = (value) => {
    if (!value) return "";
    const d = new Date(value);
    if (!Number.isFinite(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth()+1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  };
  const isoInput = (value) => {
    if (!value) return "";
    const d = new Date(value);
    if (!Number.isFinite(d.getTime())) throw new Error("Enter a valid maintenance date and time.");
    return d.toISOString();
  };
  const maintenanceActive = (config) => {
    if (config.maintenanceMode) return true;
    const start = config.maintenanceStartsAt ? Date.parse(config.maintenanceStartsAt) : NaN;
    const end = config.maintenanceEndsAt ? Date.parse(config.maintenanceEndsAt) : NaN;
    return Number.isFinite(start) && Date.now() >= start && (!Number.isFinite(end) || Date.now() < end);
  };

  Admin.registerModule("platform-controls", async (host, ctx) => {
    const canWrite = ctx.hasPerm("dashboard:edit");
    const canAndroidWrite = ctx.hasPerm("android:edit");
    const data = await ctx.api("/api/v1/settings");
    const website = JSON.parse(JSON.stringify(data.websiteConfig || {}));
    const android = JSON.parse(JSON.stringify(data.androidConfig || {}));
    website.featureModes = { ...(website.featureModes || {}) };
    website.featureMessages = { ...(website.featureMessages || {}) };
    website.courseModes = { ...(website.courseModes || {}) };
    website.courseMessages = { ...(website.courseMessages || {}) };

    const active = FEATURES.filter((f) => getMode(website.featureModes, f[0]) === "on").length;
    const locked = FEATURES.filter((f) => getMode(website.featureModes, f[0]) === "locked").length;
    const restrictedCourses = COURSES.filter((c) => getMode(website.courseModes, c[0]) !== "on").length;
    const webActive = maintenanceActive(website);
    const stat = (label, value, detail, kind) => '<div class="ad-ops-stat"><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong><small>' + esc(detail) + '</small><i class="ad-ops-dot ' + kind + '"></i></div>';

    host.innerHTML =
      '<div class="ad-ops-hero"><div><span class="ad-ops-kicker">GLOBAL GOVERNANCE · LIVE CONTROL PLANE</span><h2>Platform Operations</h2><p>Manage service availability, student access and maintenance windows. Changes are published to D1 and captured in the admin audit trail.</p></div><div class="ad-ops-hero-actions"><a class="ad-btn" href="index.html" target="_blank" rel="noopener">Preview student site ↗</a><button type="button" class="ad-btn" id="opsAuditBtn">View audit history</button></div></div>' +
      '<div class="ad-ops-stats">' +
        stat("Website maintenance", webActive ? "ACTIVE" : "OFF", website.maintenanceMode ? "Manual maintenance lock" : website.maintenanceStartsAt ? "Scheduled window configured" : "No active maintenance window", webActive ? "is-danger" : "is-good") +
        stat("Student sections", active + "/" + FEATURES.length + " live", locked + " locked · " + (FEATURES.length-active-locked) + " off", "is-good") +
        stat("Course access", (COURSES.length-restrictedCourses) + "/" + COURSES.length + " available", restrictedCourses + " locked or disabled", restrictedCourses ? "is-warn" : "is-good") +
        stat("Read-only mode", website.readOnlyMode ? "ON" : "OFF", website.readOnlyMode ? "Student write APIs are blocked" : "Student activity is enabled", website.readOnlyMode ? "is-warn" : "is-good") +
      '</div>' +
      '<form id="opsForm" class="ad-ops-form">' +
        '<section class="ad-card ad-ops-maintenance">' +
          '<div class="ad-ops-section-head"><div><span class="ad-ops-index">01 / AVAILABILITY</span><h3>Website maintenance</h3><p>Public pages display a maintenance screen. Admin Studio, login and account routes remain available.</p></div><span class="ad-badge ' + (webActive ? "is-red" : "is-green") + '">' + (webActive ? "Maintenance active" : "Public site available") + '</span></div>' +
          '<div class="ad-ops-toggle-row"><div><strong>Enable maintenance now</strong><small>Overrides the scheduled window until switched off.</small></div><label class="ad-switch"><input type="checkbox" name="webMaintenance"' + (website.maintenanceMode ? " checked" : "") + (canWrite ? "" : " disabled") + '><span></span></label></div>' +
          '<div class="ad-grid-2 ad-ops-grid"><div class="ad-field"><label>Scheduled start (local time)</label><input class="ad-input" type="datetime-local" name="webStartsAt" value="' + esc(localInput(website.maintenanceStartsAt)) + '"' + (canWrite ? "" : " disabled") + '></div><div class="ad-field"><label>Scheduled end (local time)</label><input class="ad-input" type="datetime-local" name="webEndsAt" value="' + esc(localInput(website.maintenanceEndsAt)) + '"' + (canWrite ? "" : " disabled") + '></div></div>' +
          '<div class="ad-field"><label>Public maintenance message</label><textarea class="ad-textarea" name="webMaintenanceMessage" rows="2" maxlength="500"' + (canWrite ? "" : " disabled") + '>' + esc(website.maintenanceMessage || "") + '</textarea></div>' +
          '<p class="ad-ops-note"><b>Recovery safeguard:</b> Admin Studio, login and account pages are exempt from the public maintenance screen.</p>' +
        '</section>' +
        '<section class="ad-card"><div class="ad-ops-section-head"><div><span class="ad-ops-index">02 / FEATURE ACCESS</span><h3>Student-facing sections</h3><p>On makes a section available. Locked displays your lock message. Off hides navigation and blocks mapped public APIs.</p></div><span class="ad-badge is-accent">On · Locked · Off</span></div>' +
          '<div class="ad-ops-table-wrap"><table class="ad-table ad-ops-table"><thead><tr><th>Section</th><th>Purpose</th><th>Access mode</th><th>Lock message</th></tr></thead><tbody>' +
            FEATURES.map((f) => '<tr><td><strong>' + esc(f[1]) + '</strong></td><td>' + esc(f[2]) + '</td><td>' + modeSelect("feature_" + f[0], getMode(website.featureModes, f[0]), canWrite) + '</td><td><input class="ad-input ad-ops-message" name="featureMessage_' + f[0] + '" value="' + esc(website.featureMessages[f[0]] || "") + '" placeholder="Optional student message"' + (canWrite ? "" : " disabled") + '></td></tr>').join("") +
          '</tbody></table></div>' +
          '<p class="ad-ops-note"><b>Safety:</b> Off removes the entry point and returns unavailable responses for the mapped public APIs. Locked keeps the entry visible but prevents access.</p>' +
        '</section>' +
        '<section class="ad-card"><div class="ad-ops-section-head"><div><span class="ad-ops-index">03 / CURRICULUM ACCESS</span><h3>Course availability</h3><p>Lock or remove a course from student access without deleting syllabus, notes or progress.</p></div><span class="ad-badge is-accent">7 courses</span></div>' +
          '<div class="ad-ops-course-grid">' +
            COURSES.map((c) => '<div class="ad-ops-course"><div><b>' + esc(c[0]) + '</b><span>' + esc(c[1]) + '</span></div>' + modeSelect("course_" + c[0], getMode(website.courseModes, c[0]), canWrite) + '<input class="ad-input" name="courseMessage_' + c[0] + '" value="' + esc(website.courseMessages[c[0]] || "") + '" placeholder="Optional lock message"' + (canWrite ? "" : " disabled") + '></div>').join("") +
          '</div><p class="ad-ops-note"><b>Data protection:</b> Content and student progress are preserved when a course is locked or off.</p>' +
        '</section>' +
        '<section class="ad-grid-2">' +
          '<div class="ad-card"><div class="ad-ops-section-head"><div><span class="ad-ops-index">04 / INCIDENT CONTROL</span><h3>Read-only mode</h3><p>Pause student write activity during a data migration or incident.</p></div></div>' +
            '<div class="ad-ops-toggle-row"><div><strong>Block student write requests</strong><small>Student POST / PUT / PATCH / DELETE APIs pause. Admin APIs remain available.</small></div><label class="ad-switch"><input type="checkbox" name="readOnlyMode"' + (website.readOnlyMode ? " checked" : "") + (canWrite ? "" : " disabled") + '><span></span></label></div>' +
            '<div class="ad-field"><label>Read-only notice</label><textarea class="ad-textarea" name="readOnlyMessage" rows="2"' + (canWrite ? "" : " disabled") + '>' + esc(website.readOnlyMessage || "") + '</textarea></div>' +
          '</div>' +
          '<div class="ad-card"><div class="ad-ops-section-head"><div><span class="ad-ops-index">05 / ANDROID AVAILABILITY</span><h3>Android app maintenance</h3><p>Separate app maintenance settings sent through remote config.</p></div></div>' +
            '<div class="ad-ops-toggle-row"><div><strong>Enable Android maintenance lock</strong><small>Does not affect website availability.</small></div><label class="ad-switch"><input type="checkbox" name="androidMaintenance"' + (android.maintenanceMode ? " checked" : "") + (canAndroidWrite ? "" : " disabled") + '><span></span></label></div>' +
            '<div class="ad-grid-2 ad-ops-grid"><div class="ad-field"><label>Scheduled start (local)</label><input class="ad-input" type="datetime-local" name="androidStartsAt" value="' + esc(localInput(android.maintenanceStartsAt)) + '"' + (canAndroidWrite ? "" : " disabled") + '></div><div class="ad-field"><label>Scheduled end (local)</label><input class="ad-input" type="datetime-local" name="androidEndsAt" value="' + esc(localInput(android.maintenanceEndsAt)) + '"' + (canAndroidWrite ? "" : " disabled") + '></div></div>' +
            '<div class="ad-field"><label>Android maintenance message</label><textarea class="ad-textarea" name="androidMaintenanceMessage" rows="2"' + (canAndroidWrite ? "" : " disabled") + '>' + esc(android.maintenanceMessage || "") + '</textarea></div>' +
          '</div>' +
        '</section>' +
        '<div class="ad-ops-savebar"><div><strong>Publish platform controls</strong><small>Updates take effect on the next request. Settings are revisioned and audit logged.</small></div>' +
          (canWrite ? '<button type="submit" class="ad-btn is-primary" id="opsPublishBtn">Publish controls ↗</button>' : '<span class="ad-badge is-amber">Read-only access</span>') +
        '</div>' +
      '</form>';

    host.querySelector("#opsAuditBtn")?.addEventListener("click", () => ctx.navigate("audit"));
    host.querySelector("#opsForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!canWrite) return;
      const fd = new FormData(event.currentTarget);
      const nextWebMaintenance = fd.get("webMaintenance") === "on";
      const nextReadOnly = fd.get("readOnlyMode") === "on";
      if (nextWebMaintenance && !website.maintenanceMode &&
          !await ctx.confirmDialog({ title: "Enable public maintenance?", message: "Public student pages and public APIs will show maintenance responses. Admin, login and account routes remain available.", confirmLabel: "Enable maintenance", danger: true })) return;
      if (nextReadOnly && !website.readOnlyMode &&
          !await ctx.confirmDialog({ title: "Enable student read-only mode?", message: "Student writes, progress updates and reward submissions will pause. Admin APIs remain available.", confirmLabel: "Enable read-only mode", danger: true })) return;

      try {
        const nextFeatureModes = { ...website.featureModes };
        const nextFeatureMessages = { ...website.featureMessages };
        FEATURES.forEach((f) => {
          nextFeatureModes[f[0]] = getMode({ value: fd.get("feature_" + f[0]) }, "value");
          nextFeatureMessages[f[0]] = String(fd.get("featureMessage_" + f[0]) || "").trim().slice(0, 240);
        });
        const nextCourseModes = { ...website.courseModes };
        const nextCourseMessages = { ...website.courseMessages };
        COURSES.forEach((c) => {
          nextCourseModes[c[0]] = getMode({ value: fd.get("course_" + c[0]) }, "value");
          nextCourseMessages[c[0]] = String(fd.get("courseMessage_" + c[0]) || "").trim().slice(0, 240);
        });
        const webStartsAt = isoInput(fd.get("webStartsAt"));
        const webEndsAt = isoInput(fd.get("webEndsAt"));
        if (webEndsAt && !webStartsAt) throw new Error("Set a website maintenance start before its end.");
        if (webStartsAt && webEndsAt && Date.parse(webEndsAt) <= Date.parse(webStartsAt)) throw new Error("Website maintenance end must be after its start.");
        const androidStartsAt = isoInput(fd.get("androidStartsAt"));
        const androidEndsAt = isoInput(fd.get("androidEndsAt"));
        if (androidEndsAt && !androidStartsAt) throw new Error("Set an Android maintenance start before its end.");
        if (androidStartsAt && androidEndsAt && Date.parse(androidEndsAt) <= Date.parse(androidStartsAt)) throw new Error("Android maintenance end must be after its start.");

        const nextWebsite = {
          ...website,
          maintenanceMode: nextWebMaintenance,
          maintenanceStartsAt: webStartsAt,
          maintenanceEndsAt: webEndsAt,
          maintenanceMessage: String(fd.get("webMaintenanceMessage") || "").trim().slice(0, 500),
          readOnlyMode: nextReadOnly,
          readOnlyMessage: String(fd.get("readOnlyMessage") || "").trim().slice(0, 500),
          featureModes: nextFeatureModes,
          featureMessages: nextFeatureMessages,
          courseModes: nextCourseModes,
          courseMessages: nextCourseMessages,
          featureFlags: {
            ...(website.featureFlags || {}),
            exams: nextFeatureModes.exams !== "off",
            compiler: nextFeatureModes.compiler !== "off",
            daily: nextFeatureModes.daily !== "off",
            interview: nextFeatureModes.interview !== "off",
            vault: nextFeatureModes.promptVault !== "off",
            walkthrough: nextFeatureModes.conceptFlow !== "off",
            collabNotes: nextFeatureModes.studyNotes !== "off"
          }
        };
        const nextAndroid = canAndroidWrite ? {
          ...android,
          maintenanceMode: fd.get("androidMaintenance") === "on",
          maintenanceStartsAt: androidStartsAt,
          maintenanceEndsAt: androidEndsAt,
          maintenanceMessage: String(fd.get("androidMaintenanceMessage") || "").trim().slice(0, 500)
        } : android;
        if (canAndroidWrite && nextAndroid.maintenanceMode && !android.maintenanceMode &&
            !await ctx.confirmDialog({ title: "Enable Android maintenance?", message: "The app will receive a maintenance lock through remote configuration. The website remains available.", confirmLabel: "Enable Android maintenance", danger: true })) return;
        const turningOff = (website.maintenanceMode && !nextWebMaintenance) || (website.readOnlyMode && !nextReadOnly) || (canAndroidWrite && android.maintenanceMode && !nextAndroid.maintenanceMode);
        if (turningOff && !nextWebMaintenance && !nextReadOnly && !nextAndroid.maintenanceMode &&
            !await ctx.confirmDialog({ title: "Restore normal platform access?", message: "This reopens the services controlled by the maintenance switches. Section and course locks remain unchanged.", confirmLabel: "Restore access" })) return;

        await ctx.api("/api/v1/admin/settings", { method: "PUT", body: canAndroidWrite ? { websiteConfig: nextWebsite, androidConfig: nextAndroid } : { websiteConfig: nextWebsite } });
        ctx.toast("Platform controls published. New access rules are now active.");
        await ctx.navigate("platform-controls");
      } catch (error) {
        ctx.toast("Could not publish platform controls: " + (error.message || "Unknown error"), "error");
      }
    });
  });
})();
