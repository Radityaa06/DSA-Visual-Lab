const ADMIN_EMAIL = "jyothiradithya6675@gmail.com";
const ACCESS_ISSUER = "https://orange-term-fe90.cloudflareaccess.com";
const ACCESS_AUD = "7ece9615c2c766e47b73d5559ef411b036b8e296ae4c1419b7f7b774fc245cf0";
const JWKS_URL = ACCESS_ISSUER + "/cdn-cgi/access/certs";
const encoder = new TextEncoder();
const ADMIN_HTML = "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"theme-color\" content=\"#0b1220\"><title>TraceLab · Admin Studio</title>\n<style>\n:root{color-scheme:dark;--bg:#0b1220;--side:#0d1728;--panel:#121f32;--panel2:#17263c;--line:#293b54;--muted:#93a5bd;--text:#e8eef7;--blue:#82cfff;--gold:#e8c77d;--green:#8ce0b1;--red:#f2a4a4}\n*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 70% -15%,#203654 0,transparent 45%),var(--bg);color:var(--text);font:14px Inter,ui-sans-serif,system-ui,-apple-system,sans-serif}button,input,select,textarea{font:inherit}button{cursor:pointer}.shell{min-height:100vh;display:grid;grid-template-columns:238px minmax(0,1fr)}aside{position:sticky;top:0;height:100vh;background:rgba(10,19,33,.94);border-right:1px solid var(--line);padding:24px 16px;display:flex;flex-direction:column;gap:24px}.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:16px}.logoMark{width:36px;height:36px;border-radius:11px;background:linear-gradient(135deg,#a4e4ff,#7188ee);color:#0b1728;display:grid;place-items:center;font-weight:900}.logo small{display:block;font-size:10px;letter-spacing:.14em;color:var(--muted);font-weight:700;margin-top:3px}.navLabel{font-size:10px;color:#6f839e;letter-spacing:.16em;font-weight:800;margin:2px 9px}.nav{display:grid;gap:6px}.nav button{border:1px solid transparent;background:transparent;color:#9dafc6;text-align:left;padding:11px 12px;border-radius:9px;display:flex;align-items:center;gap:11px}.nav button.active,.nav button:hover{background:#172840;border-color:#2b4563;color:#eaf5ff}.navIcon{width:20px;text-align:center;color:var(--blue);font-size:15px}.asideBottom{margin-top:auto}.env{border:1px solid #5e512e;background:#282416;color:#e9d69c;padding:12px;border-radius:10px;font-size:11px;line-height:1.55}.env b{display:block;letter-spacing:.1em;margin-bottom:4px}.sideUser{margin-top:12px;padding:10px;border-top:1px solid var(--line);color:var(--muted);font-size:11px;overflow-wrap:anywhere}.main{min-width:0;padding:30px clamp(18px,4vw,48px) 50px;max-width:1600px;width:100%;margin:0 auto}.top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:22px}.eyebrow{color:var(--blue);font-size:10px;font-weight:800;letter-spacing:.18em;text-transform:uppercase}.top h1{font-size:clamp(27px,3vw,36px);letter-spacing:-.04em;margin:8px 0 5px}.muted{color:var(--muted)}.top p{margin:0;color:var(--muted)}.topActions{display:flex;gap:9px;align-items:center;flex-wrap:wrap}.userPill,.tag{border:1px solid var(--line);background:#101d30;color:#c6d4e6;border-radius:30px;padding:8px 11px;font-size:11px}.btn{border:1px solid #3a506b;background:#172840;color:#e9f2ff;padding:9px 12px;border-radius:8px;font-weight:650}.btn:hover{border-color:#8acfff;background:#1c3552}.btn.primary{background:#c3eaff;border-color:#c3eaff;color:#102034}.btn.primary:hover{background:#e0f5ff}.btn:disabled{opacity:.5;cursor:not-allowed}.btn.danger{border-color:#68404a;color:#ffc1c1;background:#291923}.notice{border:1px solid #65552e;background:#282416;color:#efdda7;border-radius:11px;padding:13px 15px;margin-bottom:20px;line-height:1.5;font-size:12px}.notice b{letter-spacing:.08em}.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:18px 0 26px}.stat{background:linear-gradient(145deg,#17263b,#111d2f);border:1px solid var(--line);border-radius:12px;padding:16px}.statHead{display:flex;justify-content:space-between;align-items:center;color:var(--muted);font-size:11px}.statIcon{color:var(--blue);font-size:16px}.stat strong{display:block;font-size:29px;letter-spacing:-.04em;margin-top:8px}.stat small{color:var(--muted);font-size:10px}.sectionHead{display:flex;justify-content:space-between;align-items:center;gap:14px;margin:0 0 14px}.sectionHead h2{font-size:17px;margin:0}.toolbar{display:flex;gap:8px;flex-wrap:wrap}.field{background:#0c1728;border:1px solid #334861;color:#e8eef7;border-radius:8px;padding:10px 11px;min-width:0}.field:focus,textarea:focus{outline:2px solid #70bfff;outline-offset:1px}.search{width:min(280px,100%)}.cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.card{background:linear-gradient(145deg,#17263a,#111d2f);border:1px solid var(--line);border-radius:12px;padding:16px;color:inherit;text-align:left;transition:.15s;min-width:0}.card:hover{border-color:#78bfe9;transform:translateY(-2px)}.cardTop{display:flex;justify-content:space-between;align-items:center;gap:10px}.code{font-weight:800;letter-spacing:.02em}.status{font-size:9px;text-transform:uppercase;letter-spacing:.08em;border-radius:30px;padding:5px 8px;background:#3b301d;color:#f1d99f}.status.published{background:#16372b;color:#91e2b7}.cardName{color:#c1cee0;margin:15px 0 12px;font-size:13px}.cardFoot{display:flex;justify-content:space-between;gap:8px;color:var(--muted);font-size:10px;border-top:1px solid #293b54;padding-top:11px}.panel{background:linear-gradient(145deg,#15243a,#101b2d);border:1px solid var(--line);border-radius:12px;padding:17px;margin-bottom:15px}.hidden{display:none!important}.detailTop{display:flex;justify-content:space-between;align-items:center;gap:14px;margin-bottom:14px}.detailTop h2{margin:6px 0;font-size:22px}.versions{display:grid;gap:8px}.version{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;text-align:left;background:#0d192a;border:1px solid #30445f;border-radius:9px;padding:12px;color:var(--text)}.version.active,.version:hover{border-color:#7bc7f2;background:#142942}.version small{display:block;color:var(--muted);font-size:10px;margin-top:4px}.versionMeta{display:flex;align-items:center;gap:9px}.contentHead{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:18px 0 9px}.contentHead h3{margin:0;font-size:14px}pre{white-space:pre-wrap;word-break:break-word;max-height:420px;overflow:auto;background:#091321;border:1px solid #253951;border-radius:10px;padding:16px;color:#c9d9eb;font:12px/1.6 ui-monospace,SFMono-Regular,monospace;margin:0}.editorArea{width:100%;min-height:360px;resize:vertical;background:#091321;color:#dce9f8;border:1px solid #38516d;border-radius:9px;padding:14px;font:12px/1.6 ui-monospace,monospace}.editorTools{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px}.help{font-size:11px;color:var(--muted);line-height:1.5}.message{font-size:11px;color:var(--green)}.auditList{display:grid;gap:9px}.auditItem{border:1px solid var(--line);background:#0e1a2b;border-radius:9px;padding:13px}.auditTop{display:flex;justify-content:space-between;gap:10px;align-items:center}.auditItem p{margin:8px 0 0;color:var(--muted);font-size:11px;line-height:1.5}.tableWrap{overflow:auto;border:1px solid var(--line);border-radius:10px}table{border-collapse:collapse;width:100%;min-width:650px;background:#111e30}th,td{text-align:left;padding:12px;border-bottom:1px solid #293b54;font-size:12px}th{color:#91a5bf;font-size:10px;text-transform:uppercase;letter-spacing:.1em}td{color:#d8e3f1}.empty{padding:28px;text-align:center;color:var(--muted);border:1px dashed #3b506a;border-radius:10px}.footer{margin-top:24px;color:#71839d;font-size:10px}.toast{position:fixed;right:22px;bottom:22px;max-width:360px;padding:13px 16px;background:#17372b;border:1px solid #367957;color:#b8f0d0;border-radius:10px;box-shadow:0 12px 40px #0008;z-index:5}.toast.error{background:#351e24;border-color:#814451;color:#ffd0d0}\n@media(max-width:1050px){.shell{grid-template-columns:205px minmax(0,1fr)}.cards{grid-template-columns:repeat(2,minmax(0,1fr))}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:680px){.shell{grid-template-columns:1fr}aside{position:relative;height:auto;padding:13px 16px;gap:12px;border-right:0;border-bottom:1px solid var(--line)}.nav{grid-template-columns:repeat(3,1fr)}.nav button{justify-content:center;padding:9px 5px;font-size:11px}.navIcon{display:none}.navLabel,.asideBottom{display:none}.main{padding:20px 14px 35px}.top{flex-direction:column}.cards{grid-template-columns:1fr}.stats{gap:8px}.stat{padding:12px}.stat strong{font-size:24px}.sectionHead,.detailTop{align-items:flex-start;flex-direction:column}.toolbar{width:100%}.search{width:100%;max-width:none}}\n\n/* TraceLab Admin Studio refresh — warm light workspace */\n:root{color-scheme:light;--bg:#f4f6fa;--side:#ffffff;--panel:#ffffff;--panel2:#f8fafc;--line:#e4e8f0;--muted:#68758a;--text:#172033;--blue:#3459d5;--gold:#8a6419;--green:#16784b;--red:#b42335}\nbody{background:#f4f6fa;color:var(--text);font-family:Inter,ui-sans-serif,system-ui,-apple-system,sans-serif}\n.shell{grid-template-columns:252px minmax(0,1fr);background:#f4f6fa}\naside{background:#fff;border-right:1px solid #e5e9f1;padding:27px 17px;box-shadow:2px 0 14px rgba(22,34,58,.025)}\n.logo{font-size:18px;color:#172033}.logoMark{background:#243e9a;color:#fff;border-radius:12px;width:40px;height:40px}.logo small{color:#7b8799}\n.navLabel{color:#929bad;margin:8px 10px 10px}\n.nav{gap:5px}.nav button{color:#536178;padding:12px 13px;border-radius:10px;font-weight:600}.nav button.active,.nav button:hover{background:#edf2ff;border-color:#dce5ff;color:#2545ae}.navIcon{color:#526bd0}\n.env{border:1px solid #dce5ff;background:#f1f5ff;color:#334c9b;border-radius:12px;padding:14px;font-size:11px}.sideUser{border-color:#edf0f5;color:#7b8799}\n.main{max-width:1660px;padding:34px clamp(22px,4vw,58px) 60px}\n.top{align-items:center;margin-bottom:25px}.eyebrow{color:#526bd0;letter-spacing:.15em}.top h1{font-size:34px;font-weight:760;color:#172033;letter-spacing:-.045em;margin:7px 0 6px}.top p{color:#6c788b}\n.userPill,.tag{background:#fff;border-color:#e2e7ef;color:#536178}\n.btn{background:#fff;border-color:#dce2ec;color:#344158;border-radius:9px;padding:10px 14px;box-shadow:0 1px 2px rgba(20,30,55,.035)}.btn:hover{background:#f6f8fc;border-color:#aab8d7}.btn.primary{background:#294bbd;border-color:#294bbd;color:#fff;box-shadow:0 3px 8px rgba(41,75,189,.16)}.btn.primary:hover{background:#203fa7}\n.notice{background:#fff9e9;border:1px solid #f0dfad;color:#76591b;border-radius:12px;padding:12px 15px;font-size:12px;margin-bottom:22px}\n.stats{gap:14px;margin:18px 0 32px}.stat{background:#fff;border:1px solid #e5e9f1;border-radius:14px;padding:19px;box-shadow:0 3px 12px rgba(25,39,70,.035)}.statHead{color:#758197;font-size:10px;font-weight:750;letter-spacing:.07em}.statIcon{color:#526bd0}.stat strong{color:#18233a;font-size:32px;margin-top:12px}.stat small{color:#8792a4}\n.sectionHead h2{font-size:19px;color:#172033}.field{background:#fff;border:1px solid #dce2ec;color:#172033;border-radius:9px;padding:11px 12px}.field::placeholder{color:#9aa4b3}.field:focus,textarea:focus{outline:3px solid rgba(82,107,208,.15);border-color:#7187df}\n.cards{grid-template-columns:repeat(3,minmax(0,1fr));gap:15px}.card{background:#fff;border:1px solid #e4e8f0;border-radius:14px;padding:19px;color:#172033;box-shadow:0 2px 9px rgba(25,39,70,.025);transition:transform .16s,box-shadow .16s,border-color .16s}.card:hover{border-color:#9aacec;transform:translateY(-2px);box-shadow:0 8px 22px rgba(31,54,120,.08)}.cardName{color:#6b778a;margin:13px 0 16px}.cardFoot{border-color:#edf0f5;color:#8490a2}.status{background:#fff5dc;color:#8a6419}.status.published{background:#e8f7ef;color:#16784b}\n.panel{background:#fff;border:1px solid #e5e9f1;border-radius:14px;padding:20px;box-shadow:0 2px 9px rgba(25,39,70,.025)}\n.version{background:#f8faff;border-color:#e3e8f2;color:#172033}.version.active,.version:hover{border-color:#9aacec;background:#f0f4ff}\npre{background:#f7f9fc;border:1px solid #e5e9f1;color:#26344c;border-radius:12px}.editorArea{background:#f8faff!important;color:#172033!important;border-color:#dfe5ef!important}\n.help,.muted{color:#738096}.footer{color:#98a1b1}\n.toast{background:#172033;color:#fff}\n@media(max-width:900px){.shell{grid-template-columns:1fr}aside{position:relative;height:auto;padding:14px 16px;gap:12px;border-right:0;border-bottom:1px solid #e5e9f1}.nav{display:flex;overflow-x:auto}.nav button{white-space:nowrap}.asideBottom{display:none}.main{padding:22px 16px 40px}.cards{grid-template-columns:repeat(2,minmax(0,1fr))}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}}\n@media(max-width:560px){.cards{grid-template-columns:1fr}.top{display:block}.topActions{margin-top:16px}.sectionHead{align-items:flex-start;flex-direction:column}.sectionHead .toolbar{width:100%}.search{flex:1;width:100%}}\n\n\n.guideIntro{background:#f0f5ff;border:1px solid #dbe5ff;border-radius:12px;padding:15px 17px;margin:14px 0 18px;color:#203b91}\n.guideIntro p{margin:6px 0 0;color:#52627d;font-size:13px;line-height:1.5}\n.guidedTop{display:grid;grid-template-columns:minmax(180px,1fr) auto;gap:9px;align-items:end;max-width:760px}\n.guidedTop label{grid-column:1/-1}\n.guidedFields{margin-top:18px;max-width:850px}\n.guidedFields>label{display:block;margin-bottom:6px}\n.guidedFields>.field{width:100%;max-width:620px}\n.topicHeader{display:flex;align-items:center;justify-content:space-between;margin:22px 0 10px}\n.topicRow{display:flex;gap:9px;align-items:center;margin:8px 0;max-width:760px}\n.topicRow input{flex:1;min-width:0}\n.topicRow button{flex:none}\n.advancedJson{margin-top:20px;border-top:1px solid #e5e9f1;padding-top:14px}\n.advancedJson summary{cursor:pointer;color:#65738a;font-size:12px;font-weight:650}\n.advancedJson textarea{width:100%;min-height:300px;margin-top:10px}\n.dangerText{color:#a33b45;margin-top:14px}\n@media(max-width:600px){.guidedTop{grid-template-columns:1fr}.guidedTop label{grid-column:auto}.topicRow{align-items:stretch}.topicRow button{padding:8px}}\n\n\n.guidedTabs{display:flex;gap:7px;flex-wrap:wrap;margin:14px 0 18px;border-bottom:1px solid #e5e9f1;padding-bottom:12px}\n.guidedTab{border:1px solid #dfe5ef;background:#fff;color:#526078;padding:9px 13px;border-radius:9px;font-size:12px;font-weight:650;cursor:pointer}\n.guidedTab.active{background:#edf2ff;border-color:#cbd7ff;color:#294bbd}\n.guidedPane{min-height:100px}\n.recordCard{border:1px solid #e4e9f1;background:#fbfcff;border-radius:11px;padding:14px;margin:10px 0;max-width:900px}\n.recordGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}\n.recordField label{display:block;font-size:11px;color:#718097;margin-bottom:5px}\n.recordField input,.recordField textarea{width:100%;box-sizing:border-box}\n.recordField.full{grid-column:1/-1}\n.recordField textarea{min-height:76px;resize:vertical}\n.recordActions{display:flex;justify-content:space-between;align-items:center;margin-top:10px}\n.recordCard h4{margin:0 0 10px;font-size:13px}\n@media(max-width:600px){.recordGrid{grid-template-columns:1fr}.recordField.full{grid-column:auto}.guidedTabs{overflow-x:auto;flex-wrap:nowrap}.guidedTab{white-space:nowrap}}\n\n</style></head>\n<body><div class=\"shell\"><aside>\n<div class=\"logo\"><span class=\"logoMark\">T</span><span>TraceLab<small>ADMIN STUDIO</small></span></div>\n<div><div class=\"navLabel\">WORKSPACE</div><nav class=\"nav\"><button id=\"navOverview\" class=\"active\"><span class=\"navIcon\">▦</span>Overview</button><button id=\"navSubjects\"><span class=\"navIcon\">↻</span>Course Updates</button><button id=\"navAudit\"><span class=\"navIcon\">◷</span>Audit log</button><button id=\"navWebsite\"><span class=\"navIcon\">⚙</span>Website controls</button><button id=\"navStudents\"><span class=\"navIcon\">♙</span>Students</button></nav></div>\n<div class=\"asideBottom\"><div class=\"env\"><b>TEST ENVIRONMENT</b>Drafts + test publishing<br>Test database only<br>Production disconnected</div><div class=\"sideUser\" id=\"sideUser\">Checking admin session…</div></div>\n</aside>\n<main class=\"main\">\n<header class=\"top\"><div><div class=\"eyebrow\">TRACELAB / ADMINISTRATION</div><h1 id=\"pageTitle\">Workspace overview</h1><p id=\"pageSubtitle\">Your courses, content releases and learning platform settings.</p></div><div class=\"topActions\"><span class=\"userPill\" id=\"user\">Verifying session…</span><button class=\"btn\" id=\"refresh\">↻ Refresh</button><button class=\"btn primary\" id=\"backupAll\">↓ Full backup</button></div></header>\n<div class=\"notice\"><b>TEST WORKSPACE</b> · Changes here stay in the isolated test environment. Production student website is not connected.</div>\n<section id=\"overviewView\">\n<div class=\"stats\"><div class=\"stat\"><div class=\"statHead\"><span>COURSE SUBJECTS</span><span class=\"statIcon\">▤</span></div><strong id=\"subjects\">—</strong><small>Registered subjects</small></div><div class=\"stat\"><div class=\"statHead\"><span>CONTENT VERSIONS</span><span class=\"statIcon\">◫</span></div><strong id=\"versionsTotal\">—</strong><small>Immutable snapshots</small></div><div class=\"stat\"><div class=\"statHead\"><span>PUBLISHED</span><span class=\"statIcon\">✓</span></div><strong id=\"published\">—</strong><small>Live versions</small></div><div class=\"stat\"><div class=\"statHead\"><span>DRAFT SUBJECTS</span><span class=\"statIcon\">✎</span></div><strong id=\"drafts\">—</strong><small>Not published</small></div></div>\n<div class=\"sectionHead\"><div><h2>Your courses</h2><p class=\"muted\" style=\"margin:5px 0 0\">Select a course to manage its lessons, videos, code and versions.</p></div><div class=\"toolbar\"><button class=\"btn primary\" id=\"addSubject\">+ Add subject</button><input class=\"field search\" id=\"search\" placeholder=\"Search code or name…\"><select class=\"field\" id=\"statusFilter\" aria-label=\"Filter by status\"><option value=\"all\">All statuses</option><option value=\"draft\">Draft</option><option value=\"published\">Published</option></select></div></div><div class=\"cards\" id=\"cards\"><div class=\"empty\">Loading course subjects…</div></div>\n</section>\n<section id=\"detailView\" class=\"hidden\"><div class=\"detailTop\"><div><div class=\"eyebrow\">Course updates</div><h2 id=\"subjectTitle\"></h2><p class=\"muted\" id=\"subjectStatus\"></p></div><div class=\"toolbar\"><button class=\"btn\" id=\"exportSubject\">↓ Export JSON</button><button class=\"btn\" id=\"archiveSubject\">Archive subject</button><button class=\"btn\" id=\"back\">← All subjects</button></div></div>\n<div class=\"panel\"><div class=\"sectionHead\"><h2>Update history</h2><span class=\"tag\" id=\"versionCount\"></span></div><div class=\"versions\" id=\"versionList\"></div></div>\n<div class=\"contentHead\"><h3 id=\"snapshotTitle\">Content snapshot</h3><div class=\"toolbar\"><span class=\"tag\" id=\"snapshotStatus\">Select a version</span><button class=\"btn hidden\" id=\"rollbackVersion\">Restore this update</button><button class=\"btn primary hidden\" id=\"publishVersion\">Release to test</button></div></div><pre id=\"snapshot\">Choose an update below to preview its content.</pre>\n<div class=\"panel\" style=\"margin-top:15px\"><div class=\"sectionHead\"><h2>Edit course content</h2><span class=\"tag\">Saves as a new update</span></div><p class=\"help\">Use the guided editor to change unit names and topics. Save to create a new course update; earlier updates stay available if you need to recover them.</p><div class=\"toolbar\" style=\"margin:12px 0\"><button class=\"btn\" id=\"editButton\">✎ Start editing course</button><button class=\"btn\" id=\"importJsonButton\">↑ Import course JSON</button><input id=\"jsonFileInput\" type=\"file\" accept=\".json,application/json\" class=\"hidden\" aria-label=\"Choose JSON file\"><span class=\"help\">Already have a course backup? Import its JSON file here.</span></div><div id=\"editor\" class=\"hidden\"><div class=\"guideIntro\"><b>Guided course editor</b><p>Make changes using simple fields. Select a unit, edit its name and topics, then save your update. Your previous version stays safe.</p></div><div id=\"guidedEditor\"><div class=\"guidedTabs\"><button class=\"guidedTab active\" data-guided-tab=\"units\">Units &amp; topics</button><button class=\"guidedTab\" data-guided-tab=\"videos\">Video lectures</button><button class=\"guidedTab\" data-guided-tab=\"labs\">Practical labs</button><button class=\"guidedTab\" data-guided-tab=\"code\">Code examples</button></div><section class=\"guidedPane\" id=\"guidedPaneUnits\"><div class=\"guidedTop\"><label class=\"help\" for=\"guidedUnitSelect\">Choose a unit</label><select class=\"field\" id=\"guidedUnitSelect\"></select><button class=\"btn\" id=\"addUnit\">＋ Add unit</button></div><div class=\"guidedFields\"><label class=\"help\" for=\"guidedUnitTitle\">Unit name</label><input class=\"field\" id=\"guidedUnitTitle\" placeholder=\"Enter unit name\"><div class=\"topicHeader\"><b>Topics in this unit</b><button class=\"btn\" id=\"addTopic\">＋ Add topic</button></div><div id=\"guidedTopics\"></div><button class=\"btn dangerText\" id=\"removeUnit\">Remove this unit</button></div></div></section><section class=\"guidedPane hidden\" id=\"guidedPaneVideos\"><div class=\"guidedTop\"><label class=\"help\" for=\"videoMapSelect\">Video topic</label><select class=\"field\" id=\"videoMapSelect\"></select><button class=\"btn\" id=\"addVideo\">＋ Add video</button></div><div id=\"guidedVideos\"></div></section><section class=\"guidedPane hidden\" id=\"guidedPaneLabs\"><div class=\"guidedTop\"><label class=\"help\" for=\"labMapSelect\">Practical lab</label><select class=\"field\" id=\"labMapSelect\"></select><button class=\"btn\" id=\"addLab\">＋ Add lab</button></div><div id=\"guidedLabs\"></div></section><section class=\"guidedPane hidden\" id=\"guidedPaneCode\"><div class=\"guidedTop\"><label class=\"help\" for=\"codeMapSelect\">Code example</label><select class=\"field\" id=\"codeMapSelect\"></select><button class=\"btn\" id=\"addCode\">＋ Add example</button></div><div id=\"guidedCode\"></div></section></div><details class=\"advancedJson\"><summary>Advanced: edit raw JSON</summary><div class=\"toolbar\" style=\"margin:12px 0\"><button class=\"btn\" id=\"formatJson\">Format JSON</button><button class=\"btn\" id=\"validateJson\">Validate JSON</button></div><textarea class=\"editorArea\" id=\"editorContent\" spellcheck=\"false\" aria-label=\"Advanced JSON editor\"></textarea></details><div class=\"editorTools\"><span id=\"saveMessage\" class=\"help\">No unsaved draft.</span><div class=\"toolbar\"><button class=\"btn\" id=\"cancelEdit\">Cancel</button><button class=\"btn primary\" id=\"saveDraft\">Save course update</button></div></div></div></div>\n</section>\n<section id=\"websiteView\" class=\"hidden\"><div class=\"sectionHead\"><div><h2>Website controls</h2><p class=\"muted\">Test-environment settings and student-facing announcements.</p></div></div><div class=\"panel\"><h3>Site settings</h3><p class=\"help\">These settings are stored in the test database only. The production website does not read them yet.</p><label class=\"help\" for=\"siteTitle\">Site title</label><input class=\"field\" id=\"siteTitle\" placeholder=\"TraceLab\"><label class=\"help\" for=\"bannerText\">Announcement banner text</label><textarea class=\"field\" id=\"bannerText\" rows=\"3\" style=\"width:100%;margin:8px 0\" placeholder=\"Optional banner text\"></textarea><label class=\"help\"><input type=\"checkbox\" id=\"maintenanceMode\"> Maintenance mode (test setting only)</label><div style=\"margin-top:12px\"><button class=\"btn primary\" id=\"saveSettings\">Save website settings</button></div></div><div class=\"panel\" style=\"margin-top:16px\"><h3>Announcements</h3><div class=\"grid2\"><input class=\"field\" id=\"announcementTitle\" placeholder=\"Announcement title\"><select class=\"field\" id=\"announcementAudience\"><option value=\"all\">All students</option><option value=\"CSE205\">CSE205 only</option><option value=\"CSE202\">CSE202 only</option></select></div><textarea class=\"field\" id=\"announcementBody\" rows=\"3\" style=\"width:100%;margin:8px 0\" placeholder=\"Announcement message\"></textarea><button class=\"btn primary\" id=\"createAnnouncement\">Create announcement</button><div id=\"announcementList\" class=\"auditList\" style=\"margin-top:14px\">Loading…</div></div></section><section id=\"studentsView\" class=\"hidden\"><div class=\"panel\"><h2>Student management</h2><span class=\"tag\">Pending student authentication</span><p class=\"muted\">Student accounts, individual progress, enrolment and cross-device sync are not enabled. This environment currently authenticates administrators only. No student records are being fabricated or collected.</p><p class=\"help\">Next requirement: choose a student identity provider and sign-in flow, then migrate progress with student consent.</p></div></section><section id=\"auditView\" class=\"hidden\"><div class=\"sectionHead\"><div><h2>Admin activity</h2><p class=\"muted\">Immutable records of draft version creation.</p></div><div class=\"toolbar\"><select class=\"field\" id=\"auditSubject\"><option value=\"\">All subjects</option></select><button class=\"btn\" id=\"refreshAudit\">↻ Refresh log</button></div></div><div id=\"auditList\" class=\"auditList\"><div class=\"empty\">Loading audit events…</div></div></section>\n<p class=\"footer\">TraceLab Admin Studio · Secure admin access · Isolated test workspace</p>\n</main></div><div id=\"toast\" class=\"toast hidden\" role=\"status\"></div>\n<script>\n(function(){\nvar rows=[],activeSubject=null,latestVersion=0,selectedContent=null,selectedVersion=null,toastTimer=null,guidedUnitsKey=null,guidedUnits=[],guidedUnitIndex=0,advancedMode=false;\nfunction $(id){return document.getElementById(id)}\nfunction esc(v){return String(v==null?\"\":v).replace(/[&<>\"']/g,function(c){return {\"&\":\"&amp;\",\"<\":\"&lt;\",\">\":\"&gt;\",'\"':\"&quot;\",\"'\":\"&#39;\"}[c]})}\nfunction toast(msg,error){var el=$(\"toast\");el.textContent=msg;el.classList.toggle(\"error\",!!error);el.classList.remove(\"hidden\");clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.classList.add(\"hidden\")},3800)}\nasync function api(path,opts){var r=await fetch(path,Object.assign({credentials:\"same-origin\",headers:{accept:\"application/json\"}},opts||{}));var data={};try{data=await r.json()}catch(e){}if(!r.ok)throw Error(data.message||data.error||(\"HTTP \"+r.status));return data}\nfunction setPage(which){[\"overview\",\"detail\",\"audit\",\"website\",\"students\"].forEach(function(k){$(k+\"View\").classList.toggle(\"hidden\",k!==which)});[\"Overview\",\"Subjects\",\"Audit\",\"Website\",\"Students\"].forEach(function(k){var b=$(\"nav\"+k);if(b)b.classList.toggle(\"active\",(which===\"overview\"&&k===\"Overview\")||(which===\"detail\"&&k===\"Subjects\")||(which===\"audit\"&&k===\"Audit\")||(which===\"website\"&&k===\"Website\")||(which===\"students\"&&k===\"Students\"))});$(\"pageTitle\").textContent=which===\"audit\"?\"Admin activity\":which===\"detail\"?\"Course updates\":which===\"website\"?\"Website controls\":which===\"students\"?\"Student management\":\"Course control center\";$(\"pageSubtitle\").textContent=which===\"website\"?\"Manage test-environment settings and announcements.\":which===\"students\"?\"Student identity integration is not enabled yet.\":which===\"audit\"?\"Review who created each draft version.\":which===\"detail\"?\"Review changes, restore earlier content and release approved updates.\":\"Manage course content, review versions and inspect activity.\"}\nfunction draw(){var q=$(\"search\").value.toLowerCase().trim(),filter=$(\"statusFilter\").value;var list=rows.filter(function(s){var match=(s.subjectCode+\" \"+s.displayName).toLowerCase().includes(q);var status=Number(s.isPublished)?\"published\":\"draft\";return match&&(filter===\"all\"||filter===status)});$(\"cards\").innerHTML=list.length?list.map(function(s){return '<button class=\"card\" data-code=\"'+esc(s.subjectCode)+'\"><div class=\"cardTop\"><span class=\"code\">'+esc(s.subjectCode)+'</span><span class=\"status '+(s.isPublished?\"published\":\"\")+'\">'+(s.isPublished?\"Published\":\"Draft\")+'</span></div><div class=\"cardName\">'+esc(s.displayName||s.subjectCode)+'</div><div class=\"cardFoot\"><span>'+Number(s.versionCount||0)+' version(s)</span><span>Latest v'+esc(s.latestVersion||\"—\")+'　↗</span></div></button>'}).join(\"\"):'<div class=\"empty\">No subjects match these filters.</div>';Array.prototype.forEach.call($(\"cards\").querySelectorAll(\"[data-code]\"),function(b){b.onclick=function(){openSubject(b.dataset.code)}})}\nasync function loadSubjects(){var d=await api(\"/admin/subjects\");rows=d.subjects||[];$(\"subjects\").textContent=rows.length;$(\"versionsTotal\").textContent=rows.reduce(function(n,s){return n+Number(s.versionCount||0)},0);$(\"published\").textContent=rows.filter(function(s){return !!s.isPublished}).length;$(\"drafts\").textContent=rows.filter(function(s){return !s.isPublished}).length;$(\"auditSubject\").innerHTML='<option value=\"\">All subjects</option>'+rows.map(function(s){return '<option value=\"'+esc(s.subjectCode)+'\">'+esc(s.subjectCode)+'</option>'}).join(\"\");draw()}\nfunction selectVersion(v){selectedVersion=v;selectedContent=v.content;$(\"snapshotTitle\").textContent=activeSubject+\" · Version \"+v.version;$(\"snapshotStatus\").textContent=v.status+\" · \"+(v.sha256?v.sha256.slice(0,12)+\"…\":\"checksum unavailable\");$(\"snapshot\").textContent=JSON.stringify(v.content,null,2);$(\"publishVersion\").classList.toggle(\"hidden\",v.status!==\"draft\");$(\"rollbackVersion\").classList.toggle(\"hidden\",v.status===\"draft\");$(\"publishVersion\").disabled=false;Array.prototype.forEach.call($(\"versionList\").querySelectorAll(\"[data-version]\"),function(b){b.classList.toggle(\"active\",b.dataset.version===v.versionId)})}\nasync function openSubject(code){activeSubject=code;selectedContent=null;selectedVersion=null;latestVersion=0;$(\"editor\").classList.add(\"hidden\");$(\"versionList\").innerHTML='<div class=\"empty\">Loading versions…</div>';$(\"snapshot\").textContent=\"Loading selected subject…\";$(\"snapshotStatus\").textContent=\"Loading\";setPage(\"detail\");$(\"subjectTitle\").textContent=code;try{var d=await api(\"/admin/subjects/\"+encodeURIComponent(code));if(d.subjectCode!==code)throw Error(\"Subject response mismatch\");$(\"subjectTitle\").textContent=d.subjectCode+\" · \"+(d.displayName||d.subjectCode);$(\"subjectStatus\").textContent=(d.isPublished?\"Published\":\"Unpublished\") +\" · \"+d.versions.length+\" stored version(s)\";latestVersion=d.versions.reduce(function(n,v){return Math.max(n,Number(v.version)||0)},0);$(\"versionCount\").textContent=d.versions.length+\" versions\";$(\"versionList\").innerHTML=d.versions.map(function(v){return '<button class=\"version\" data-version=\"'+esc(v.versionId)+'\"><span><b>Version '+esc(v.version)+'</b><small>'+esc(v.versionId)+' · '+esc(v.createdAt||\"timestamp unavailable\")+'</small></span><span class=\"versionMeta\"><span class=\"status\">'+esc(v.status)+'</span><span class=\"muted\">›</span></span></button>'}).join(\"\")||'<div class=\"empty\">No versions stored.</div>';Array.prototype.forEach.call($(\"versionList\").querySelectorAll(\"[data-version]\"),function(b){b.onclick=function(){var v=d.versions.find(function(x){return x.versionId===b.dataset.version});if(v)selectVersion(v)}});if(d.versions.length)selectVersion(d.versions[0]);else{$(\"snapshot\").textContent=\"No snapshot available\";$(\"snapshotStatus\").textContent=\"Empty\"}}catch(e){$(\"subjectStatus\").textContent=e.message;$(\"snapshot\").textContent=e.message;toast(e.message,true)}}\nasync function loadAudit(){var subject=$(\"auditSubject\").value,path=\"/admin/audit\"+(subject?\"?subjectCode=\"+encodeURIComponent(subject):\"\");$(\"auditList\").innerHTML='<div class=\"empty\">Loading audit records…</div>';try{var d=await api(path);var events=d.events||[];$(\"auditList\").innerHTML=events.length?events.map(function(e){return '<article class=\"auditItem\"><div class=\"auditTop\"><b>'+esc(e.action)+'</b><span class=\"tag\">'+esc(e.subjectCode)+'</span></div><p>Actor: '+esc(e.actor)+'<br>Version: '+esc(e.versionId)+'<br>Event: '+esc(e.createdAt||\"timestamp unavailable\")+'<br>Details: '+esc(JSON.stringify(e.details||{}))+'</p></article>'}).join(\"\"):'<div class=\"empty\">No audit events yet. Saving a draft will create the first event.</div>'}catch(e){$(\"auditList\").innerHTML='<div class=\"empty\">'+esc(e.message)+'</div>'}}\nfunction editorText(){return $(\"editorContent\").value}\nvar guidedContent=null,guidedVideoKey=null,guidedLabKey=null,guidedCodeKey=null,guidedVideoTopic=null,guidedLabIndex=0,guidedCodeName=null;\nfunction chooseKey(obj,re){return Object.keys(obj||{}).find(function(k){if(!re.test(k)||!obj[k]||typeof obj[k]!==\"object\")return false;var vals=Object.values(obj[k]);return vals.some(function(v){return Array.isArray(v)&&v.length&&v[0]&&typeof v[0]===\"object\"&&(\"id\" in v[0])&&(\"start\" in v[0]||\"url\" in v[0])})})||null}\nfunction initGuided(c){guidedContent=JSON.parse(JSON.stringify(c));guidedUnitsKey=findUnitsKey(c);guidedUnits=guidedUnitsKey?JSON.parse(JSON.stringify(c.declarations[guidedUnitsKey])):[];guidedUnitIndex=0;guidedVideoKey=chooseKey(c.declarations,/VIDEO|videoResources/i);guidedLabKey=chooseKey(c.declarations,/LABS|^labs$/i);guidedCodeKey=chooseKey(c.declarations,/CODE|EXAMPLES/i);guidedVideoTopic=null;guidedLabIndex=0;guidedCodeName=null;advancedMode=false;renderGuided();renderVideoEditor();renderLabEditor();renderCodeEditor()}\nfunction setGuidedTab(tab){document.querySelectorAll(\".guidedTab\").forEach(function(b){b.classList.toggle(\"active\",b.dataset.guidedTab===tab)});[\"Units\",\"Videos\",\"Labs\",\"Code\"].forEach(function(n){$(\"guidedPane\"+n).classList.toggle(\"hidden\",n.toLowerCase()!==tab)})}\ndocument.querySelectorAll(\".guidedTab\").forEach(function(b){b.onclick=function(){setGuidedTab(b.dataset.guidedTab)}});\nfunction findUnitsKey(c){var d=c&&c.declarations;if(!d||typeof d!==\"object\")return null;var keys=Object.keys(d);for(var i=0;i<keys.length;i++){var v=d[keys[i]];if(Array.isArray(v)&&v.length&&v.every(function(u){return Array.isArray(u)&&typeof u[0]===\"string\"&&Array.isArray(u[1])}))return keys[i]}return null}\nfunction initGuided(c){guidedUnitsKey=findUnitsKey(c);guidedUnits=guidedUnitsKey?JSON.parse(JSON.stringify(c.declarations[guidedUnitsKey])):[];guidedUnitIndex=0;advancedMode=false;renderGuided()}\nfunction renderGuided(){var select=$(\"guidedUnitSelect\"),title=$(\"guidedUnitTitle\"),topics=$(\"guidedTopics\"),has=!!guidedUnitsKey;if(!has){select.innerHTML='<option>No editable unit list found</option>';select.disabled=true;title.disabled=true;topics.innerHTML='<div class=\"empty\">This course does not use the standard unit/topic structure. Open Advanced: edit raw JSON to make changes.</div>';return}select.disabled=false;title.disabled=false;select.innerHTML=guidedUnits.map(function(u,i){return '<option value=\"'+i+'\">Unit '+(i+1)+' — '+esc(u[0]||\"Untitled unit\")+'</option>'}).join(\"\");if(!guidedUnits.length){title.value=\"\";topics.innerHTML='<div class=\"empty\">No units yet. Choose Add unit to start.</div>';return}guidedUnitIndex=Math.max(0,Math.min(guidedUnitIndex,guidedUnits.length-1));select.value=String(guidedUnitIndex);title.value=guidedUnits[guidedUnitIndex][0]||\"\";topics.innerHTML=guidedUnits[guidedUnitIndex][1].map(function(t,i){return '<div class=\"topicRow\"><input class=\"field\" data-topic=\"'+i+'\" value=\"'+esc(t)+'\" aria-label=\"Topic '+(i+1)+'\"><button class=\"btn dangerText\" data-remove-topic=\"'+i+'\" aria-label=\"Remove topic\">Remove</button></div>'}).join(\"\")||'<div class=\"empty\">No topics in this unit yet. Choose Add topic.</div>'}\nfunction syncGuided(){if(!guidedUnitsKey)return;var c=JSON.parse(editorText());c.declarations=c.declarations||{};c.declarations[guidedUnitsKey]=guidedUnits;$(\"editorContent\").value=JSON.stringify(c,null,2)}\nfunction parseEditor(){var c=JSON.parse(editorText());if(!c||typeof c!==\"object\"||Array.isArray(c))throw Error(\"JSON must be an object\");if(c.subjectCode!==activeSubject)throw Error(\"subjectCode must remain \"+activeSubject);if(!advancedMode){c.declarations=c.declarations||{};if(guidedUnitsKey)c.declarations[guidedUnitsKey]=guidedUnits;if(guidedVideoKey){var videos=guidedContent.declarations[guidedVideoKey];Object.keys(videos).forEach(function(topic){(videos[topic]||[]).forEach(function(v){if(!v.id||!v.title||!v.start||!v.end)throw Error(\"Every video needs an ID, title, start and end timestamp\");var toSec=function(x){if(!/^\\\\d{1,2}:\\\\d{2}(?::\\\\d{2})?$/.test(x))throw Error(\"Invalid timestamp: \"+x+\" (use MM:SS or HH:MM:SS)\");return x.split(\":\").map(Number).reduce(function(a,n){return a*60+n},0)};if(toSec(v.end)<=toSec(v.start))throw Error(\"Video end timestamp must be after its start timestamp\")})});c.declarations[guidedVideoKey]=videos}if(guidedLabKey)c.declarations[guidedLabKey]=guidedContent.declarations[guidedLabKey];if(guidedCodeKey)c.declarations[guidedCodeKey]=guidedContent.declarations[guidedCodeKey]}return c}\n\n$(\"addSubject\").onclick=async function(){var code=prompt(\"New subject code (for example CSE401):\");if(!code)return;var name=prompt(\"Subject display name:\",code);if(name===null)return;try{await api(\"/admin/subjects\",{method:\"POST\",headers:{\"content-type\":\"application/json\"},body:JSON.stringify({subjectCode:code.trim().toUpperCase(),displayName:name.trim()})});await loadSubjects();toast(\"Subject created with an empty starter draft\")}catch(e){toast(e.message,true)}};\n$(\"archiveSubject\").onclick=async function(){if(!activeSubject||!confirm(\"Archive \"+activeSubject+\"? It will be hidden from the active subject list but its versions remain preserved.\"))return;try{await api(\"/admin/subjects/\"+encodeURIComponent(activeSubject)+\"/archive\",{method:\"POST\",headers:{\"content-type\":\"application/json\"},body:\"{}\"});activeSubject=null;await loadSubjects();setPage(\"overview\");toast(\"Subject archived; version history preserved\")}catch(e){toast(e.message,true)}};\n$(\"rollbackVersion\").onclick=async function(){if(!selectedVersion||selectedVersion.status===\"draft\")return;if(!confirm(\"Create a new draft copied from version \"+selectedVersion.version+\"? Existing versions will remain unchanged.\"))return;try{var d=await api(\"/admin/subjects/\"+encodeURIComponent(activeSubject)+\"/rollback\",{method:\"POST\",headers:{\"content-type\":\"application/json\"},body:JSON.stringify({versionId:selectedVersion.versionId})});await loadSubjects();await openSubject(activeSubject);toast(\"Restored as a new course update v\"+d.version)}catch(e){toast(e.message,true)}};\n$(\"navOverview\").onclick=function(){setPage(\"overview\")};$(\"navSubjects\").onclick=function(){setPage(\"overview\")};$(\"navAudit\").onclick=function(){setPage(\"audit\");loadAudit()};$(\"navWebsite\").onclick=function(){setPage(\"website\");loadSettings();loadAnnouncements()};$(\"navStudents\").onclick=function(){setPage(\"students\")};\nasync function loadSettings(){try{var d=await api(\"/admin/settings\");var s=d.settings||{};$(\"siteTitle\").value=s.siteTitle||\"TraceLab\";$(\"bannerText\").value=s.bannerText||\"\";$(\"maintenanceMode\").checked=!!s.maintenanceMode}catch(e){toast(e.message,true)}}\nasync function loadAnnouncements(){try{var d=await api(\"/admin/announcements\");var a=d.announcements||[];$(\"announcementList\").innerHTML=a.length?a.map(function(x){return '<article class=\"auditItem\"><b>'+esc(x.title)+'</b> · '+esc(x.audience)+' · '+(x.isActive?\"Active\":\"Inactive\")+'<p>'+esc(x.body)+'</p><button class=\"btn\" data-ann=\"'+esc(x.announcementId)+'\" data-active=\"'+(x.isActive?\"1\":\"0\")+'\">'+(x.isActive?\"Deactivate\":\"Activate\")+'</button></article>'}).join(\"\"):'<div class=\"empty\">No announcements yet.</div>';Array.prototype.forEach.call($(\"announcementList\").querySelectorAll(\"[data-ann]\"),function(b){b.onclick=async function(){try{await api(\"/admin/announcements/\"+encodeURIComponent(b.dataset.ann),{method:\"PATCH\",headers:{\"content-type\":\"application/json\"},body:JSON.stringify({isActive:b.dataset.active!==\"1\"})});await loadAnnouncements();toast(\"Announcement updated\")}catch(e){toast(e.message,true)}}})}catch(e){$(\"announcementList\").textContent=e.message}}\n$(\"saveSettings\").onclick=async function(){try{await api(\"/admin/settings\",{method:\"PUT\",headers:{\"content-type\":\"application/json\"},body:JSON.stringify({settings:{siteTitle:$(\"siteTitle\").value,bannerText:$(\"bannerText\").value,maintenanceMode:$(\"maintenanceMode\").checked}})});toast(\"Test website settings saved\")}catch(e){toast(e.message,true)}};\n$(\"createAnnouncement\").onclick=async function(){try{await api(\"/admin/announcements\",{method:\"POST\",headers:{\"content-type\":\"application/json\"},body:JSON.stringify({title:$(\"announcementTitle\").value,body:$(\"announcementBody\").value,audience:$(\"announcementAudience\").value})});$(\"announcementTitle\").value=\"\";$(\"announcementBody\").value=\"\";await loadAnnouncements();toast(\"Announcement created in test database\")}catch(e){toast(e.message,true)}};\n$(\"backupAll\").onclick=async function(){try{var d=await api(\"/admin/backup\");var blob=new Blob([JSON.stringify(d,null,2)],{type:\"application/json\"});var a=document.createElement(\"a\");a.href=URL.createObjectURL(blob);a.download=\"tracelab-test-backup-\"+new Date().toISOString().slice(0,10)+\".json\";a.click();URL.revokeObjectURL(a.href);toast(\"Full test backup downloaded\")}catch(e){toast(e.message,true)}};\n$(\"back\").onclick=function(){setPage(\"overview\")};$(\"refresh\").onclick=async function(){try{await loadSubjects();if(activeSubject&& !$(\"detailView\").classList.contains(\"hidden\"))await openSubject(activeSubject);toast(\"Dashboard data refreshed\")}catch(e){toast(e.message,true)}};$(\"search\").oninput=draw;$(\"statusFilter\").onchange=draw;\n$(\"importJsonButton\").onclick=function(){$(\"jsonFileInput\").click()};\n$(\"jsonFileInput\").onchange=async function(){var file=this.files&&this.files[0];if(!file)return;try{if(file.size>1024*1024)throw Error(\"JSON file exceeds the 1 MiB upload limit\");var parsed=JSON.parse(await file.text());var content=parsed&&parsed.content&&typeof parsed.content===\"object\"?parsed.content:parsed;if(!content||typeof content!==\"object\"||Array.isArray(content))throw Error(\"JSON must contain a course content object\");if(content.subjectCode!==activeSubject)throw Error(\"This file is for \"+(content.subjectCode||\"an unknown subject\")+\". Open \"+content.subjectCode+\" before importing.\");$(\"editorContent\").value=JSON.stringify(content,null,2);initGuided(content);$(\"editor\").classList.remove(\"hidden\");$(\"saveMessage\").textContent=\"Imported \"+file.name+\" · validated for \"+activeSubject+\" · not saved yet\";toast(\"JSON imported. Review it, then Save as new draft.\");}catch(e){toast(\"Import failed: \"+e.message,true)}finally{this.value=\"\"}};\n$(\"publishVersion\").onclick=async function(){if(!selectedVersion||selectedVersion.status!==\"draft\")return;if(!confirm(\"Release \"+activeSubject+\" update \"+selectedVersion.version+\" to the TEST API? This does not update the production student website.\"))return;var b=$(\"publishVersion\");b.disabled=true;try{var d=await api(\"/admin/subjects/\"+encodeURIComponent(activeSubject)+\"/publish\",{method:\"POST\",headers:{\"content-type\":\"application/json\",\"accept\":\"application/json\"},body:JSON.stringify({versionId:selectedVersion.versionId,confirmPublish:true})});toast(\"Released \"+d.versionId+\" to test API\");await loadSubjects();await openSubject(activeSubject)}catch(e){toast(\"Publish failed: \"+e.message,true)}finally{b.disabled=false}};\n$(\"editButton\").onclick=function(){if(!selectedContent){toast(\"Select a version first\",true);return}$(\"editorContent\").value=JSON.stringify(selectedContent,null,2);initGuided(selectedContent);$(\"saveMessage\").textContent=\"Editing a copy. Original version is unchanged.\";$(\"editor\").classList.remove(\"hidden\")};\nfunction renderVideoEditor(){var sel=$(\"videoMapSelect\"),box=$(\"guidedVideos\"),obj=guidedVideoKey&&guidedContent.declarations[guidedVideoKey];if(!obj){sel.innerHTML=\"<option>No video records found</option>\";sel.disabled=true;box.innerHTML='<div class=\"empty\">This course has no video mapping in its saved data.</div>';return}var keys=Object.keys(obj);sel.disabled=false;sel.innerHTML=keys.map(function(k){return '<option value=\"'+esc(k)+'\">'+esc(k)+'</option>'}).join(\"\");if(!keys.length){box.innerHTML='<div class=\"empty\">No video topics are mapped yet.</div>';return}if(!guidedVideoTopic||!obj[guidedVideoTopic])guidedVideoTopic=keys[0];sel.value=guidedVideoTopic;var list=obj[guidedVideoTopic]||[];box.innerHTML=list.map(function(v,i){return '<article class=\"recordCard\"><h4>Video '+(i+1)+'</h4><div class=\"recordGrid\">'+[\"id\",\"title\",\"channel\",\"start\",\"end\",\"focus\",\"basis\"].map(function(k){return '<div class=\"recordField '+(k===\"focus\"?\"full\":\"\")+'\"><label>'+k+'</label><input class=\"field\" data-video=\"'+i+'\" data-field=\"'+k+'\" value=\"'+esc(v[k]||\"\")+'\"></div>'}).join(\"\")+'</div><div class=\"recordActions\"><span class=\"help\">Timestamp format: HH:MM:SS or MM:SS</span><button class=\"btn dangerText\" data-remove-video=\"'+i+'\">Remove video</button></div></article>'}).join(\"\")||'<div class=\"empty\">No videos mapped to this topic. Add one to begin.</div>'}\nfunction renderLabEditor(){var sel=$(\"labMapSelect\"),box=$(\"guidedLabs\"),list=guidedLabKey&&guidedContent.declarations[guidedLabKey];if(!Array.isArray(list)){sel.innerHTML=\"<option>No practical labs found</option>\";sel.disabled=true;box.innerHTML='<div class=\"empty\">This course has no lab list in its saved data.</div>';return}sel.disabled=false;sel.innerHTML=list.map(function(x,i){return '<option value=\"'+i+'\">Lab '+(i+1)+' — '+esc(x[0]||\"Untitled lab\")+'</option>'}).join(\"\");if(!list.length){box.innerHTML='<div class=\"empty\">No labs yet. Add one to begin.</div>';return}guidedLabIndex=Math.max(0,Math.min(guidedLabIndex,list.length-1));sel.value=String(guidedLabIndex);var lab=list[guidedLabIndex];var labels=[\"Lab title\",\"Objective / task\",\"Instructions / concept\",\"Starter code or identifier\",\"Expected output / notes\"];box.innerHTML='<article class=\"recordCard\"><h4>Lab '+(guidedLabIndex+1)+' details</h4><div class=\"recordGrid\">'+lab.map(function(v,i){return '<div class=\"recordField '+(i===2||i===3||i===4?\"full\":\"\")+'\"><label>'+ (labels[i]||(\"Field \"+(i+1)))+'</label>'+(String(v).length>100||i>=2?'<textarea class=\"field\" data-lab-field=\"'+i+'\">'+esc(v)+'</textarea>':'<input class=\"field\" data-lab-field=\"'+i+'\" value=\"'+esc(v)+'\">')+'</div>'}).join(\"\")+'</div><div class=\"recordActions\"><span class=\"help\">Edits apply to this new course update.</span><button class=\"btn dangerText\" id=\"removeCurrentLab\">Remove lab</button></div></article>'}\nfunction renderCodeEditor(){var sel=$(\"codeMapSelect\"),box=$(\"guidedCode\"),obj=guidedCodeKey&&guidedContent.declarations[guidedCodeKey];if(!obj||typeof obj!==\"object\"||Array.isArray(obj)){sel.innerHTML=\"<option>No code examples found</option>\";sel.disabled=true;box.innerHTML='<div class=\"empty\">This course has no code example map in its saved data.</div>';return}var keys=Object.keys(obj);sel.disabled=false;sel.innerHTML=keys.map(function(k){return '<option value=\"'+esc(k)+'\">'+esc(k)+'</option>'}).join(\"\");if(!keys.length){box.innerHTML='<div class=\"empty\">No examples yet. Add one to begin.</div>';return}if(!guidedCodeName||!(guidedCodeName in obj))guidedCodeName=keys[0];sel.value=guidedCodeName;box.innerHTML='<article class=\"recordCard\"><h4>Example: '+esc(guidedCodeName)+'</h4><div class=\"recordField\"><label>Example name / topic</label><input class=\"field\" id=\"guidedCodeName\" value=\"'+esc(guidedCodeName)+'\"></div><div class=\"recordField\" style=\"margin-top:10px\"><label>Code / example content</label><textarea class=\"field\" id=\"guidedCodeValue\" style=\"min-height:250px;font-family:ui-monospace,monospace\">'+esc(obj[guidedCodeName])+'</textarea></div><div class=\"recordActions\"><span class=\"help\">Keep code syntax intact.</span><button class=\"btn dangerText\" id=\"removeCurrentCode\">Remove example</button></div></article>'}\n$(\"videoMapSelect\").onchange=function(){guidedVideoTopic=this.value;renderVideoEditor()};\n$(\"guidedVideos\").oninput=function(e){var t=e.target;if(t.dataset.video!==undefined){var arr=guidedContent.declarations[guidedVideoKey][guidedVideoTopic];arr[Number(t.dataset.video)][t.dataset.field]=t.value}};\n$(\"guidedVideos\").onclick=function(e){var b=e.target.closest(\"[data-remove-video]\");if(b){guidedContent.declarations[guidedVideoKey][guidedVideoTopic].splice(Number(b.dataset.removeVideo),1);renderVideoEditor()}};\n$(\"addVideo\").onclick=function(){if(!guidedVideoKey){toast(\"No video map exists for this course\",true);return}if(!guidedVideoTopic){guidedVideoTopic=Object.keys(guidedContent.declarations[guidedVideoKey])[0]}if(!guidedVideoTopic){toast(\"Add a video topic through advanced JSON first\",true);return}guidedContent.declarations[guidedVideoKey][guidedVideoTopic].push({id:\"\",title:\"\",channel:\"\",start:\"00:00\",end:\"00:00\",focus:\"\",basis:\"manual\"});renderVideoEditor()};\n$(\"labMapSelect\").onchange=function(){guidedLabIndex=Number(this.value)||0;renderLabEditor()};\n$(\"guidedLabs\").oninput=function(e){var t=e.target;if(t.dataset.labField!==undefined){guidedContent.declarations[guidedLabKey][guidedLabIndex][Number(t.dataset.labField)]=t.value}};\n$(\"guidedLabs\").onclick=function(e){if(e.target.id===\"removeCurrentLab\"){if(confirm(\"Remove this lab from the new course update?\")){guidedContent.declarations[guidedLabKey].splice(guidedLabIndex,1);guidedLabIndex=Math.max(0,guidedLabIndex-1);renderLabEditor()}}};\n$(\"addLab\").onclick=function(){if(!guidedLabKey){toast(\"No lab list exists for this course\",true);return}var sample=guidedContent.declarations[guidedLabKey][0];var length=Array.isArray(sample)?sample.length:4;var lab=Array.from({length:length},function(_,i){return i===0?\"New practical lab\":\"\"});guidedContent.declarations[guidedLabKey].push(lab);guidedLabIndex=guidedContent.declarations[guidedLabKey].length-1;renderLabEditor()};\n$(\"codeMapSelect\").onchange=function(){guidedCodeName=this.value;renderCodeEditor()};\n$(\"guidedCode\").oninput=function(e){if(e.target.id===\"guidedCodeName\"){var old=guidedCodeName;var val=e.target.value;if(val!==old){var obj=guidedContent.declarations[guidedCodeKey];obj[val]=obj[old];delete obj[old];guidedCodeName=val;var h=e.target.closest(\".recordCard\").querySelector(\"h4\");h.textContent=\"Example: \"+val}}else if(e.target.id===\"guidedCodeValue\"){guidedContent.declarations[guidedCodeKey][guidedCodeName]=e.target.value}};\n$(\"guidedCode\").onclick=function(e){if(e.target.id===\"removeCurrentCode\"&&confirm(\"Remove this code example from the new update?\")){delete guidedContent.declarations[guidedCodeKey][guidedCodeName];guidedCodeName=null;renderCodeEditor()}};\n$(\"addCode\").onclick=function(){if(!guidedCodeKey){toast(\"No code example map exists for this course\",true);return}var obj=guidedContent.declarations[guidedCodeKey];var name=\"new-example\";var n=1;while(name in obj){name=\"new-example-\"+(++n)}obj[name]=\"\";guidedCodeName=name;renderCodeEditor()};\n$(\"guidedUnitSelect\").onchange=function(){guidedUnitIndex=Number(this.value)||0;renderGuided()};\n$(\"guidedUnitTitle\").oninput=function(){if(guidedUnits[guidedUnitIndex]){guidedUnits[guidedUnitIndex][0]=this.value;var opt=$(\"guidedUnitSelect\").options[guidedUnitIndex];if(opt)opt.textContent=\"Unit \"+(guidedUnitIndex+1)+\" — \"+this.value}};\n$(\"guidedTopics\").oninput=function(e){var t=e.target;if(t&&t.dataset.topic!==undefined&&guidedUnits[guidedUnitIndex])guidedUnits[guidedUnitIndex][1][Number(t.dataset.topic)]=t.value};\n$(\"guidedTopics\").onclick=function(e){var b=e.target.closest(\"[data-remove-topic]\");if(b&&guidedUnits[guidedUnitIndex]){guidedUnits[guidedUnitIndex][1].splice(Number(b.dataset.removeTopic),1);renderGuided()}};\n$(\"addUnit\").onclick=function(){if(!guidedUnitsKey){toast(\"Use the advanced JSON editor for this course structure\",true);return}guidedUnits.push([\"New Unit\",[]]);guidedUnitIndex=guidedUnits.length-1;renderGuided()};\n$(\"addTopic\").onclick=function(){if(!guidedUnitsKey||!guidedUnits[guidedUnitIndex]){toast(\"Add or select a unit first\",true);return}guidedUnits[guidedUnitIndex][1].push(\"New topic\");renderGuided();var inputs=$(\"guidedTopics\").querySelectorAll(\"input\");if(inputs.length){inputs[inputs.length-1].focus();inputs[inputs.length-1].select()}};\n$(\"removeUnit\").onclick=function(){if(!guidedUnitsKey||!guidedUnits[guidedUnitIndex])return;if(!confirm(\"Remove this unit and all its topics from the new draft?\"))return;guidedUnits.splice(guidedUnitIndex,1);guidedUnitIndex=Math.max(0,guidedUnitIndex-1);renderGuided()};\n$(\"editor\").querySelector(\".advancedJson\").addEventListener(\"toggle\",function(){if(this.open){advancedMode=true}else{try{var c=JSON.parse(editorText());initGuided(c)}catch(e){toast(\"JSON is not valid yet: \"+e.message,true)}}});\n$(\"formatJson\").onclick=function(){try{$(\"editorContent\").value=JSON.stringify(parseEditor(),null,2);$(\"saveMessage\").textContent=\"JSON formatted\"}catch(e){toast(e.message,true)}};\n$(\"validateJson\").onclick=function(){try{parseEditor();$(\"saveMessage\").textContent=\"Valid JSON · subjectCode matches \"+activeSubject;toast(\"Draft JSON is valid\")}catch(e){$(\"saveMessage\").textContent=e.message;toast(e.message,true)}};\n$(\"cancelEdit\").onclick=function(){$(\"editor\").classList.add(\"hidden\")};\n$(\"saveDraft\").onclick=async function(){var btn=$(\"saveDraft\");try{var content=parseEditor();btn.disabled=true;$(\"saveMessage\").textContent=\"Saving new version…\";var result=await api(\"/admin/subjects/\"+encodeURIComponent(activeSubject)+\"/versions\",{method:\"POST\",headers:{\"content-type\":\"application/json\",\"accept\":\"application/json\"},body:JSON.stringify({content:content,expectedLatestVersion:latestVersion})});$(\"editor\").classList.add(\"hidden\");await loadSubjects();await openSubject(activeSubject);toast(\"Course update saved: \"+result.versionId+\" · history recorded\");}catch(e){$(\"saveMessage\").textContent=\"Not saved: \"+e.message;toast(\"Draft not saved: \"+e.message,true)}finally{btn.disabled=false}};\n$(\"exportSubject\").onclick=function(){if(!selectedContent){toast(\"Select a version to export\",true);return}var blob=new Blob([JSON.stringify({subjectCode:activeSubject,version:selectedVersion.version,versionId:selectedVersion.versionId,status:selectedVersion.status,content:selectedContent},null,2)],{type:\"application/json\"});var a=document.createElement(\"a\");a.href=URL.createObjectURL(blob);a.download=activeSubject+\"-v\"+selectedVersion.version+\".json\";a.click();URL.revokeObjectURL(a.href)};\n$(\"refreshAudit\").onclick=loadAudit;$(\"auditSubject\").onchange=loadAudit;\n(async function(){try{var me=await api(\"/admin/whoami\");$(\"user\").textContent=me.identity.email;$(\"sideUser\").textContent=\"Signed in as \"+me.identity.email;await loadSubjects()}catch(e){$(\"user\").textContent=\"Session error\";$(\"sideUser\").textContent=\"Authentication error\";$(\"cards\").innerHTML='<div class=\"empty\">'+esc(e.message)+'. Refresh and sign in again.</div>';toast(e.message,true)}})();\n})();\n</script></body></html>";

function json(data, status = 200, cors = false) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer"
  };
  if (cors) {
    headers["access-control-allow-origin"] = "*";
    headers["access-control-allow-methods"] = "GET, OPTIONS";
    headers["access-control-allow-headers"] = "content-type";
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function decodeJsonPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function verifyAccessIdentity(request) {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) throw new Error("missing_access_token");

  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("malformed_access_token");

  const header = decodeJsonPart(parts[0]);
  const claims = decodeJsonPart(parts[1]);
  if (header.alg !== "RS256" || typeof header.kid !== "string") {
    throw new Error("unsupported_access_token");
  }

  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== ACCESS_ISSUER) throw new Error("invalid_issuer");
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(ACCESS_AUD)) throw new Error("invalid_audience");
  if (!Number.isFinite(claims.exp) || claims.exp <= now - 60) throw new Error("expired_access_token");
  if (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now + 60)) {
    throw new Error("token_not_yet_valid");
  }
  if (claims.iat !== undefined && (!Number.isFinite(claims.iat) || claims.iat > now + 60)) {
    throw new Error("invalid_issued_at");
  }

  const jwksResponse = await fetch(JWKS_URL, { headers: { accept: "application/json" }, cf: { cacheTtl: 300, cacheEverything: true } });
  if (!jwksResponse.ok) throw new Error("access_keys_unavailable");
  const jwks = await jwksResponse.json();
  const jwk = Array.isArray(jwks.keys) ? jwks.keys.find((key) => key.kid === header.kid && key.alg === "RS256" && key.use === "sig") : null;
  if (!jwk) throw new Error("access_signing_key_not_found");

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const signingInput = encoder.encode(parts[0] + "." + parts[1]);
  const signature = decodeBase64Url(parts[2]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, signature, signingInput);
  if (!valid) throw new Error("invalid_access_signature");

  const email = typeof claims.email === "string" ? claims.email.toLowerCase() : "";
  if (email !== ADMIN_EMAIL) throw new Error("admin_not_allowed");
  return { email, subject: claims.sub ?? null, expiresAt: claims.exp };
}


async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function createDraftVersion(request, env, identity, subjectCode) {
  const origin = request.headers.get("origin");
  const requestUrl = new URL(request.url);
  if (origin && origin !== requestUrl.origin) return json({ error: "origin_not_allowed" }, 403);
  if (request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "cross_site_request_denied" }, 403);
  if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
    return json({ error: "application_json_required" }, 415);
  }
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 1024 * 1024) return json({ error: "payload_too_large" }, 413);
  let raw;
  try { raw = await request.text(); } catch { return json({ error: "invalid_body" }, 400); }
  if (encoder.encode(raw).byteLength > 1024 * 1024) return json({ error: "payload_too_large" }, 413);
  let payload;
  try { payload = JSON.parse(raw); } catch { return json({ error: "invalid_json" }, 400); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
      !payload.content || typeof payload.content !== "object" || Array.isArray(payload.content)) {
    return json({ error: "content_object_required" }, 400);
  }
  const content = payload.content;
  if (typeof content.subjectCode !== "string" || content.subjectCode.toUpperCase() !== subjectCode) {
    return json({ error: "content_subject_mismatch" }, 400);
  }
  const normalizedContent = JSON.stringify(content);
  if (encoder.encode(normalizedContent).byteLength > 1024 * 1024) return json({ error: "content_too_large" }, 413);
  const subject = await env.DB.prepare("SELECT subject_code FROM subjects WHERE subject_code = ?").bind(subjectCode).first();
  if (!subject) return json({ error: "subject_not_found" }, 404);

  const latest = await env.DB.prepare(
    "SELECT version_number, version_id FROM subject_content_versions WHERE subject_code = ? ORDER BY version_number DESC LIMIT 1"
  ).bind(subjectCode).first();
  const latestVersion = Number(latest?.version_number || 0);
  if (payload.expectedLatestVersion !== undefined &&
      (!Number.isInteger(payload.expectedLatestVersion) || payload.expectedLatestVersion !== latestVersion)) {
    return json({ error: "version_conflict", expectedLatestVersion: payload.expectedLatestVersion, actualLatestVersion: latestVersion }, 409);
  }

  const versionNumber = latestVersion + 1;
  const versionId = "draft-" + crypto.randomUUID();
  const contentSha = await sha256Hex(normalizedContent);
  const sourceCommit = typeof content.sourceBlobSha === "string" && /^[a-f0-9]{40}$/i.test(content.sourceBlobSha)
    ? content.sourceBlobSha : "admin-edited";
  const auditId = crypto.randomUUID();
  try {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO subject_content_versions (version_id, subject_code, version_number, status, content_json, source_commit, content_sha256, created_by) " +
        "VALUES (?, ?, ?, 'draft', ?, ?, ?, ?)"
      ).bind(versionId, subjectCode, versionNumber, normalizedContent, sourceCommit, contentSha, identity.email),
      env.DB.prepare(
        "INSERT INTO admin_audit_log (audit_id, actor_identity, action, subject_code, version_id, details_json) " +
        "VALUES (?, ?, 'draft_version_created', ?, ?, ?)"
      ).bind(auditId, identity.email, subjectCode, versionId, JSON.stringify({
        versionNumber,
        previousVersionId: latest?.version_id || null,
        contentSha256: contentSha,
        contentBytes: encoder.encode(normalizedContent).byteLength
      }))
    ]);
  } catch (error) {
    return json({ error: "draft_save_failed", message: "The version may have changed concurrently; refresh and retry." }, 409);
  }
  return json({
    saved: true,
    subjectCode,
    versionId,
    version: versionNumber,
    status: "draft",
    sha256: contentSha,
    auditId
  }, 201);
}

async function handleAdmin(request, env, url) {
  let identity;
  try {
    identity = await verifyAccessIdentity(request);
  } catch {
    return json({ error: "access_denied" }, 403);
  }

  if (!["GET", "POST", "PUT", "PATCH"].includes(request.method)) return json({ error: "method_not_allowed" }, 405);
  if (url.pathname === "/admin" || url.pathname === "/admin/") return new Response(ADMIN_HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "same-origin" } });

  const createMatch = url.pathname.match(/^\/admin\/subjects\/([A-Za-z0-9_-]+)\/versions$/);
  if (createMatch && request.method === "POST") {
    return createDraftVersion(request, env, identity, createMatch[1].toUpperCase());
  }
  const publishMatch = url.pathname.match(/^\/admin\/subjects\/([A-Za-z0-9_-]+)\/publish$/);
  if (publishMatch && request.method === "POST") {
    if (request.headers.get("origin") !== url.origin || request.headers.get("sec-fetch-site") === "cross-site") {
      return json({ error: "cross_site_request_denied" }, 403);
    }
    if (!(request.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) {
      return json({ error: "application_json_required" }, 415);
    }
    let payload;
    try { payload = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
    const subjectCode = publishMatch[1].toUpperCase();
    if (!payload || payload.confirmPublish !== true || typeof payload.versionId !== "string" || payload.versionId.length > 128) {
      return json({ error: "explicit_publish_confirmation_required" }, 400);
    }
    const selected = await env.DB.prepare(
      "SELECT version_id, version_number, status FROM subject_content_versions WHERE subject_code = ? AND version_id = ?"
    ).bind(subjectCode, payload.versionId).first();
    if (!selected) return json({ error: "version_not_found_for_subject" }, 404);
    if (selected.status !== "draft") return json({ error: "only_draft_versions_can_be_published" }, 409);
    const auditId = crypto.randomUUID();
    try {
      await env.DB.batch([
        env.DB.prepare("UPDATE subject_content_versions SET status = 'archived' WHERE subject_code = ? AND status = 'published'").bind(subjectCode),
        env.DB.prepare("UPDATE subject_content_versions SET status = 'published' WHERE subject_code = ? AND version_id = ? AND status = 'draft'").bind(subjectCode, payload.versionId),
        env.DB.prepare("UPDATE subjects SET is_published = 1, published_version_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE subject_code = ?").bind(payload.versionId, subjectCode),
        env.DB.prepare("INSERT INTO admin_audit_log (audit_id, actor_identity, action, subject_code, version_id, details_json) VALUES (?, ?, 'version_published_to_test_api', ?, ?, ?)").bind(auditId, identity.email, subjectCode, payload.versionId, JSON.stringify({versionNumber:selected.version_number,environment:"test"}))
      ]);
    } catch {
      return json({ error: "publish_failed" }, 409);
    }
    return json({ published: true, environment: "test", subjectCode, versionId: payload.versionId, auditId }, 200);
  }

  if(url.pathname==="/admin/subjects"&&request.method==="POST"){
    if(request.headers.get("origin")!==url.origin||request.headers.get("sec-fetch-site")==="cross-site")return json({error:"cross_site_request_denied"},403);
    let p;try{p=await request.json()}catch{return json({error:"invalid_json"},400)}
    const code=typeof p?.subjectCode==="string"?p.subjectCode.toUpperCase():"";
    const name=typeof p?.displayName==="string"?p.displayName.trim():"";
    if(!/^[A-Z][A-Z0-9_-]{2,19}$/.test(code)||!name||name.length>120)return json({error:"invalid_subject"},400);
    const content={subjectCode:code,sourceBlobSha:"admin-created",declarations:{units:[],labs:[],videos:[],codeExamples:[]}};
    const versionId="draft-"+crypto.randomUUID(),auditId=crypto.randomUUID(),sha=await sha256Hex(JSON.stringify(content));
    try{await env.DB.batch([
      env.DB.prepare("INSERT INTO subjects(subject_code,display_name,is_active) VALUES(?,?,1)").bind(code,name),
      env.DB.prepare("INSERT INTO subject_content_versions(version_id,subject_code,version_number,status,content_json,source_commit,content_sha256,created_by) VALUES(?,?,1,'draft',?,?,?,?)").bind(versionId,code,JSON.stringify(content),"admin-created",sha,identity.email),
      env.DB.prepare("INSERT INTO admin_audit_log(audit_id,actor_identity,action,subject_code,version_id,details_json) VALUES(?,?,?,?,?,?)").bind(auditId,identity.email,"subject_created",code,versionId,JSON.stringify({displayName:name}))
    ])}catch{return json({error:"subject_create_failed_subject_may_exist"},409)}
    return json({created:true,subjectCode:code,versionId},201);
  }
  const archiveMatch=url.pathname.match(/^\/admin\/subjects\/([A-Za-z0-9_-]+)\/archive$/);
  if(archiveMatch&&request.method==="POST"){
    if(request.headers.get("origin")!==url.origin||request.headers.get("sec-fetch-site")==="cross-site")return json({error:"cross_site_request_denied"},403);
    const code=archiveMatch[1].toUpperCase();
    const result=await env.DB.prepare("UPDATE subjects SET is_active=0,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE subject_code=? AND is_active=1").bind(code).run();
    if(!result.meta?.changes)return json({error:"subject_not_found_or_already_archived"},404);
    await env.DB.prepare("INSERT INTO admin_audit_log(audit_id,actor_identity,action,subject_code,details_json) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),identity.email,"subject_archived",code,"{}").run();
    return json({archived:true,subjectCode:code});
  }
  const rollbackMatch=url.pathname.match(/^\/admin\/subjects\/([A-Za-z0-9_-]+)\/rollback$/);
  if(rollbackMatch&&request.method==="POST"){
    if(request.headers.get("origin")!==url.origin||request.headers.get("sec-fetch-site")==="cross-site")return json({error:"cross_site_request_denied"},403);
    let p;try{p=await request.json()}catch{return json({error:"invalid_json"},400)}
    if(typeof p?.versionId!=="string"||p.versionId.length>128)return json({error:"version_id_required"},400);
    const code=rollbackMatch[1].toUpperCase();
    const old=await env.DB.prepare("SELECT content_json,source_commit,version_number FROM subject_content_versions WHERE subject_code=? AND version_id=?").bind(code,p.versionId).first();
    if(!old)return json({error:"version_not_found"},404);
    const latest=await env.DB.prepare("SELECT MAX(version_number) AS n FROM subject_content_versions WHERE subject_code=?").bind(code).first();
    const version=Number(latest?.n||0)+1,id="draft-"+crypto.randomUUID(),audit=crypto.randomUUID(),sha=await sha256Hex(old.content_json);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO subject_content_versions(version_id,subject_code,version_number,status,content_json,source_commit,content_sha256,created_by) VALUES(?,?,?,'draft',?,?,?,?)").bind(id,code,version,old.content_json,old.source_commit,sha,identity.email),
      env.DB.prepare("INSERT INTO admin_audit_log(audit_id,actor_identity,action,subject_code,version_id,details_json) VALUES(?,?,?,?,?,?)").bind(audit,identity.email,"version_restored_as_draft",code,id,JSON.stringify({copiedFromVersion:p.versionId,sourceVersionNumber:old.version_number}))
    ]);
    return json({restored:true,subjectCode:code,versionId:id,version,status:"draft"},201);
  }
  if (url.pathname === "/admin/settings" && request.method === "GET") {
    const {results}=await env.DB.prepare("SELECT setting_key, setting_json FROM site_settings").all();
    const settings={}; for(const r of results||[]) settings[r.setting_key]=JSON.parse(r.setting_json);
    return json({settings});
  }
  if (url.pathname === "/admin/settings" && request.method === "PUT") {
    if(request.headers.get("origin")!==url.origin || request.headers.get("sec-fetch-site")==="cross-site") return json({error:"cross_site_request_denied"},403);
    let p; try{p=await request.json()}catch{return json({error:"invalid_json"},400)}
    const allowed=["siteTitle","bannerText","maintenanceMode"]; if(!p||!p.settings||typeof p.settings!=="object"||Object.keys(p.settings).some(k=>!allowed.includes(k)))return json({error:"invalid_settings"},400);
    const stmts=Object.entries(p.settings).map(([k,v])=>env.DB.prepare("INSERT INTO site_settings(setting_key,setting_json,updated_by,updated_at) VALUES(?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT(setting_key) DO UPDATE SET setting_json=excluded.setting_json,updated_by=excluded.updated_by,updated_at=excluded.updated_at").bind(k,JSON.stringify(v),identity.email));
    stmts.push(env.DB.prepare("INSERT INTO admin_audit_log(audit_id,actor_identity,action,details_json) VALUES(?,?,?,?)").bind(crypto.randomUUID(),identity.email,"site_settings_updated",JSON.stringify({keys:Object.keys(p.settings)})));
    await env.DB.batch(stmts); return json({saved:true});
  }
  if(url.pathname==="/admin/announcements" && request.method==="GET"){
    const {results}=await env.DB.prepare("SELECT announcement_id AS announcementId,title,body,audience,is_active AS isActive,starts_at AS startsAt,ends_at AS endsAt,created_at AS createdAt FROM announcements ORDER BY created_at DESC").all();
    return json({announcements:(results||[]).map(x=>({...x,isActive:!!x.isActive}))});
  }
  if(url.pathname==="/admin/announcements" && request.method==="POST"){
    if(request.headers.get("origin")!==url.origin || request.headers.get("sec-fetch-site")==="cross-site")return json({error:"cross_site_request_denied"},403);
    let p;try{p=await request.json()}catch{return json({error:"invalid_json"},400)}
    if(!p||typeof p.title!=="string"||!p.title.trim()||p.title.length>160||typeof p.body!=="string"||!p.body.trim()||p.body.length>4000||typeof p.audience!=="string"||!(/^(all|CSE[0-9]+|INT[0-9]+)$/.test(p.audience)))return json({error:"invalid_announcement"},400);
    const id=crypto.randomUUID(),audit=crypto.randomUUID();
    await env.DB.batch([env.DB.prepare("INSERT INTO announcements(announcement_id,title,body,audience,created_by) VALUES(?,?,?,?,?)").bind(id,p.title.trim(),p.body.trim(),p.audience,identity.email),env.DB.prepare("INSERT INTO admin_audit_log(audit_id,actor_identity,action,details_json) VALUES(?,?,?,?)").bind(audit,identity.email,"announcement_created",JSON.stringify({announcementId:id,audience:p.audience}))]);
    return json({created:true,announcementId:id},201);
  }
  const annMatch=url.pathname.match(/^\/admin\/announcements\/([a-f0-9-]+)$/);
  if(annMatch&&request.method==="PATCH"){
    if(request.headers.get("origin")!==url.origin || request.headers.get("sec-fetch-site")==="cross-site")return json({error:"cross_site_request_denied"},403);
    let p;try{p=await request.json()}catch{return json({error:"invalid_json"},400)}
    if(!p||typeof p.isActive!=="boolean")return json({error:"isActive_boolean_required"},400);
    const result=await env.DB.prepare("UPDATE announcements SET is_active=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE announcement_id=?").bind(p.isActive?1:0,annMatch[1]).run();
    if(!result.meta?.changes)return json({error:"announcement_not_found"},404);
    await env.DB.prepare("INSERT INTO admin_audit_log(audit_id,actor_identity,action,details_json) VALUES(?,?,?,?)").bind(crypto.randomUUID(),identity.email,"announcement_status_changed",JSON.stringify({announcementId:annMatch[1],isActive:p.isActive})).run();
    return json({updated:true});
  }
  if(url.pathname==="/admin/backup"&&request.method==="GET"){
    const [subjects,versions,settings,announcements,audit]=await Promise.all([
      env.DB.prepare("SELECT * FROM subjects ORDER BY subject_code").all(),
      env.DB.prepare("SELECT * FROM subject_content_versions ORDER BY subject_code,version_number").all(),
      env.DB.prepare("SELECT * FROM site_settings ORDER BY setting_key").all(),
      env.DB.prepare("SELECT * FROM announcements ORDER BY created_at").all(),
      env.DB.prepare("SELECT * FROM admin_audit_log ORDER BY created_at").all()
    ]);
    return json({backupType:"tracelab-test-database",exportedAt:new Date().toISOString(),subjects:subjects.results||[],versions:(versions.results||[]).map(v=>({...v,content_json:JSON.parse(v.content_json)})),settings:(settings.results||[]).map(v=>({...v,setting_json:JSON.parse(v.setting_json)})),announcements:announcements.results||[],audit:audit.results||[]});
  }
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);

  if (url.pathname === "/admin/audit" && request.method === "GET") {
    const subjectCode = url.searchParams.get("subjectCode");
    const rows = subjectCode
      ? await env.DB.prepare(
          "SELECT audit_id AS auditId, actor_identity AS actor, action, subject_code AS subjectCode, version_id AS versionId, details_json AS details, created_at AS createdAt FROM admin_audit_log WHERE subject_code = ? ORDER BY created_at DESC LIMIT 100"
        ).bind(subjectCode.toUpperCase()).all()
      : await env.DB.prepare(
          "SELECT audit_id AS auditId, actor_identity AS actor, action, subject_code AS subjectCode, version_id AS versionId, details_json AS details, created_at AS createdAt FROM admin_audit_log ORDER BY created_at DESC LIMIT 100"
        ).all();
    return json({ events: (rows.results || []).map((row) => ({ ...row, details: JSON.parse(row.details || "{}") })), count: rows.results?.length || 0 });
  }

  if (url.pathname === "/admin/whoami") {
    return json({ authenticated: true, identity: { email: identity.email, expiresAt: identity.expiresAt } });
  }

  if (url.pathname === "/admin/subjects") {
    const { results } = await env.DB.prepare(
      "SELECT s.subject_code AS subjectCode, s.display_name AS displayName, s.is_active AS isActive, s.is_published AS isPublished, " +
      "s.published_version_id AS publishedVersionId, " +
      "(SELECT COUNT(*) FROM subject_content_versions v WHERE v.subject_code = s.subject_code) AS versionCount, " +
      "(SELECT MAX(v.version_number) FROM subject_content_versions v WHERE v.subject_code = s.subject_code) AS latestVersion " +
      "FROM subjects s WHERE s.is_active = 1 ORDER BY s.subject_code"
    ).all();
    return json({ subjects: results ?? [], count: results?.length ?? 0 });
  }

  const match = url.pathname.match(/^\/admin\/subjects\/([A-Za-z0-9_-]+)$/);
  if (match) {
    const row = await env.DB.prepare(
      "SELECT s.subject_code AS subjectCode, s.display_name AS displayName, s.is_published AS isPublished, " +
      "v.version_id AS versionId, v.version_number AS version, v.status, v.content_json AS content, " +
      "v.content_sha256 AS sha256, v.source_commit AS sourceCommit, v.created_at AS createdAt " +
      "FROM subjects s LEFT JOIN subject_content_versions v ON v.subject_code = s.subject_code " +
      "WHERE s.subject_code = ? ORDER BY v.version_number DESC"
    ).bind(match[1].toUpperCase()).all();
    if (!row.results?.length) return json({ error: "subject_not_found" }, 404);
    return json({
      subjectCode: row.results[0].subjectCode,
      displayName: row.results[0].displayName,
      isPublished: Boolean(row.results[0].isPublished),
      versions: row.results.map((item) => {
        let content = null;
        if (item.content) {
          try { content = JSON.parse(item.content); } catch { content = { error: "stored_content_invalid" }; }
        }
        return {
          versionId: item.versionId,
          version: item.version,
          status: item.status,
          sha256: item.sha256,
          sourceCommit: item.sourceCommit,
          createdAt: item.createdAt,
          content
        };
      })
    });
  }

  return json({ error: "not_found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
      return handleAdmin(request, env, url);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, OPTIONS",
        "access-control-allow-headers": "content-type",
        "access-control-max-age": "86400"
      }});
    }
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, true);

    try {
      if (url.pathname === "/health") {
        const row = await env.DB.prepare("SELECT COUNT(*) AS count FROM subjects").first();
        return json({ ok: true, service: "tracelab-course-api-test", database: "connected", subjectRecords: row?.count ?? 0 }, 200, true);
      }

      if (url.pathname === "/v1/subjects") {
        const { results } = await env.DB.prepare(
          "SELECT s.subject_code AS subjectCode, s.display_name AS displayName, v.version_number AS version " +
          "FROM subjects s JOIN subject_content_versions v ON v.version_id = s.published_version_id " +
          "WHERE s.is_published = 1 AND v.status = 'published' ORDER BY s.subject_code"
        ).all();
        return json({ subjects: results ?? [], count: results?.length ?? 0 }, 200, true);
      }

      const match = url.pathname.match(/^\/v1\/subjects\/([A-Za-z0-9_-]+)$/);
      if (match) {
        const row = await env.DB.prepare(
          "SELECT s.subject_code AS subjectCode, s.display_name AS displayName, v.version_number AS version, " +
          "v.content_json AS content, v.content_sha256 AS sha256, v.created_at AS publishedAt " +
          "FROM subjects s JOIN subject_content_versions v ON v.version_id = s.published_version_id " +
          "WHERE s.subject_code = ? AND s.is_published = 1 AND v.status = 'published'"
        ).bind(match[1].toUpperCase()).first();
        if (!row) return json({ error: "subject_not_found" }, 404, true);
        let content;
        try { content = JSON.parse(row.content); } catch { return json({ error: "stored_content_invalid" }, 500, true); }
        return json({ subjectCode: row.subjectCode, displayName: row.displayName, version: row.version, sha256: row.sha256, publishedAt: row.publishedAt, content }, 200, true);
      }

      return json({ error: "not_found" }, 404, true);
    } catch {
      return json({ error: "internal_error", message: "Database request failed" }, 500, true);
    }
  }
};