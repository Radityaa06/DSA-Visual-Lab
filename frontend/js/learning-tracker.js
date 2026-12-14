(() => {
"use strict";
if (!window.TraceLabAPI?.apiFetch) return;
let current = null, startedAt = Date.now(), lastSendAt = 0;
async function send(data) {
  try {
    const session = await window.TraceLabAPI.getSession?.();
    if (!session?.access_token) return;
    await window.TraceLabAPI.apiFetch("/api/v1/learning/activity", { method: "POST", body: JSON.stringify(data) });
  } catch {}
}
function flushStudy() {
  if (!current) return;
  const durationSeconds = Math.max(0, Math.min(3600, Math.round((Date.now() - startedAt) / 1000)));
  if (durationSeconds > 4) send({ activityType: "study_session", subjectCode: current.subjectCode, topicKey: current.topicKey, durationSeconds });
}
window.addEventListener("tracelab:topic-rendered", (event) => {
  const d = event.detail || {};
  const subjectCode = String(d.code || "").toUpperCase();
  const topicKey = String(d.unitIndex ?? 0) + "-" + String(d.topicIndex ?? 0);
  if (!/^[A-Z0-9_-]{2,16}$/.test(subjectCode)) return;
  if (current && current.subjectCode === subjectCode && current.topicKey === topicKey && Date.now() - lastSendAt < 2000) return;
  flushStudy();
  current = { subjectCode, topicKey };
  startedAt = Date.now(); lastSendAt = startedAt;
  send({ activityType: "topic_opened", subjectCode, topicKey });
});
function completeCurrentTopic() {
  if (!current) return;
  const buttonText = (document.getElementById("markDone")?.textContent || "").toLowerCase();
  if (!buttonText.includes("mark incomplete")) return;
  send({ activityType: "topic_completed", subjectCode: current.subjectCode, topicKey: current.topicKey });
}
document.addEventListener("click", (event) => {
  if (event.target.closest("#markDone, #dockDone")) completeCurrentTopic();
});
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushStudy(); else startedAt = Date.now(); });
window.addEventListener("pagehide", flushStudy);
window.dispatchEvent(new CustomEvent("tracelab:tracker-ready"));
})();