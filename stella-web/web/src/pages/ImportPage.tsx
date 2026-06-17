import { useState, useRef, type DragEvent, type ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, FileJson, Check, AlertCircle, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface ImportResult {
  status: string;
  bookmarks_applied: number;
  tags_applied: number;
  bookmarks_total: number;
  tags_total: number;
}

type UploadState = "idle" | "uploading" | "done" | "error";

export function ImportPage() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  const [state, setState] = useState<UploadState>("idle");
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  async function upload(file: File) {
    if (!file.name.endsWith(".json")) {
      setErrorMsg("Please upload a .json file (stella_state.json).");
      setState("error");
      return;
    }

    setState("uploading");
    setResult(null);
    setErrorMsg("");

    try {
      const form = new FormData();
      form.append("file", file);

      const res = await fetch("/api/import", { method: "POST", body: form });
      const body = await res.json();

      if (!res.ok) {
        throw new Error(body.error || res.statusText);
      }

      setResult(body as ImportResult);
      setState("done");
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "Upload failed");
      setState("error");
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    upload(files[0]);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    handleFiles(e.target.files);
  }

  const canUpload = state !== "uploading";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <div className="border-b border-border px-6 py-4 flex items-center gap-3">
        <button
          onClick={() => navigate("/")}
          className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 text-sm"
        >
          <ArrowLeft size={15} /> Back
        </button>
        <h1 className="text-base font-semibold tracking-wide">Import from Stella (Python)</h1>
      </div>

      {/* Content */}
      <div className="flex-1 flex items-start justify-center pt-16 px-6">
        <div className="w-full max-w-md space-y-6">

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              Upload your <code className="px-1 py-0.5 bg-muted rounded text-xs font-mono">stella_state.json</code> file
              to import bookmarks and tags from the Python Stella tool.
              Existing bookmarks and tags in the web app will not be removed.
            </p>
          </div>

          {/* Drop zone */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload stella_state.json"
            className={cn(
              "border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-colors",
              dragging
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary/50 hover:bg-muted/30",
              !canUpload && "pointer-events-none opacity-50"
            )}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => canUpload && inputRef.current?.click()}
            onKeyDown={(e) => e.key === "Enter" && canUpload && inputRef.current?.click()}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleChange}
            />

            {state === "uploading" ? (
              <div className="flex flex-col items-center gap-3 text-muted-foreground">
                <Upload size={32} className="animate-bounce" />
                <span className="text-sm">Importing…</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 text-muted-foreground">
                <FileJson size={32} />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    Drop stella_state.json here
                  </p>
                  <p className="text-xs">or click to browse</p>
                </div>
              </div>
            )}
          </div>

          {/* Result */}
          {state === "done" && result && (
            <div className="rounded-lg border border-border bg-muted/30 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Check size={16} className="text-green-600 dark:text-green-400" />
                Import complete
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Bookmarks applied</dt>
                <dd className="font-medium tabular-nums">
                  {result.bookmarks_applied}
                  {result.bookmarks_total > 0 && (
                    <span className="text-muted-foreground font-normal"> / {result.bookmarks_total}</span>
                  )}
                </dd>
                <dt className="text-muted-foreground">Tag assignments applied</dt>
                <dd className="font-medium tabular-nums">
                  {result.tags_applied}
                  {result.tags_total > 0 && (
                    <span className="text-muted-foreground font-normal"> / {result.tags_total}</span>
                  )}
                </dd>
              </dl>
              <p className="text-xs text-muted-foreground">
                "Applied" counts only posts that were found in this app's database. Posts not yet imported via the CLI tool are skipped.
              </p>
              <button
                onClick={() => navigate("/")}
                className="mt-1 w-full py-1.5 text-sm bg-primary text-primary-foreground rounded hover:opacity-90"
              >
                Go to feed
              </button>
            </div>
          )}

          {/* Error */}
          {state === "error" && errorMsg && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 flex items-start gap-2 text-sm text-destructive">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Reset after error */}
          {state === "error" && (
            <button
              onClick={() => { setState("idle"); setErrorMsg(""); }}
              className="w-full py-1.5 text-sm border border-border rounded hover:bg-muted"
            >
              Try again
            </button>
          )}

        </div>
      </div>
    </div>
  );
}
