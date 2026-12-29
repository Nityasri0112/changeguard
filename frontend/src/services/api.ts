import {
  AnalysisApiError,
  extractErrorDetail,
  type AnalysisRequest,
  type AnalysisResponse,
  type ApiErrorKind,
} from "../types/analysis";

// Vite dev proxy forwards /analysis/* → http://localhost:8000/analysis/*
// In production the same path is served by the backend directly.
// Never hardcode localhost here.
const ENDPOINT = "/analysis/run";

// Map HTTP status codes to typed error kinds
function kindFromStatus(status: number): ApiErrorKind {
  switch (status) {
    case 400: return "validation";
    case 413: return "too_large";
    case 422: return "unprocessable";
    case 500: return "server";
    case 502: return "bad_gateway";
    case 503: return "unavailable";
    default:  return "server";
  }
}

export async function runAnalysis(request: AnalysisRequest): Promise<AnalysisResponse> {
  let response: Response;

  try {
    response = await fetch(ENDPOINT, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(request),
    });
  } catch {
    // fetch() itself threw — backend unreachable, DNS failure, etc.
    throw new AnalysisApiError(
      "network",
      "Could not reach the ChangeGuard backend. Make sure the server is running.",
    );
  }

  if (response.ok) {
    // HTTP 200 — parse and return the typed response
    const data: AnalysisResponse = await response.json() as AnalysisResponse;
    return data;
  }

  // Error path — parse the body safely before throwing
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  const detail = extractErrorDetail(body);
  const kind   = kindFromStatus(response.status);

  throw new AnalysisApiError(kind, detail, response.status);
}
