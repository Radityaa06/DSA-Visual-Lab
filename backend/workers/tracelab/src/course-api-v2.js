import { apiV2Failure, apiV2Success } from "../../../api/v2-contract.js";
import { ensureSeededIfNeeded } from "./admin-cms.js";

function courseSummary(row) {
  return {
    subjectCode: row.subject_code,
    displayName: row.title,
    description: row.description || "",
    semesterId: row.semester_id,
    semesterLabel: row.semester_label,
    tag: row.tag,
    color: row.color,
    unitCount: Number(row.unit_count || 0),
    topicCount: Number(row.topic_count || 0),
  };
}

export async function handlePublicApiV2(request, env, path, { json, staticCourses }) {
  const isCollection = path === "/v2/courses";
  const detailMatch = path.match(/^\/v2\/courses\/([A-Za-z0-9_-]+)$/);
  if (!isCollection && !detailMatch) return null;

  if (request.method !== "GET") {
    return json(apiV2Failure("method_not_allowed", "This route only supports GET."), 405, request);
  }

  const db = env?.DB;
  if (!db) {
    return json(apiV2Failure("database_unavailable", "The course catalog is unavailable."), 503, request);
  }

  try {
    await ensureSeededIfNeeded(db, staticCourses);

    if (isCollection) {
      const result = await db.prepare(
        `SELECT c.subject_code, c.title, c.description, c.semester_id, c.semester_label, c.tag, c.color,
                COUNT(DISTINCT u.id) AS unit_count,
                COUNT(DISTINCT t.id) AS topic_count
         FROM courses c
         LEFT JOIN course_units u ON u.course_id = c.id AND u.status = 'published'
         LEFT JOIN course_topics t
           ON t.course_id = c.id AND t.unit_id = u.id AND t.status = 'published'
         WHERE c.status = 'published' AND c.is_archived = 0
         GROUP BY c.id
         ORDER BY c.display_order ASC, c.subject_code ASC`
      ).all();

      return json(
        apiV2Success((result.results || []).map(courseSummary)),
        200,
        request,
      );
    }

    const subjectCode = detailMatch[1].toUpperCase();
    const course = await db.prepare(
      `SELECT id, subject_code, title, description, semester_id, semester_label, tag, color
       FROM courses
       WHERE subject_code = ? AND status = 'published' AND is_archived = 0`
    ).bind(subjectCode).first();

    if (!course) {
      return json(apiV2Failure("course_not_found", "The requested course was not found."), 404, request);
    }

    const [unitResult, topicResult] = await Promise.all([
      db.prepare(
        `SELECT id, unit_index, title, description
         FROM course_units
         WHERE course_id = ? AND status = 'published'
         ORDER BY display_order ASC, unit_index ASC`
      ).bind(course.id).all(),
      db.prepare(
        `SELECT unit_id, unit_index, topic_index, topic_key, title, difficulty
         FROM course_topics
         WHERE course_id = ? AND status = 'published'
         ORDER BY unit_index ASC, display_order ASC, topic_index ASC`
      ).bind(course.id).all(),
    ]);

    const topicsByUnit = new Map();
    for (const topic of topicResult.results || []) {
      if (!topicsByUnit.has(topic.unit_id)) topicsByUnit.set(topic.unit_id, []);
      topicsByUnit.get(topic.unit_id).push({
        topicKey: topic.topic_key,
        topicIndex: Number(topic.topic_index),
        title: topic.title,
        difficulty: topic.difficulty,
      });
    }

    const units = (unitResult.results || []).map((unit) => {
      const unitTopics = topicsByUnit.get(unit.id) || [];
      return {
        unitIndex: Number(unit.unit_index),
        title: unit.title,
        description: unit.description || "",
        topicCount: unitTopics.length,
        topics: unitTopics,
      };
    });
    const details = {
      ...courseSummary({
        ...course,
        unit_count: units.length,
        topic_count: units.reduce((sum, unit) => sum + unit.topicCount, 0),
      }),
      units,
    };

    return json(apiV2Success(details), 200, request);
  } catch (error) {
    console.error("TraceLab API v2 course catalog query failed", error);
    return json(
      apiV2Failure("course_catalog_unavailable", "The course catalog is temporarily unavailable."),
      503,
      request,
    );
  }
}
