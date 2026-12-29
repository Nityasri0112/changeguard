import { X } from "lucide-react";

const MAX_CHARS = 100_000;

interface SpecEditorProps {
  id:          string;
  variant:     "old" | "new";
  value:       string;
  onChange:    (value: string) => void;
  error?:      string;
  disabled?:   boolean;
}

const PLACEHOLDER = `openapi: "3.0.3"
info:
  title: My API
  version: "1.0.0"
paths:
  /users/{id}:
    get:
      summary: Get user
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
      responses:
        "200":
          description: OK`;

export default function SpecEditor({
  id,
  variant,
  value,
  onChange,
  error,
  disabled = false,
}: SpecEditorProps) {
  const isOld      = variant === "old";
  const accentColor = isOld ? "var(--color-violet)" : "var(--color-cyan)";
  const badgeClass  = isOld ? "badge badge-violet" : "badge badge-cyan";
  const charCount   = value.length;
  const nearLimit   = charCount > MAX_CHARS * 0.9;
  const overLimit   = charCount > MAX_CHARS;

  const counterColor = overLimit
    ? "var(--color-danger)"
    : nearLimit
    ? "var(--color-warning)"
    : "var(--color-text-muted)";

  return (
    <div
      className={`spec-panel ${isOld ? "spec-panel-old" : "spec-panel-new"}${error ? " has-error" : ""}`}
      style={{ flex: "1 1 0", minWidth: 0 }}
    >
      {/* Panel header */}
      <div
        style={{
          display:        "flex",
          alignItems:     "center",
          justifyContent: "space-between",
          padding:        "14px 16px",
          gap:            "10px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {/* Accent dot */}
          <span
            style={{
              width:        "8px",
              height:       "8px",
              borderRadius: "50%",
              background:   accentColor,
              flexShrink:   0,
              boxShadow:    `0 0 6px ${accentColor}`,
            }}
          />
          <label
            htmlFor={id}
            style={{
              fontSize:   "0.875rem",
              fontWeight: 600,
              color:      "var(--color-text-primary)",
              cursor:     "pointer",
            }}
          >
            {isOld ? "Old API Specification" : "New API Specification"}
          </label>
          <span className={badgeClass} style={{ fontSize: "0.62rem" }}>
            {isOld ? "Before" : "After"}
          </span>
        </div>

        {/* Clear button — only shown when there is content */}
        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="btn-ghost"
            style={{ padding: "4px 10px", fontSize: "0.75rem", gap: "4px" }}
            aria-label={`Clear ${isOld ? "old" : "new"} specification`}
          >
            <X size={12} />
            Clear
          </button>
        )}
      </div>

      {/* Textarea */}
      <textarea
        id={id}
        className="spec-textarea"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={PLACEHOLDER}
        disabled={disabled}
        spellCheck={false}
        autoComplete="off"
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        style={{ opacity: disabled ? 0.5 : 1 }}
      />

      {/* Footer: hint / error + char counter */}
      <div
        style={{
          display:        "flex",
          alignItems:     "center",
          justifyContent: "space-between",
          padding:        "8px 16px",
          borderTop:      "1px solid var(--color-border)",
          gap:            "8px",
          minHeight:      "36px",
        }}
      >
        <div style={{ fontSize: "0.72rem", flex: 1 }}>
          {error ? (
            <span
              id={`${id}-error`}
              role="alert"
              style={{ color: "var(--color-danger)" }}
            >
              {error}
            </span>
          ) : (
            <span
              id={`${id}-hint`}
              style={{ color: "var(--color-text-muted)" }}
            >
              Paste YAML or JSON · OpenAPI 3.x
            </span>
          )}
        </div>
        <span
          style={{
            fontSize:   "0.72rem",
            fontFamily: "var(--font-mono)",
            color:      counterColor,
            flexShrink: 0,
          }}
          aria-live="polite"
          aria-label={`${charCount} of ${MAX_CHARS.toLocaleString()} characters`}
        >
          {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
        </span>
      </div>
    </div>
  );
}
