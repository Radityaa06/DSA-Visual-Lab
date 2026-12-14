export interface AccountProfile {
  userId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: string;
  isRestricted: boolean;
  points: number;
  streakDays: number;
}

export interface TopicReference {
  code: string;
  i: number;
  j: number;
  name: string;
}

export interface LearningState {
  theme: "light" | "dark";
  progress: Record<string, string[]>;
  bookmarks: TopicReference[];
  lastTopic: TopicReference | null;
  updatedAt: string | null;
}

export type LearningStatePatch = Partial<Omit<LearningState, "updatedAt">>;

interface ApiEnvelope<T> {
  data: T;
  meta: { apiVersion: 2 };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isTopicReference(value: unknown): value is TopicReference {
  if (!isRecord(value)) return false;
  return (
    typeof value.code === "string" &&
    Number.isInteger(value.i) &&
    Number.isInteger(value.j) &&
    typeof value.name === "string"
  );
}

function isProfile(value: unknown): value is AccountProfile {
  if (!isRecord(value)) return false;
  return (
    typeof value.userId === "string" &&
    typeof value.email === "string" &&
    typeof value.fullName === "string" &&
    (typeof value.avatarUrl === "string" || value.avatarUrl === null) &&
    typeof value.role === "string" &&
    typeof value.isRestricted === "boolean" &&
    typeof value.points === "number" &&
    typeof value.streakDays === "number"
  );
}

function isLearningState(value: unknown): value is LearningState {
  if (!isRecord(value) || !isRecord(value.progress)) return false;
  const progressIsValid = Object.entries(value.progress).every(
    ([code, keys]) =>
      /^[A-Z0-9_-]{2,16}$/.test(code) &&
      Array.isArray(keys) &&
      keys.every((key) => typeof key === "string"),
  );
  return (
    (value.theme === "light" || value.theme === "dark") &&
    progressIsValid &&
    Array.isArray(value.bookmarks) &&
    value.bookmarks.every(isTopicReference) &&
    (value.lastTopic === null || isTopicReference(value.lastTopic)) &&
    (typeof value.updatedAt === "string" || value.updatedAt === null)
  );
}

function isEnvelope<T>(
  value: unknown,
  isData: (data: unknown) => data is T,
): value is ApiEnvelope<T> {
  if (!isRecord(value) || !isRecord(value.meta)) return false;
  return value.meta.apiVersion === 2 && isData(value.data);
}

async function requestAccountData<T>(
  path: string,
  accessToken: string,
  isData: (data: unknown) => data is T,
  method = "GET",
  body?: LearningStatePatch,
): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: {
      accept: "application/json",
      authorization: `Bearer ${accessToken}`,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Account service returned an invalid response.");
  }
  if (!response.ok) {
    const error = isRecord(payload) && isRecord(payload.error) ? payload.error : null;
    throw new Error(
      typeof error?.message === "string"
        ? error.message
        : `Account request failed (HTTP ${response.status}).`,
    );
  }
  if (!isEnvelope(payload, isData)) {
    throw new Error("Account service returned an unsupported API response.");
  }
  return payload.data;
}

function isProfileData(value: unknown): value is { profile: AccountProfile } {
  return isRecord(value) && isProfile(value.profile);
}

function isLearningStateData(value: unknown): value is { state: LearningState } {
  return isRecord(value) && isLearningState(value.state);
}

export async function fetchMyProfile(accessToken: string): Promise<AccountProfile> {
  const result = await requestAccountData("/api/v2/me", accessToken, isProfileData);
  return result.profile;
}

export async function fetchMyLearningState(accessToken: string): Promise<LearningState> {
  const result = await requestAccountData(
    "/api/v2/me/learning-state",
    accessToken,
    isLearningStateData,
  );
  return result.state;
}

export async function saveMyLearningState(
  accessToken: string,
  patch: LearningStatePatch,
): Promise<LearningState> {
  const result = await requestAccountData(
    "/api/v2/me/learning-state",
    accessToken,
    isLearningStateData,
    "PUT",
    patch,
  );
  return result.state;
}
