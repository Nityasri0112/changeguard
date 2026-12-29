// ─────────────────────────────────────────────────────────────────────────────
// Types mirroring backend app/schemas/analysis.py exactly.
// Field names, nullability and nesting match the Pydantic models 1:1.
// ─────────────────────────────────────────────────────────────────────────────

// POST /analysis/run — request body
export interface AnalysisRequest {
  old_spec: string;           // min 1 char, max 100 000 chars
  new_spec: string;           // min 1 char, max 100 000 chars
  consumer_sources: Record<string, string>; // filename → source, max 20 files, max 50 000 chars each
}

// Mirrors AffectedConsumer Pydantic model
export interface AffectedConsumer {
  file: string;
  line: number;
  type: string;
}

// Mirrors BreakingChangeImpact Pydantic model
export interface BreakingChangeImpact {
  change_id:          string | null;
  path:               string;
  operation:          string | null;
  description:        string | null;
  affected_consumers: AffectedConsumer[];
  impact_count:       number;
}

// POST /analysis/run — success response (HTTP 200)
export interface AnalysisResponse {
  breaking_changes_count: number;
  impacts:                BreakingChangeImpact[];
}

// ─────────────────────────────────────────────────────────────────────────────
// FastAPI error response shape.
// HTTPException always serialises as { "detail": string }.
// Pydantic validation errors (HTTP 422) serialise as
//   { "detail": [{ "loc": [...], "msg": string, "type": string }] }
// We normalise both into a single string for display.
// ─────────────────────────────────────────────────────────────────────────────
interface FastApiErrorDetail {
  loc:  (string | number)[];
  msg:  string;
  type: string;
}

interface FastApiErrorBody {
  detail: string | FastApiErrorDetail[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Client-side error type.
// kind maps to the HTTP status codes the backend can return:
//
//   "validation"    → 400  SpecValidationError | ConsumerValidationError
//   "unprocessable" → 422  DiffExecutionError  (also Pydantic field errors)
//   "unavailable"   → 503  DiffToolNotFoundError
//   "bad_gateway"   → 502  DiffOutputError
//   "server"        → 500  EngineOutputError
//   "too_large"     → 413  BodySizeLimitMiddleware (1.5 MB limit)
//   "network"       → fetch() threw (backend down, DNS failure, etc.)
// ─────────────────────────────────────────────────────────────────────────────
export type ApiErrorKind =
  | "validation"
  | "unprocessable"
  | "unavailable"
  | "bad_gateway"
  | "server"
  | "too_large"
  | "network";

export class AnalysisApiError extends Error {
  constructor(
    public readonly kind:    ApiErrorKind,
    public readonly detail:  string,
    public readonly status?: number,
  ) {
    super(detail);
    this.name = "AnalysisApiError";
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Internal helper — normalise FastAPI error body to a plain string.
// Exported so it can be unit-tested independently if needed.
// ─────────────────────────────────────────────────────────────────────────────
export function extractErrorDetail(body: unknown): string {
  if (typeof body !== "object" || body === null) return "An unexpected error occurred.";

  const { detail } = body as FastApiErrorBody;

  if (typeof detail === "string") return detail;

  if (Array.isArray(detail) && detail.length > 0) {
    // Pydantic validation error — join all messages
    return detail
      .map((d) => {
        const loc = d.loc.slice(1).join(" → "); // drop "body" prefix
        return loc ? `${loc}: ${d.msg}` : d.msg;
      })
      .join("; ");
  }

  return "An unexpected error occurred.";
}
