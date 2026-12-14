export interface CourseSummary {
  subjectCode: string;
  displayName: string;
  unitCount: number;
  topicCount: number;
}

export interface CourseUnit {
  unitIndex: number;
  title: string;
  topicCount: number;
  topics: CourseTopic[];
}

export interface CourseTopic {
  topicKey: string;
  topicIndex: number;
  title: string;
  difficulty: string | null;
}

export interface CourseDetails extends CourseSummary {
  description: string;
  units: CourseUnit[];
}

export interface TopicSearchResult {
  subjectCode: string;
  displayName: string;
  unitIndex: number;
  unitTitle: string;
  topicIndex: number;
  topicName: string;
}

interface ApiV2Response<T> {
  data: T;
  meta: { apiVersion: number };
}

function isApiV2Response<T>(
  value: unknown,
  isData: (data: unknown) => data is T,
): value is ApiV2Response<T> {
  if (!value || typeof value !== "object") return false;
  const response = value as Record<string, unknown>;
  const meta = response.meta;
  return (
    !!meta &&
    typeof meta === "object" &&
    (meta as Record<string, unknown>).apiVersion === 2 &&
    isData(response.data)
  );
}

function isCourseTopic(value: unknown): value is CourseTopic {
  if (!value || typeof value !== "object") return false;
  const topic = value as Record<string, unknown>;
  return (
    typeof topic.topicKey === "string" &&
    typeof topic.topicIndex === "number" &&
    typeof topic.title === "string" &&
    (typeof topic.difficulty === "string" || topic.difficulty === null)
  );
}

function isCourseUnit(value: unknown): value is CourseUnit {
  if (!value || typeof value !== "object") return false;
  const unit = value as Record<string, unknown>;
  return (
    typeof unit.unitIndex === "number" &&
    typeof unit.title === "string" &&
    typeof unit.topicCount === "number" &&
    Array.isArray(unit.topics) &&
    unit.topics.every(isCourseTopic)
  );
}

function isCourseSummaryArray(value: unknown): value is CourseSummary[] {
  return Array.isArray(value) && value.every(isCourseSummary);
}

function isCourseDetails(value: unknown): value is CourseDetails {
  if (!value || typeof value !== "object") return false;
  const details = value as Record<string, unknown>;
  return (
    isCourseSummary(value) &&
    typeof details.description === "string" &&
    Array.isArray(details.units) &&
    details.units.every(isCourseUnit)
  );
}

function isCourseSummary(value: unknown): value is CourseSummary {
  if (!value || typeof value !== "object") return false;
  const course = value as Record<string, unknown>;
  return (
    typeof course.subjectCode === "string" &&
    typeof course.displayName === "string" &&
    typeof course.unitCount === "number" &&
    typeof course.topicCount === "number"
  );
}

function isTopicSearchResult(value: unknown): value is TopicSearchResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return (
    typeof result.subjectCode === "string" &&
    typeof result.displayName === "string" &&
    typeof result.unitIndex === "number" &&
    typeof result.unitTitle === "string" &&
    typeof result.topicIndex === "number" &&
    typeof result.topicName === "string"
  );
}

export async function searchTopics(
  query: string,
  signal?: AbortSignal,
): Promise<TopicSearchResult[]> {
  const search = new URLSearchParams({ q: query, limit: "30" });
  const response = await fetch(`/api/v1/search?${search}`, {
    headers: { accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Topic search failed (HTTP ${response.status}).`);
  }
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object") {
    throw new Error("Topic search returned an unsupported response.");
  }
  const results = (payload as Record<string, unknown>).results;
  if (!Array.isArray(results) || !results.every(isTopicSearchResult)) {
    throw new Error("Topic search returned an unsupported response.");
  }
  return results;
}

export async function fetchCourseDetails(
  subjectCode: string,
  signal?: AbortSignal,
): Promise<CourseDetails> {
  const response = await fetch(`/api/v2/courses/${encodeURIComponent(subjectCode)}`, {
    headers: { accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Course details could not be loaded (HTTP ${response.status}).`);
  }

  const payload: unknown = await response.json();
  if (!isApiV2Response(payload, isCourseDetails)) {
    throw new Error("Course details returned an unsupported API response.");
  }

  return payload.data;
}

export async function fetchCourses(signal?: AbortSignal): Promise<CourseSummary[]> {
  const response = await fetch("/api/v2/courses", {
    headers: { accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Course catalog could not be loaded (HTTP ${response.status}).`);
  }

  const payload: unknown = await response.json();
  if (!isApiV2Response(payload, isCourseSummaryArray)) {
    throw new Error("Course catalog returned an unsupported API response.");
  }

  return payload.data;
}
