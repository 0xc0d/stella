import { useState } from "react";
import { Link, Loader2, Check, AlertCircle } from "lucide-react";
import { api } from "@/lib/api";

interface ArchiveImportBarProps {
  onImported: (id: number) => void;
}

export function ArchiveImportBar({ onImported }: ArchiveImportBarProps) {
  const [url, setUrl] = useState("");
  const [scraping, setScraping] = useState(false);
  const [result, setResult] = useState<{ id: number; title: string; title_translated?: string } | null>(null);
  const [error, setError] = useState("");

  async function handleScrape() {
    const trimmed = url.trim();
    if (!trimmed) return;
    setScraping(true);
    setResult(null);
    setError("");
    try {
      const res = await api.scrapeDoc(trimmed) as { id: number; title: string; title_translated?: string };
      setResult(res);
      setUrl("");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setScraping(false);
    }
  }

  return (
    <div className="px-3 py-2 border-b border-border space-y-2">
      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <Link size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="url"
            value={url}
            onChange={(e) => { setUrl(e.target.value); setResult(null); setError(""); }}
            placeholder="Paste Yakovlev doc URL to import..."
            className="w-full pl-8 pr-2 py-1.5 text-xs bg-transparent border border-border rounded text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            onKeyDown={(e) => e.key === "Enter" && !scraping && handleScrape()}
            disabled={scraping}
          />
        </div>
        <button
          onClick={handleScrape}
          disabled={scraping || !url.trim()}
          className="px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5 shrink-0"
        >
          {scraping ? <Loader2 size={12} className="animate-spin" /> : null}
          {scraping ? "Importing..." : "Import"}
        </button>
      </div>

      {result && (
        <button
          onClick={() => onImported(result.id)}
          className="flex items-center gap-1.5 text-xs text-green-600 dark:text-green-400 hover:underline"
        >
          <Check size={12} />
          <span className="truncate">{result.title_translated || result.title}</span>
        </button>
      )}

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle size={12} className="shrink-0" />
          <span className="truncate">{error}</span>
        </div>
      )}
    </div>
  );
}
