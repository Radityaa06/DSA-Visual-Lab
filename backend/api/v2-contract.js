export const API_V2_VERSION = 2;

export function apiV2Success(data) {
  return { data, meta: { apiVersion: API_V2_VERSION } };
}

export function apiV2Failure(code, message) {
  return {
    error: { code, message },
    meta: { apiVersion: API_V2_VERSION },
  };
}
