import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createBackendServer } from "../server.js";

async function withServer(run) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tracelab-backend-test-"));
  const stateFile = path.join(tmpDir, "user-state.json");
  const server = createBackendServer({ stateFile, serveFrontend: false });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test("GET /api/health returns 7 courses and 471 topics", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.subjects, 7);
    assert.equal(data.topics, 471);
  });
});

test("GET /api/v1/subjects and /api/v1/subjects/:code return course syllabus", async () => {
  await withServer(async (baseUrl) => {
    const listRes = await fetch(`${baseUrl}/api/v1/subjects`);
    assert.equal(listRes.status, 200);
    const list = await listRes.json();
    assert.equal(list.count, 7);

    const cse205Res = await fetch(`${baseUrl}/api/v1/subjects/CSE205`);
    assert.equal(cse205Res.status, 200);
    const cse205 = await cse205Res.json();
    assert.equal(cse205.subjectCode, "CSE205");
    assert.equal(cse205.topicCount, 69);

    const missingRes = await fetch(`${baseUrl}/api/v1/subjects/UNKNOWN`);
    assert.equal(missingRes.status, 404);
  });
});

test("API v2 course endpoints return the versioned catalog contract", async () => {
  await withServer(async (baseUrl) => {
    const listRes = await fetch(`${baseUrl}/api/v2/courses`);
    assert.equal(listRes.status, 200);
    const list = await listRes.json();
    assert.equal(list.meta.apiVersion, 2);
    assert.equal(list.data.length, 7);
    assert.equal(list.data.reduce((sum, course) => sum + course.topicCount, 0), 471);

    const detailsRes = await fetch(`${baseUrl}/api/v2/courses/CSE205`);
    assert.equal(detailsRes.status, 200);
    const details = await detailsRes.json();
    assert.equal(details.data.subjectCode, "CSE205");
    assert.equal(details.data.units[0].topics[0].title, "Basic concepts and notations");

    const missingRes = await fetch(`${baseUrl}/api/v2/courses/UNKNOWN`);
    assert.equal(missingRes.status, 404);
    assert.equal((await missingRes.json()).error.code, "course_not_found");
  });
});

test("GET /api/v1/search finds matching topics across courses", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/search?q=Dijkstra`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.count >= 1);
    assert.equal(data.results[0].subjectCode, "CSE205");
  });
});

test("PUT and GET /api/v1/state persist progress, bookmarks, and theme", async () => {
  await withServer(async (baseUrl) => {
    const putRes = await fetch(`${baseUrl}/api/v1/state?clientId=student1`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        theme: "dark",
        progress: { CSE205: ["0-0", "0-1"] },
        bookmarks: [{ code: "CSE205", i: 0, j: 1, name: "Time and space complexity" }],
        lastTopic: { code: "CSE205", i: 0, j: 1, name: "Time and space complexity" },
      }),
    });
    assert.equal(putRes.status, 200);

    const getRes = await fetch(`${baseUrl}/api/v1/state?clientId=student1`);
    assert.equal(getRes.status, 200);
    const got = await getRes.json();
    assert.equal(got.state.theme, "dark");
    assert.deepEqual(got.state.progress.CSE205, ["0-0", "0-1"]);
    assert.equal(got.state.bookmarks.length, 1);
  });
});
