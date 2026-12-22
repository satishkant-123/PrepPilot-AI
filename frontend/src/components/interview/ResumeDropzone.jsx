import { FileText, Upload, X } from "lucide-react";
import { useRef, useState } from "react";

const MAX_FILE_SIZE_MB = 5;
const MAX_FILE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export function ResumeDropzone({ file, onFileChange, error, onError }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function validateAndSelect(candidate) {
    if (!candidate) return;
    const isPdfExt = candidate.name.toLowerCase().endsWith(".pdf");
    const isPdfMime = !candidate.type || candidate.type === "application/pdf";

    if (!isPdfExt || !isPdfMime) {
      onError?.("Please select a valid PDF (.pdf) resume file.");
      return;
    }
    if (candidate.size === 0) {
      onError?.("The selected PDF file appears to be empty.");
      return;
    }
    if (candidate.size > MAX_FILE_BYTES) {
      onError?.(`Resume PDF must be ${MAX_FILE_SIZE_MB} MB or smaller.`);
      return;
    }

    onError?.("");
    onFileChange(candidate);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    validateAndSelect(event.dataTransfer.files?.[0]);
  }

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-lg border border-dashed p-5 text-center transition ${
          dragging
            ? "border-[var(--pp-primary)] bg-[var(--pp-accent)]"
            : error
            ? "border-[var(--pp-danger)] bg-[var(--pp-danger-soft)]"
            : "border-[var(--pp-border-strong)] bg-[var(--pp-surface-alt)] hover:border-[var(--pp-primary)]"
        }`}
      >
        <input
          ref={inputRef}
          id="resume-upload"
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            validateAndSelect(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        {file ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--pp-border)] bg-[var(--pp-surface)] px-3.5 py-2.5 text-left">
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="h-4 w-4 shrink-0 text-[var(--pp-primary)]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--pp-ink)]">{file.name}</p>
                <p className="text-xs text-[var(--pp-muted)]">
                  {(file.size / 1024).toFixed(1)} KB · PDF selected
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onFileChange(null);
                onError?.("");
              }}
              aria-label="Remove selected resume"
              className="rounded-md p-1 text-[var(--pp-muted)] hover:bg-[var(--pp-surface-alt)] hover:text-[var(--pp-ink)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Upload className="mx-auto h-5 w-5 text-[var(--pp-muted)]" aria-hidden="true" />
            <p className="text-sm text-[var(--pp-muted)]">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="font-medium text-[var(--pp-primary)] hover:underline cursor-pointer"
              >
                Choose a PDF file
              </button>{" "}
              or drag and drop here
            </p>
            <p className="text-xs text-[var(--pp-muted)]">
              Text-based PDF only, up to {MAX_FILE_SIZE_MB} MB (scanned image PDFs / OCR not
              supported)
            </p>
          </div>
        )}
      </div>

      {error && <p className="text-xs text-[var(--pp-danger-text)]">{error}</p>}
    </div>
  );
}
