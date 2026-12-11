(() => {
"use strict";
const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const api = async (path, method = "GET", payload = null) => {
  if (!window.TraceLabAPI?.apiFetch) throw new Error("TraceLab API is unavailable. Refresh and try again.");
  const options = { method };
  if (payload !== null) options.body = JSON.stringify(payload);
  return window.TraceLabAPI.apiFetch("/api" + path, options);
};
let cards = [], cardIndex = 0, revealed = false, discussions = [];

function showCard() {
  const host = $("lhFlashcard"), actions = $("lhReviewActions");
  if (!cards.length) {
    host.innerHTML = '<div class="lh-empty">No due cards right now. Generate cards from a published note or return on their review date.</div>';
    actions.hidden = true; return;
  }
  const card = cards[cardIndex];
  host.innerHTML = '<div class="front">' + (revealed ? "Answer" : "Question") + '</div><div class="back">' + esc(revealed ? card.answer : card.prompt) + '</div><div class="lh-hint">Tap the card to ' + (revealed ? "hide the answer" : "reveal the answer") + ' · ' + (cardIndex + 1) + " of " + cards.length + '</div>';
  actions.hidden = !revealed;
}

async function loadSummary() {
  const d = await api("/v1/learning/summary?days=30");
  $("lhCompletions").textContent = d.topicCompletions ?? 0;
  $("lhMinutes").textContent = d.studyMinutes ?? 0;
  $("lhQuizAverage").textContent = d.quizAveragePercent == null ? "—" : d.quizAveragePercent + "%";
  $("lhQuizCount").textContent = d.quizAttempts ? d.quizAttempts + " attempts" : "No quiz data yet";
  $("lhDue").textContent = d.dueRevisionCount ?? 0;
  $("lhCardCount").textContent = (d.revisionCardCount ?? 0) + " total cards";
  const rows = d.recentActivity || [];
  $("lhRecentActivity").innerHTML = rows.length ? rows.map((r) => '<div class="lh-recent-row"><strong>' + esc(r.activity_type.replaceAll("_"," ")) + '<br><small>' + esc([r.subject_code,r.topic_key].filter(Boolean).join(" · ")) + '</small></strong><span>' + esc(new Date(r.created_at).toLocaleString()) + '</span></div>').join("") : '<div class="lh-empty">No recorded learning activity yet. Open a topic in the study dashboard to begin tracking.</div>';
}

async function loadQueue() {
  const q = await api("/v1/revision/queue");
  cards = q.cards || []; cardIndex = 0; revealed = false;
  $("lhQueueCount").textContent = q.dueCount + " due";
  showCard();
}

async function loadDiscussions() {
  const d = await api("/v1/community/discussions?subject=" + encodeURIComponent($("lhDiscussionSubject").value));
  discussions = d.discussions || [];
  $("lhDiscussions").innerHTML = discussions.length ? discussions.map((item) => {
    const pending = item.status === "pending";
    return '<article class="lh-discussion"><h3>' + esc(item.title) + '</h3><p>' + esc(item.body) + '</p><div class="lh-disc-meta"><span>' + esc(item.subject_code + (item.topic_key ? " · " + item.topic_key : "") + " · " + item.author_name + (pending ? " · awaiting review" : "")) + '</span><div class="lh-disc-actions">' + (!pending ? '<button type="button" class="' + (item.voted ? "is-active" : "") + '" data-vote="' + esc(item.id) + '">↑ ' + Number(item.upvotes || 0) + '</button><button type="button" data-report="' + esc(item.id) + '">Report</button>' : '<span>Pending</span>') + '</div></div></article>';
  }).join("") : '<div class="lh-empty">No approved discussions for this course yet. Start one above.</div>';
  $("lhDiscussions").querySelectorAll("[data-vote]").forEach((b) => b.addEventListener("click", async () => {
    try { await api("/v1/community/discussions/" + encodeURIComponent(b.dataset.vote) + "/vote", "POST", {}); await loadDiscussions(); }
    catch (e) { status("lhRevisionStatus", e.message); }
  }));
  $("lhDiscussions").querySelectorAll("[data-report]").forEach((b) => b.addEventListener("click", async () => {
    const reason = window.prompt("Why should moderators review this post?");
    if (!reason) return;
    try { await api("/v1/community/discussions/" + encodeURIComponent(b.dataset.report) + "/report", "POST", { reason }); alert("Report submitted."); }
    catch (e) { alert(e.message); }
  }));
}

function status(id, message) { $(id).textContent = message; }

async function init() {
  try {
    const session = await window.TraceLabAPI?.getSession?.();
    if (!session?.access_token) {
      $("lhAuth").innerHTML = 'Sign in is required · <a href="login.html">Sign in</a>';
      $("lhRevisionStatus").textContent = "Sign in to sync your learning record and revision cards.";
      $("lhDiscussions").innerHTML = '<div class="lh-empty">Sign in to join course discussions.</div>';
      return;
    }
    $("lhAuth").textContent = "Signed in · Personal data is private to your account";
    await Promise.all([loadSummary(), loadQueue(), loadDiscussions()]);
  } catch (e) {
    $("lhAuth").textContent = e.message;
    status("lhRevisionStatus", e.message);
  }
}

$("lhFlashcard").addEventListener("click", () => { if (cards.length) { revealed = !revealed; showCard(); } });
$("lhReviewActions").querySelectorAll("[data-quality]").forEach((b) => b.addEventListener("click", async () => {
  const card = cards[cardIndex];
  if (!card) return;
  b.disabled = true;
  try {
    const result = await api("/v1/revision/review", "POST", { cardId: card.id, quality: Number(b.dataset.quality) });
    status("lhRevisionStatus", "Next review: " + new Date(result.nextReview.dueAt).toLocaleDateString());
    cards.splice(cardIndex, 1);
    if (cardIndex >= cards.length) cardIndex = 0;
    revealed = false; showCard(); await loadSummary();
  } catch (e) { status("lhRevisionStatus", e.message); }
  finally { b.disabled = false; }
}));

$("lhGenerateForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const result = await api("/v1/revision/generate", "POST", { subjectCode: $("lhSubject").value, topicKey: $("lhTopicKey").value.trim() });
    status("lhRevisionStatus", result.generated + " cards generated from the published note.");
    await Promise.all([loadQueue(), loadSummary()]);
  } catch (e) { status("lhRevisionStatus", e.message); }
});
$("lhDiscussionSubject").addEventListener("change", loadDiscussions);
$("lhDiscussionForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await api("/v1/community/discussions", "POST", { subjectCode: $("lhDiscussionSubject").value, title: $("lhDiscussionTitle").value, body: $("lhDiscussionBody").value });
    $("lhDiscussionTitle").value = ""; $("lhDiscussionBody").value = "";
    $("lhRevisionStatus").textContent = "Discussion submitted for moderator approval.";
    await loadDiscussions();
  } catch (e) { status("lhRevisionStatus", e.message); }
});
window.addEventListener("DOMContentLoaded", init);
})();