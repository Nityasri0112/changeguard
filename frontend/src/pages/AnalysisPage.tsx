import { useState } from "react";
import { ArrowRight, FlaskConical, Zap, AlertCircle } from "lucide-react";
import Layout from "../components/Layout";
import SpecEditor from "../components/SpecEditor";
import ConsumerInput, { type ConsumerEntry } from "../components/ConsumerInput";

// ── Sample specifications ────────────────────────────────────────────────────
// A realistic breaking change: the new spec adds `email` to the `required`
// array of the response schema. oasdiff classifies this as a breaking change
// because existing consumers that omit `email` will now fail validation.

const SAMPLE_OLD = `openapi: "3.0.3"
info:
  title: User Service API
  version: "1.0.0"
paths:
  /users/{id}:
    get:
      operationId: getUser
      summary: Get a user by ID
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
      responses:
        "200":
          description: User found
          content:
            application/json:
              schema:
                type: object
                required:
                  - id
                  - name
                properties:
                  id:
                    type: string
                  name:
                    type: string
                  email:
                    type: string
        "404":
          description: User not found
  /users:
    post:
      operationId: createUser
      summary: Create a new user
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - name
              properties:
                name:
                  type: string
                email:
                  type: string
      responses:
        "201":
          description: User created
`;

const SAMPLE_NEW = `openapi: "3.0.3"
info:
  title: User Service API
  version: "2.0.0"
paths:
  /users/{id}:
    get:
      operationId: getUser
      summary: Get a user by ID
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
      responses:
        "200":
          description: User found
          content:
            application/json:
              schema:
                type: object
                required:
                  - id
                  - name
                  - email
                properties:
                  id:
                    type: string
                  name:
                    type: string
                  email:
                    type: string
        "404":
          description: User not found
  /users:
    post:
      operationId: createUser
      summary: Create a new user
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - name
                - email
              properties:
                name:
                  type: string
                email:
                  type: string
      responses:
        "201":
          description: User created
`;

// ── Validation ───────────────────────────────────────────────────────────────
const MAX_CHARS = 100_000;

interface SpecErrors {
  old?: string;
  new?: string;
}

function validateSpecs(oldSpec: string, newSpec: string): SpecErrors {
  const errors: SpecErrors = {};

  if (!oldSpec.trim()) {
    errors.old = "Old specification is required.";
  } else if (oldSpec.length > MAX_CHARS) {
    errors.old = `Exceeds the ${MAX_CHARS.toLocaleString()} character limit.`;
  }

  if (!newSpec.trim()) {
    errors.new = "New specification is required.";
  } else if (newSpec.length > MAX_CHARS) {
    errors.new = `Exceeds the ${MAX_CHARS.toLocaleString()} character limit.`;
  }

  return errors;
}

// ── Page ─────────────────────────────────────────────────────────────────────
export default function AnalysisPage() {
  const [oldSpec,   setOldSpec]   = useState("");
  const [newSpec,   setNewSpec]   = useState("");
  const [consumers, setConsumers] = useState<ConsumerEntry[]>([]);
  const [errors,    setErrors]    = useState<SpecErrors>({});
  const [touched,   setTouched]   = useState(false);

  const liveErrors = touched ? validateSpecs(oldSpec, newSpec) : {};
  const hasErrors  = Object.keys(liveErrors).length > 0;
  const canSubmit  = oldSpec.trim().length > 0
    && newSpec.trim().length > 0
    && oldSpec.length <= MAX_CHARS
    && newSpec.length <= MAX_CHARS;

  function handleLoadSample() {
    setOldSpec(SAMPLE_OLD);
    setNewSpec(SAMPLE_NEW);
    setErrors({});
    setTouched(false);
  }

  function handleSubmit() {
    setTouched(true);
    const errs = validateSpecs(oldSpec, newSpec);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    // consumer_sources for the API call — Record<filename, source>
    const _consumerSources: Record<string, string> = Object.fromEntries(
      consumers.map((e) => [e.filename, e.source])
    );
    void _consumerSources; // Stage 6 will pass this to runAnalysis()
  }

  return (
    <Layout>
      <div
        style={{
          minHeight:  "calc(100vh - 60px)",
          background: "var(--color-bg-base)",
          padding:    "3rem 1.5rem 5rem",
        }}
      >
        <div style={{ maxWidth: "1200px", margin: "0 auto" }}>

          {/* ── Page header ── */}
          <div style={{ marginBottom: "2.5rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "1rem", flexWrap: "wrap" }}>
              <span className="badge badge-blue" style={{ fontSize: "0.68rem" }}>
                Analysis
              </span>
              <span style={{ color: "var(--color-text-muted)", fontSize: "0.75rem" }}>
                Step 1 of 3 — Specifications
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "1.5rem", flexWrap: "wrap" }}>
              <div>
                <h1
                  style={{
                    fontSize:      "clamp(1.6rem, 3vw, 2.2rem)",
                    fontWeight:    800,
                    letterSpacing: "-0.025em",
                    margin:        "0 0 0.6rem",
                    color:         "var(--color-text-primary)",
                  }}
                >
                  Analyze API Changes
                </h1>
                <p style={{ color: "var(--color-text-secondary)", fontSize: "0.95rem", margin: 0, maxWidth: "520px", lineHeight: 1.65 }}>
                  Paste your old and new OpenAPI specifications to detect breaking
                  changes and identify affected Python consumers.
                </p>
              </div>

              {/* Load sample button */}
              <button
                type="button"
                onClick={handleLoadSample}
                className="btn-ghost"
                style={{ flexShrink: 0, alignSelf: "flex-start" }}
              >
                <FlaskConical size={14} />
                Load Sample
              </button>
            </div>
          </div>

          {/* ── Spec editors ── */}
          <div
            style={{
              display:  "flex",
              gap:      "1rem",
              alignItems: "stretch",
              flexWrap: "wrap",
            }}
          >
            <SpecEditor
              id="spec-old"
              variant="old"
              value={oldSpec}
              onChange={(v) => { setOldSpec(v); if (touched) setErrors(validateSpecs(v, newSpec)); }}
              error={liveErrors.old ?? errors.old}
            />

            {/* Arrow divider */}
            <div
              aria-hidden="true"
              style={{
                display:        "flex",
                flexDirection:  "column",
                alignItems:     "center",
                justifyContent: "center",
                gap:            "6px",
                flexShrink:     0,
                padding:        "0 4px",
                alignSelf:      "center",
              }}
            >
              <div style={{ width: "1px", height: "40px", background: "var(--color-border)" }} />
              <div
                style={{
                  width:        "32px",
                  height:       "32px",
                  borderRadius: "50%",
                  background:   "var(--color-bg-elevated)",
                  border:       "1px solid var(--color-border-bright)",
                  display:      "flex",
                  alignItems:   "center",
                  justifyContent: "center",
                  flexShrink:   0,
                }}
              >
                <ArrowRight size={14} style={{ color: "var(--color-text-muted)" }} />
              </div>
              <div style={{ width: "1px", height: "40px", background: "var(--color-border)" }} />
            </div>

            <SpecEditor
              id="spec-new"
              variant="new"
              value={newSpec}
              onChange={(v) => { setNewSpec(v); if (touched) setErrors(validateSpecs(oldSpec, v)); }}
              error={liveErrors.new ?? errors.new}
            />
          </div>

          {/* ── Consumer files ── */}
          <ConsumerInput entries={consumers} onChange={setConsumers} />

          {/* ── Action bar ── */}
          <div
            style={{
              marginTop:      "1.5rem",
              display:        "flex",
              alignItems:     "center",
              justifyContent: "space-between",
              flexWrap:       "wrap",
              gap:            "1rem",
            }}
          >
            {/* Validation summary */}
            <div style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>
              {hasErrors ? (
                <span style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--color-danger)" }}>
                  <AlertCircle size={14} />
                  Fix the errors above before running the analysis.
                </span>
              ) : canSubmit ? (
                <span style={{ color: "var(--color-success)" }}>
                  Ready to run.{consumers.length > 0 ? ` ${consumers.length} consumer file${consumers.length > 1 ? "s" : ""} added.` : " No consumer files added (optional)."}
                </span>
              ) : (
                <span>Paste both specifications to continue.</span>
              )}
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              className="btn-primary"
              disabled={!canSubmit}
              style={{ padding: "11px 28px", fontSize: "0.95rem" }}
            >
              <Zap size={15} />
              Run Analysis
            </button>
          </div>

        </div>
      </div>
    </Layout>
  );
}
