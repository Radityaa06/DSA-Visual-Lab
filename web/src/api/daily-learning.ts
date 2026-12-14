export interface CheckinHistoryEntry {
  date: string;
  pointsAwarded: number;
  streakDay: number;
}

export interface CheckinState {
  today: string;
  checkedToday: boolean;
  streakDays: number;
  points: number;
  history: CheckinHistoryEntry[];
}

export interface CheckinResult {
  today: string;
  points: number;
  streakDays: number;
  pointsEarned: number;
  alreadyCheckedIn: boolean;
}

export interface DailyProblem {
  id: string;
  activeDate: string;
  title: string;
  subjectCode: string;
  difficulty: string;
  statement: string;
  starterCode: string;
  hints: string[];
  sampleIO: string;
  points: number;
}

export interface DailyProblemState {
  problem: DailyProblem | null;
  solved: boolean;
  today: string;
}

export interface ProblemTestResult {
  case: number;
  passed: boolean;
}

function isProblemTestResult(value: unknown): value is ProblemTestResult {
  return (
    isRecord(value) &&
    isNumber(value.case) &&
    typeof value.passed === "boolean"
  );
}

export interface ProblemSubmissionResult {
  passed: boolean;
  alreadySolved: boolean;
  pointsEarned: number;
  points: number | null;
  testResults: ProblemTestResult[];
}

export interface DailyGem {
  id: string;
  activeDate: string;
  title: string;
  category: string;
  summary: string;
  codeSnippet: string;
  points: number;
}

export interface DailyGemState {
  gem: DailyGem | null;
  claimed: boolean;
  totalClaims: number;
  today: string;
}

export interface DailyGemClaimResult {
  pointsEarned: number;
  alreadyClaimed: boolean;
  points: number;
}

export interface InterviewQuestion {
  id: string;
  subjectCode: string;
  difficulty: string;
  question: string;
  answer: string;
  tags: string;
}

export interface PromptTemplate {
  id: string;
  category: string;
  kind: string;
  subjectCode: string | null;
  title: string;
  description: string;
  content: string;
  tags: string;
  featured: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

async function requestJson(
  path: string,
  init?: RequestInit,
): Promise<unknown> {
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
    throw new Error("Daily-learning service returned an invalid response.");
  }

  if (!response.ok) {
    const error = isRecord(payload) ? payload.error : null;
    const message =
      typeof error === "string"
        ? error === "not_found"
          ? "Daily-learning service is unavailable on the configured API server."
          : error.replaceAll("_", " ")
        : isRecord(error) && typeof error.message === "string"
          ? error.message
          : `Daily-learning request failed (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return payload;
}

function requireRecord(payload: unknown, message: string): Record<string, unknown> {
  if (!isRecord(payload)) throw new Error(message);
  return payload;
}

function parseStringList(value: unknown, message: string): string[] {
  if (value === null || value === undefined || value === "") return [];
  if (Array.isArray(value) && value.every(isString)) return value;
  if (!isString(value)) throw new Error(message);
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(message);
  }
  if (!Array.isArray(parsed) || !parsed.every(isString)) throw new Error(message);
  return parsed;
}

function normalizeCheckinHistory(value: unknown): CheckinHistoryEntry[] {
  if (!Array.isArray(value)) throw new Error("Check-in history returned an unsupported response.");
  return value.map((entry) => {
    if (
      !isRecord(entry) ||
      !isString(entry.checkin_date) ||
      !isNumber(entry.points_awarded) ||
      !isNumber(entry.streak_day)
    ) {
      throw new Error("Check-in history returned an unsupported response.");
    }
    return {
      date: entry.checkin_date,
      pointsAwarded: entry.points_awarded,
      streakDay: entry.streak_day,
    };
  });
}

export async function fetchCheckinState(
  accessToken: string,
  signal?: AbortSignal,
): Promise<CheckinState> {
  const payload = requireRecord(
    await requestJson("/v1/checkin", {
      headers: { authorization: `Bearer ${accessToken}` },
      signal,
    }),
    "Check-in status returned an unsupported response.",
  );
  if (
    !isString(payload.today) ||
    typeof payload.checkedToday !== "boolean" ||
    !isNumber(payload.streakDays) ||
    !isNumber(payload.points)
  ) {
    throw new Error("Check-in status returned an unsupported response.");
  }
  return {
    today: payload.today,
    checkedToday: payload.checkedToday,
    streakDays: payload.streakDays,
    points: payload.points,
    history: normalizeCheckinHistory(payload.history),
  };
}

export async function claimDailyCheckin(accessToken: string): Promise<CheckinResult> {
  const payload = requireRecord(
    await requestJson("/v1/checkin", {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
    }),
    "Check-in result returned an unsupported response.",
  );
  if (
    (payload.today !== undefined && !isString(payload.today)) ||
    !isNumber(payload.points) ||
    !isNumber(payload.streakDays) ||
    (payload.pointsEarned !== undefined && !isNumber(payload.pointsEarned)) ||
    (payload.alreadyCheckedIn !== undefined && typeof payload.alreadyCheckedIn !== "boolean")
  ) {
    throw new Error("Check-in result returned an unsupported response.");
  }
  return {
    today: isString(payload.today) ? payload.today : new Date().toISOString().slice(0, 10),
    points: payload.points,
    streakDays: payload.streakDays,
    pointsEarned: isNumber(payload.pointsEarned) ? payload.pointsEarned : 0,
    alreadyCheckedIn: payload.alreadyCheckedIn === true,
  };
}

function normalizeDailyProblem(value: unknown): DailyProblem | null {
  if (value === null) return null;
  if (
    !isRecord(value) ||
    !isString(value.id) ||
    !isString(value.activeDate) ||
    !isString(value.title) ||
    !isString(value.subjectCode) ||
    !isString(value.difficulty) ||
    !isString(value.statement) ||
    (value.starterCode !== null && !isString(value.starterCode)) ||
    (value.hintsJson !== null && !isString(value.hintsJson)) ||
    (value.sampleIO !== null && !isString(value.sampleIO)) ||
    !isNumber(value.points)
  ) {
    throw new Error("Daily problem returned an unsupported response.");
  }
  return {
    id: value.id,
    activeDate: value.activeDate,
    title: value.title,
    subjectCode: value.subjectCode,
    difficulty: value.difficulty,
    statement: value.statement,
    starterCode: value.starterCode || "",
    hints: parseStringList(value.hintsJson, "Daily problem hints are malformed."),
    sampleIO: value.sampleIO || "",
    points: value.points,
  };
}

export async function fetchDailyProblem(signal?: AbortSignal): Promise<DailyProblemState> {
  const payload = requireRecord(
    await requestJson("/v1/daily-problem", { signal }),
    "Daily problem returned an unsupported response.",
  );
  if (!isString(payload.today) || typeof payload.solved !== "boolean") {
    throw new Error("Daily problem returned an unsupported response.");
  }
  return {
    problem: normalizeDailyProblem(payload.problem),
    solved: payload.solved,
    today: payload.today,
  };
}

export async function submitDailyProblem(
  accessToken: string,
  problemId: string,
  language: string,
  code: string,
): Promise<ProblemSubmissionResult> {
  const payload = requireRecord(
    await requestJson("/v1/daily-problem/submit", {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ problemId, language, code }),
    }),
    "Daily problem result returned an unsupported response.",
  );
  const alreadySolved = payload.alreadySolved === true;
  const passed = typeof payload.passed === "boolean" ? payload.passed : alreadySolved;
  const testResults = payload.testResults ?? (alreadySolved ? [] : null);
  if (
    typeof passed !== "boolean" ||
    (payload.alreadySolved !== undefined && typeof payload.alreadySolved !== "boolean") ||
    (payload.pointsEarned !== undefined && !isNumber(payload.pointsEarned)) ||
    (payload.points !== undefined && payload.points !== null && !isNumber(payload.points)) ||
    !Array.isArray(testResults) ||
    !testResults.every(isProblemTestResult)
  ) {
    throw new Error("Daily problem result returned an unsupported response.");
  }
  return {
    passed,
    alreadySolved,
    pointsEarned: isNumber(payload.pointsEarned) ? payload.pointsEarned : 0,
    points: isNumber(payload.points) ? payload.points : null,
    testResults,
  };
}

function normalizeDailyGem(value: unknown): DailyGem | null {
  if (value === null) return null;
  if (
    !isRecord(value) ||
    !isString(value.id) ||
    !isString(value.active_date) ||
    !isString(value.title) ||
    !isString(value.category) ||
    !isString(value.summary) ||
    (value.code_snippet !== null && !isString(value.code_snippet)) ||
    !isNumber(value.points)
  ) {
    throw new Error("Daily gem returned an unsupported response.");
  }
  return {
    id: value.id,
    activeDate: value.active_date,
    title: value.title,
    category: value.category,
    summary: value.summary,
    codeSnippet: value.code_snippet || "",
    points: value.points,
  };
}

export async function fetchDailyGem(signal?: AbortSignal): Promise<DailyGemState> {
  const payload = requireRecord(
    await requestJson("/v1/daily-gem", { signal }),
    "Daily gem returned an unsupported response.",
  );
  if (
    typeof payload.claimed !== "boolean" ||
    !isNumber(payload.totalClaims) ||
    !isString(payload.today)
  ) {
    throw new Error("Daily gem returned an unsupported response.");
  }
  return {
    gem: normalizeDailyGem(payload.gem),
    claimed: payload.claimed,
    totalClaims: payload.totalClaims,
    today: payload.today,
  };
}

export async function claimDailyGem(
  accessToken: string,
  gemId: string,
): Promise<DailyGemClaimResult> {
  const payload = requireRecord(
    await requestJson("/v1/daily-gem/claim", {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ gemId }),
    }),
    "Daily gem result returned an unsupported response.",
  );
  if (
    !isNumber(payload.points) ||
    (payload.pointsEarned !== undefined && !isNumber(payload.pointsEarned)) ||
    (payload.alreadyClaimed !== undefined && typeof payload.alreadyClaimed !== "boolean")
  ) {
    throw new Error("Daily gem result returned an unsupported response.");
  }
  return {
    points: payload.points,
    pointsEarned: isNumber(payload.pointsEarned) ? payload.pointsEarned : 0,
    alreadyClaimed: payload.alreadyClaimed === true,
  };
}

export async function fetchInterviewQuestions(
  signal?: AbortSignal,
): Promise<InterviewQuestion[]> {
  const payload = requireRecord(
    await requestJson("/v1/interview-questions", { signal }),
    "Interview questions returned an unsupported response.",
  );
  if (!Array.isArray(payload.questions)) {
    throw new Error("Interview questions returned an unsupported response.");
  }
  return payload.questions.map((question) => {
    if (
      !isRecord(question) ||
      !isString(question.id) ||
      !isString(question.subject_code) ||
      !isString(question.difficulty) ||
      !isString(question.question) ||
      !isString(question.answer) ||
      !isString(question.tags)
    ) {
      throw new Error("Interview questions returned an unsupported response.");
    }
    return {
      id: question.id,
      subjectCode: question.subject_code,
      difficulty: question.difficulty,
      question: question.question,
      answer: question.answer,
      tags: question.tags,
    };
  });
}

export async function fetchPromptTemplates(signal?: AbortSignal): Promise<PromptTemplate[]> {
  const payload = requireRecord(
    await requestJson("/v1/prompts", { signal }),
    "Prompt vault returned an unsupported response.",
  );
  if (!Array.isArray(payload.prompts)) {
    throw new Error("Prompt vault returned an unsupported response.");
  }
  return payload.prompts.map((prompt) => {
    if (
      !isRecord(prompt) ||
      !isString(prompt.id) ||
      !isString(prompt.category) ||
      !isString(prompt.kind) ||
      (prompt.subject_code !== null && !isString(prompt.subject_code)) ||
      !isString(prompt.title) ||
      (prompt.description !== null && !isString(prompt.description)) ||
      !isString(prompt.content) ||
      (prompt.tags !== null && !isString(prompt.tags)) ||
      (prompt.is_featured !== 0 && prompt.is_featured !== 1)
    ) {
      throw new Error("Prompt vault returned an unsupported response.");
    }
    return {
      id: prompt.id,
      category: prompt.category,
      kind: prompt.kind,
      subjectCode: isString(prompt.subject_code) ? prompt.subject_code : null,
      title: prompt.title,
      description: isString(prompt.description) ? prompt.description : "",
      content: prompt.content,
      tags: isString(prompt.tags) ? prompt.tags : "",
      featured: prompt.is_featured === 1,
    };
  });
}
