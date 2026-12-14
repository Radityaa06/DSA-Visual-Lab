export interface QuizQuestion {
  id: string;
  subjectCode: string;
  unitIndex: number;
  question: string;
  options: string[];
  points: number;
}

export interface QuizAnswer {
  questionId: string;
  selectedIndex: number;
}

export interface QuizResultItem {
  questionId: string;
  correct: boolean;
  correctIndex: number;
  correctAnswer: string;
  explanation: string;
}

export interface QuizAttemptResult {
  id: string;
  score: number;
  total: number;
  pointsEarned: number;
  totalPoints: number;
  results: QuizResultItem[];
}

export interface ExamDate {
  id: string;
  title: string;
  code: string;
  date: string;
  weightage?: string;
}

export interface LeaderboardEntry {
  displayName: string;
  points: number;
  streakDays: number;
}

export interface RevisionQuestion {
  id: string;
  subjectCode: string;
  question: string;
  options: string[];
  explanation: string;
  wrongCount: number;
  nextReviewAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isQuizQuestion(value: unknown): value is QuizQuestion {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.subjectCode === "string" &&
    Number.isInteger(value.unitIndex) &&
    typeof value.question === "string" &&
    Array.isArray(value.options) &&
    value.options.length >= 2 &&
    value.options.every((option) => typeof option === "string") &&
    typeof value.points === "number" &&
    Number.isFinite(value.points)
  );
}

function isQuizResultItem(value: unknown): value is QuizResultItem {
  if (!isRecord(value)) return false;
  return (
    typeof value.questionId === "string" &&
    typeof value.correct === "boolean" &&
    Number.isInteger(value.correctIndex) &&
    typeof value.correctAnswer === "string" &&
    typeof value.explanation === "string"
  );
}

function isQuizAttemptResult(value: unknown): value is QuizAttemptResult {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    Number.isInteger(value.score) &&
    Number.isInteger(value.total) &&
    Number.isInteger(value.pointsEarned) &&
    Number.isInteger(value.totalPoints) &&
    Array.isArray(value.results) &&
    value.results.every(isQuizResultItem)
  );
}

function isExamDate(value: unknown): value is ExamDate {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.code === "string" &&
    typeof value.date === "string" &&
    (typeof value.weightage === "string" || value.weightage === undefined)
  );
}

function isLeaderboardEntry(value: unknown): value is LeaderboardEntry {
  if (!isRecord(value)) return false;
  return (
    typeof value.displayName === "string" &&
    typeof value.points === "number" &&
    Number.isFinite(value.points) &&
    typeof value.streakDays === "number" &&
    Number.isFinite(value.streakDays)
  );
}

function isRevisionQuestion(value: unknown): value is RevisionQuestion {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.subjectCode === "string" &&
    typeof value.question === "string" &&
    Array.isArray(value.options) &&
    value.options.length >= 2 &&
    value.options.every((option) => typeof option === "string") &&
    typeof value.explanation === "string" &&
    typeof value.wrongCount === "number" &&
    typeof value.nextReviewAt === "string"
  );
}

async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(path, {
    ...init,
    headers: {
      accept: "application/json",
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Quiz service returned an invalid response.");
  }
  if (!response.ok) {
    const error = isRecord(payload) ? payload.error : null;
    const message =
      typeof error === "string"
        ? error === "not_found"
          ? "Quiz service is unavailable on the configured API server"
          : error.replaceAll("_", " ")
        : isRecord(error) && typeof error.message === "string"
          ? error.message
          : `Quiz request failed (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return payload;
}

export async function fetchQuizQuestions(
  subjectCode: string,
  signal?: AbortSignal,
): Promise<QuizQuestion[]> {
  const search = new URLSearchParams({ subject: subjectCode });
  const payload = await requestJson(`/v1/quizzes?${search}`, { signal });
  if (!isRecord(payload) || !Array.isArray(payload.questions) || !payload.questions.every(isQuizQuestion)) {
    throw new Error("Quiz bank returned an unsupported response.");
  }
  return payload.questions;
}

export async function fetchExamDates(signal?: AbortSignal): Promise<ExamDate[]> {
  const payload = await requestJson("/v1/settings", { signal });
  if (!isRecord(payload) || !Array.isArray(payload.examDates) || !payload.examDates.every(isExamDate)) {
    throw new Error("Exam schedule returned an unsupported response.");
  }
  return payload.examDates;
}

export async function fetchLeaderboard(signal?: AbortSignal): Promise<LeaderboardEntry[]> {
  const payload = await requestJson("/v1/leaderboard", { signal });
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.leaderboard) ||
    !payload.leaderboard.every(isLeaderboardEntry)
  ) {
    throw new Error("Leaderboard returned an unsupported response.");
  }
  return payload.leaderboard;
}

export async function fetchRevisionQuestions(
  accessToken: string,
  signal?: AbortSignal,
): Promise<RevisionQuestion[]> {
  const payload = await requestJson("/v1/quizzes/revision", {
    headers: { authorization: `Bearer ${accessToken}` },
    signal,
  });
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.questions) ||
    !payload.questions.every(isRevisionQuestion)
  ) {
    throw new Error("Revision queue returned an unsupported response.");
  }
  return payload.questions;
}

export async function submitQuizAttempt(
  accessToken: string,
  subjectCode: string,
  answers: QuizAnswer[],
): Promise<QuizAttemptResult> {
  const payload = await requestJson("/v1/quizzes/attempt", {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ subjectCode, answers }),
  });
  if (!isQuizAttemptResult(payload)) {
    throw new Error("Quiz results returned an unsupported response.");
  }
  return payload;
}
