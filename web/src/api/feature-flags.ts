export interface WebsiteFeatureFlags {
  notes: boolean;
  exams: boolean;
  compiler: boolean;
  labs: boolean;
  daily: boolean;
  interview: boolean;
  vault: boolean;
}

export const DEFAULT_WEBSITE_FEATURE_FLAGS: WebsiteFeatureFlags = {
  notes: true,
  exams: true,
  compiler: true,
  labs: true,
  daily: true,
  interview: true,
  vault: true,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export async function fetchWebsiteFeatureFlags(
  signal?: AbortSignal,
): Promise<WebsiteFeatureFlags> {
  const response = await fetch("/api/v1/remote-config?target=website", { signal });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("Website settings service returned an invalid response.");
  }
  if (!response.ok) {
    throw new Error(`Website settings could not be loaded (HTTP ${response.status}).`);
  }
  if (!isRecord(payload) || !isRecord(payload.websiteConfig)) {
    throw new Error("Website settings response did not include website configuration.");
  }

  const rawFlags = payload.websiteConfig.featureFlags;
  if (rawFlags !== undefined && !isRecord(rawFlags)) {
    throw new Error("Website settings contain invalid feature availability values.");
  }
  const flags = rawFlags || {};
  const result = { ...DEFAULT_WEBSITE_FEATURE_FLAGS };
  for (const key of Object.keys(result) as (keyof WebsiteFeatureFlags)[]) {
    const value = flags[key];
    if (value !== undefined && typeof value !== "boolean") {
      throw new Error(`Website feature setting "${key}" must be true or false.`);
    }
    if (typeof value === "boolean") result[key] = value;
  }
  return result;
}
