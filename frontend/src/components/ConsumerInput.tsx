import { useRef, useState } from "react";
import { Upload, FileCode, X, Trash2, Plus, AlertCircle } from "lucide-react";

// ── Constants (mirror backend limits exactly) ────────────────────────────────
const MAX_FILES      = 20;
const MAX_FILE_BYTES = 50 * 1024; // 50 KB — enforced as UTF-8 bytes throughout

// ── Types ────────────────────────────────────────────────────────────────────
export interface ConsumerEntry {
  filename: string;
  source:   string;
  sizeBytes: number;
  origin:   "uploaded" | "pasted";
}

interface Props {
  entries:  ConsumerEntry[];
  onChange: (entries: ConsumerEntry[]) => void;
}

// ── Validation helpers ───────────────────────────────────────────────────────
function validateFilename(name: string): string | null {
  if (!name.endsWith(".py"))           return "Filename must end in .py";
  if (/[/\\]/.test(name))             return "Filename must not contain path separators.";
  if (name.includes(".."))            return "Filename must not contain '..'.";
  if (!/^[\w\-. ]+$/.test(name))      return "Filename contains invalid characters.";
  return null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function utf8Bytes(str: string): number {
  return new TextEncoder().encode(str).length;
}

// ── Component ────────────────────────────────────────────────────────────────
export default function ConsumerInput({ entries, onChange }: Props) {
  const fileInputRef        = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [dropErrors, setDropErrors] = useState<string[]>([]);

  // Manual paste state
  const [pasteFilename, setPasteFilename] = useState("");
  const [pasteSource,   setPasteSource]   = useState("");
  const [pasteError,    setPasteError]    = useState<string | null>(null);

  const atLimit = entries.length >= MAX_FILES;

  // ── File processing ────────────────────────────────────────────────────────
  // Validates the entire batch upfront, reads all accepted files in parallel
  // via Promise.all, then fires a single onChange with the complete final state.
  function processFiles(files: FileList | File[]) {
    const fileArray = Array.from(files);
    const errors: string[] = [];
    // Filenames accepted in this batch — used for intra-batch duplicate detection
    const batchNames = new Set<string>();
    // Files that passed all pre-read validation
    const accepted: File[] = [];

    for (const file of fileArray) {
      const nameErr = validateFilename(file.name);
      if (nameErr) { errors.push(`${file.name}: ${nameErr}`); continue; }

      if (file.size === 0) {
        errors.push(`${file.name}: file is empty.`);
        continue;
      }

      if (file.size > MAX_FILE_BYTES) {
        errors.push(`${file.name}: exceeds the 50 KB limit (${formatBytes(file.size)}).`);
        continue;
      }

      if (entries.some((e) => e.filename === file.name) || batchNames.has(file.name)) {
        errors.push(`${file.name}: already added.`);
        continue;
      }

      if (entries.length + accepted.length >= MAX_FILES) {
        errors.push(`${file.name}: maximum of ${MAX_FILES} files reached.`);
        continue;
      }

      batchNames.add(file.name);
      accepted.push(file);
    }

    setDropErrors(errors);

    if (accepted.length === 0) return;

    // Read all accepted files in parallel, then commit one atomic state update
    void Promise.all(
      accepted.map((file) =>
        file.text().then((text): ConsumerEntry | null => {
          if (text.trim() === "") {
            setDropErrors((prev) => [...prev, `${file.name}: file contains no code (empty or whitespace only).`]);
            return null;
          }
          const sizeBytes = utf8Bytes(text);
          // Re-check UTF-8 byte size after decoding (edge case: BOM or encoding overhead)
          if (sizeBytes > MAX_FILE_BYTES) {
            setDropErrors((prev) => [...prev, `${file.name}: exceeds the 50 KB limit after decoding (${formatBytes(sizeBytes)}).`]);
            return null;
          }
          return { filename: file.name, source: text, sizeBytes, origin: "uploaded" };
        })
      )
    ).then((results) => {
      const valid = results.filter((r): r is ConsumerEntry => r !== null);
      if (valid.length > 0) onChange([...entries, ...valid]);
    });
  }

  // ── Drag handlers ──────────────────────────────────────────────────────────
  function onDragOver(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(true);
  }
  function onDragLeave(e: React.DragEvent) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragActive(false);
  }
  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    processFiles(e.dataTransfer.files);
  }
  function onFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files) processFiles(e.target.files);
    e.target.value = ""; // allow re-selecting same file
  }

  // ── Manual paste ──────────────────────────────────────────────────────────
  function handleAddPaste() {
    const name = pasteFilename.trim();
    const src  = pasteSource.trim();

    const nameErr = validateFilename(name);
    if (nameErr)  { setPasteError(nameErr); return; }
    if (!src)     { setPasteError("Source code cannot be empty."); return; }
    const srcBytes = utf8Bytes(src);
    if (srcBytes > MAX_FILE_BYTES) {
      setPasteError(`Exceeds the 50 KB limit (${formatBytes(srcBytes)}).`);
      return;
    }
    if (entries.some((e) => e.filename === name)) {
      setPasteError(`"${name}" is already added.`);
      return;
    }
    if (atLimit) {
      setPasteError(`Maximum of ${MAX_FILES} files reached.`);
      return;
    }

    onChange([...entries, {
      filename:  name,
      source:    src,
      sizeBytes: utf8Bytes(src),
      origin:    "pasted",
    }]);
    setPasteFilename("");
    setPasteSource("");
    setPasteError(null);
  }

  function removeEntry(filename: string) {
    onChange(entries.filter((e) => e.filename !== filename));
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ marginTop: "2rem" }}>

      {/* Section header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem", flexWrap: "wrap", gap: "8px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <FileCode size={16} style={{ color: "var(--color-blue-light)" }} />
            <span style={{ fontWeight: 600, fontSize: "0.95rem", color: "var(--color-text-primary)" }}>
              Python Consumer Files
            </span>
            <span className="badge badge-blue" style={{ fontSize: "0.62rem" }}>Optional</span>
          </div>
          <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--color-text-secondary)" }}>
            Upload or paste Python files that call your API. ChangeGuard will scan them for affected call sites.
          </p>
        </div>
        {entries.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", fontFamily: "var(--font-mono)" }}>
              {entries.length} / {MAX_FILES} files
            </span>
            <button
              type="button"
              onClick={() => { onChange([]); setDropErrors([]); }}
              className="btn-ghost"
              style={{ padding: "4px 10px", fontSize: "0.75rem", gap: "4px", color: "var(--color-danger)", borderColor: "rgba(239,68,68,0.25)" }}
            >
              <Trash2 size={12} />
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Drop zone */}
      {!atLimit && (
        <div
          className={`drop-zone${dragActive ? " drag-active" : ""}`}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click(); }}
          role="button"
          tabIndex={0}
          aria-label="Drop Python files here or click to browse"
          style={{ padding: "2rem", textAlign: "center" }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".py"
            multiple
            onChange={onFileInputChange}
            style={{ display: "none" }}
            aria-hidden="true"
          />
          <Upload
            size={28}
            style={{
              color: dragActive ? "var(--color-cyan)" : "var(--color-text-muted)",
              marginBottom: "10px",
              transition: "color 0.2s",
            }}
          />
          <p style={{ margin: "0 0 4px", fontSize: "0.9rem", fontWeight: 600, color: dragActive ? "var(--color-cyan)" : "var(--color-text-primary)" }}>
            Drop Python files here
          </p>
          <p style={{ margin: "0 0 14px", fontSize: "0.78rem", color: "var(--color-text-muted)" }}>
            Upload .py files · Maximum {MAX_FILES} files · 50 KB per file
          </p>
          <span className="btn-ghost" style={{ pointerEvents: "none", padding: "6px 16px", fontSize: "0.8rem" }}>
            Browse files
          </span>
        </div>
      )}

      {atLimit && (
        <div style={{ padding: "12px 16px", borderRadius: "var(--radius-md)", background: "rgba(37,99,235,0.08)", border: "1px solid rgba(37,99,235,0.2)", fontSize: "0.8rem", color: "var(--color-blue-light)" }}>
          Maximum of {MAX_FILES} files reached. Remove a file to add another.
        </div>
      )}

      {/* Drop errors */}
      {dropErrors.length > 0 && (
        <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "4px" }}>
          {dropErrors.map((err, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.78rem", color: "var(--color-danger)" }}>
              <AlertCircle size={13} style={{ flexShrink: 0 }} />
              {err}
            </div>
          ))}
        </div>
      )}

      {/* Manual paste section */}
      <div
        className="spec-panel"
        style={{ marginTop: "1rem", borderTop: "2px solid var(--color-blue-dim)" }}
      >
        <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "8px" }}>
          <span
            style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--color-blue-light)", flexShrink: 0, boxShadow: "0 0 6px var(--color-blue-light)" }}
          />
          <span style={{ fontWeight: 600, fontSize: "0.875rem", color: "var(--color-text-primary)" }}>
            Or paste Python source
          </span>
          <span className="badge badge-blue" style={{ fontSize: "0.62rem" }}>Optional</span>
        </div>

        <div style={{ padding: "0 16px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {/* Filename input */}
          <div>
            <label
              htmlFor="paste-filename"
              style={{ display: "block", fontSize: "0.75rem", color: "var(--color-text-secondary)", marginBottom: "5px" }}
            >
              Filename
            </label>
            <input
              id="paste-filename"
              type="text"
              className="paste-input"
              value={pasteFilename}
              onChange={(e) => { setPasteFilename(e.target.value); setPasteError(null); }}
              placeholder="user_service.py"
              spellCheck={false}
              style={{ width: "100%", maxWidth: "280px", padding: "8px 12px", fontSize: "0.82rem", fontFamily: "var(--font-mono)" }}
            />
          </div>

          {/* Source textarea */}
          <div>
            <label
              htmlFor="paste-source"
              style={{ display: "block", fontSize: "0.75rem", color: "var(--color-text-secondary)", marginBottom: "5px" }}
            >
              Source code
            </label>
            <textarea
              id="paste-source"
              className="paste-input spec-textarea"
              value={pasteSource}
              onChange={(e) => { setPasteSource(e.target.value); setPasteError(null); }}
              placeholder={"import requests\n\ndef get_user(user_id: str):\n    return requests.get(f\"/users/{user_id}\")"}
              spellCheck={false}
              style={{ minHeight: "140px", display: "block", width: "100%", borderRadius: "var(--radius-md)", borderTop: "1px solid var(--color-border)" }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "6px" }}>
              <span style={{ fontSize: "0.72rem", color: utf8Bytes(pasteSource) > MAX_FILE_BYTES ? "var(--color-danger)" : "var(--color-text-muted)", fontFamily: "var(--font-mono)" }}>
                {formatBytes(utf8Bytes(pasteSource))} / {formatBytes(MAX_FILE_BYTES)}
              </span>
            </div>
          </div>

          {/* Paste error */}
          {pasteError && (
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.78rem", color: "var(--color-danger)" }}>
              <AlertCircle size={13} style={{ flexShrink: 0 }} />
              {pasteError}
            </div>
          )}

          {/* Add button */}
          <div>
            <button
              type="button"
              onClick={handleAddPaste}
              className="btn-ghost"
              disabled={atLimit}
              style={{ gap: "6px", fontSize: "0.82rem" }}
            >
              <Plus size={14} />
              Add Source
            </button>
          </div>
        </div>
      </div>

      {/* File list */}
      {entries.length > 0 && (
        <div style={{ marginTop: "1.25rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--color-text-secondary)" }}>
              Added consumers
            </span>
            <span style={{ fontSize: "0.72rem", fontFamily: "var(--font-mono)", color: "var(--color-text-muted)" }}>
              {entries.length} / {MAX_FILES}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {entries.map((entry) => (
              <div key={entry.filename} className="consumer-file-row">
                <FileCode size={14} style={{ color: "var(--color-blue-light)", flexShrink: 0 }} />
                <span
                  style={{ fontFamily: "var(--font-mono)", fontSize: "0.82rem", color: "var(--color-text-primary)", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                >
                  {entry.filename}
                </span>
                <span style={{ fontSize: "0.72rem", color: "var(--color-text-muted)", fontFamily: "var(--font-mono)", flexShrink: 0 }}>
                  {formatBytes(entry.sizeBytes)}
                </span>
                <span
                  className={entry.origin === "uploaded" ? "badge badge-cyan" : "badge badge-violet"}
                  style={{ fontSize: "0.6rem", flexShrink: 0 }}
                >
                  {entry.origin}
                </span>
                <button
                  type="button"
                  onClick={() => removeEntry(entry.filename)}
                  className="btn-ghost"
                  style={{ padding: "3px 8px", fontSize: "0.72rem", gap: "3px", flexShrink: 0 }}
                  aria-label={`Remove ${entry.filename}`}
                >
                  <X size={11} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
