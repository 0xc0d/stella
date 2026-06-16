import { X } from "lucide-react";

interface ActiveFiltersProps {
  activeSite: string | null;
  activeTag: string | null;
  showBookmarks: boolean;
  dateFrom: string;
  dateTo: string;
  onClearSite: () => void;
  onClearTag: () => void;
  onClearBookmarks: () => void;
  onClearDates: () => void;
}

interface FilterChip {
  key: string;
  label: string;
  onClear: () => void;
}

export function ActiveFilters({
  activeSite,
  activeTag,
  showBookmarks,
  dateFrom,
  dateTo,
  onClearSite,
  onClearTag,
  onClearBookmarks,
  onClearDates,
}: ActiveFiltersProps) {
  const filters: FilterChip[] = [];

  if (activeSite) filters.push({ key: "site", label: `Site: ${activeSite}`, onClear: onClearSite });
  if (activeTag) filters.push({ key: "tag", label: `Tag: ${activeTag}`, onClear: onClearTag });
  if (showBookmarks) filters.push({ key: "bookmarks", label: "Bookmarked", onClear: onClearBookmarks });
  if (dateFrom && dateTo) {
    filters.push({ key: "dates", label: `${dateFrom} – ${dateTo}`, onClear: onClearDates });
  } else if (dateFrom) {
    filters.push({ key: "dates", label: `From ${dateFrom}`, onClear: onClearDates });
  } else if (dateTo) {
    filters.push({ key: "dates", label: `To ${dateTo}`, onClear: onClearDates });
  }

  if (filters.length === 0) return null;

  function clearAll() {
    if (activeSite) onClearSite();
    if (activeTag) onClearTag();
    if (showBookmarks) onClearBookmarks();
    if (dateFrom || dateTo) onClearDates();
  }

  return (
    <div className="px-3 py-2 border-b border-border flex items-center gap-2 flex-wrap">
      {filters.map((f) => (
        <span
          key={f.key}
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-muted text-muted-foreground border border-border"
        >
          {f.label}
          <button
            onClick={f.onClear}
            className="hover:text-foreground ml-0.5"
            aria-label={`Remove ${f.label} filter`}
          >
            <X size={10} />
          </button>
        </span>
      ))}
      {filters.length > 1 && (
        <button
          onClick={clearAll}
          className="text-xs text-muted-foreground hover:text-foreground ml-auto underline underline-offset-2"
        >
          Clear all
        </button>
      )}
    </div>
  );
}
