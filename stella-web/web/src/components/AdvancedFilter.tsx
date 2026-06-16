import { useState, useEffect, useRef, useCallback } from "react";
import { useSites } from "@/hooks/use-sites";
import { useTags } from "@/hooks/use-tags";
import { ChevronDown, ChevronUp, Search, Filter, CalendarDays, X } from "lucide-react";

export interface AdvancedFilterState {
  titleWords: string;
  titleMode: "any" | "all";
  textWords: string;
  textMode: "any" | "all";
  selectedTags: string[];
  selectedSites: string[];
  dateFrom: string;
  dateTo: string;
}

interface AdvancedFilterProps {
  value: AdvancedFilterState;
  onChange: (state: AdvancedFilterState) => void;
}

const emptyFilter: AdvancedFilterState = {
  titleWords: "",
  titleMode: "any",
  textWords: "",
  textMode: "any",
  selectedTags: [],
  selectedSites: [],
  dateFrom: "",
  dateTo: "",
};

export function isFilterActive(f: AdvancedFilterState): boolean {
  return !!(f.titleWords || f.textWords || f.selectedTags.length || f.selectedSites.length || f.dateFrom || f.dateTo);
}

export function getEmptyFilter(): AdvancedFilterState {
  return { ...emptyFilter };
}

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    timer.current = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer.current);
  }, [value, delay]);
  return debounced;
}

interface ChipInputProps {
  words: string;
  onWordsChange: (words: string) => void;
  placeholder: string;
}

const CHIP_SEP = "|||";

function parseChips(words: string): string[] {
  return words ? words.split(CHIP_SEP).filter(Boolean) : [];
}

function ChipInput({ words, onWordsChange, placeholder }: ChipInputProps) {
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const chips = parseChips(words);

  const addChip = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const existing = parseChips(words);
    if (!existing.includes(trimmed)) {
      onWordsChange([...existing, trimmed].join(CHIP_SEP));
    }
    setInputValue("");
  }, [words, onWordsChange]);

  const removeChip = useCallback((index: number) => {
    const existing = parseChips(words);
    existing.splice(index, 1);
    onWordsChange(existing.join(CHIP_SEP));
  }, [words, onWordsChange]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      addChip(inputValue);
    } else if (e.key === "Backspace" && inputValue === "" && chips.length > 0) {
      removeChip(chips.length - 1);
    }
  }

  return (
    <div
      className="flex flex-wrap items-center gap-1 min-h-[32px] px-2 py-1 bg-background border border-border rounded text-sm focus-within:ring-1 focus-within:ring-ring cursor-text"
      onClick={() => inputRef.current?.focus()}
    >
      <Search size={12} className="text-muted-foreground shrink-0" />
      {chips.map((chip, i) => (
        <span
          key={`${chip}-${i}`}
          className="flex items-center gap-0.5 bg-muted text-foreground text-xs px-1.5 py-0.5 rounded"
        >
          {chip}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); removeChip(i); }}
            className="text-muted-foreground hover:text-foreground"
          >
            <X size={10} />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => addChip(inputValue)}
        placeholder={chips.length === 0 ? placeholder : ""}
        className="flex-1 min-w-[60px] text-sm bg-transparent outline-none text-foreground placeholder:text-muted-foreground"
      />
    </div>
  );
}

export function AdvancedFilter({ value, onChange }: AdvancedFilterProps) {
  const [expanded, setExpanded] = useState(false);
  const { data: sites } = useSites();
  const { data: tags } = useTags();

  const active = isFilterActive(value);
  const activeCount = [
    value.titleWords, value.textWords,
    value.selectedTags.length > 0 ? "t" : "",
    value.selectedSites.length > 0 ? "s" : "",
    value.dateFrom, value.dateTo,
  ].filter(Boolean).length;

  function update(patch: Partial<AdvancedFilterState>) {
    onChange({ ...value, ...patch });
  }

  function toggleArrayItem(arr: string[], item: string): string[] {
    return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];
  }

  function handleClear() {
    onChange(getEmptyFilter());
  }

  return (
    <div className="border-b border-border">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <span className="flex items-center gap-1.5">
          <Filter size={12} />
          Filters
          {active && (
            <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-[10px] font-medium">
              {activeCount}
            </span>
          )}
        </span>
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {expanded && (
        <div className="px-3 pb-3 space-y-3 max-w-md">
          {/* Title search */}
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1">
              Title contains
            </label>
            <div className="flex gap-2">
              <div className="flex-1">
                <ChipInput
                  words={value.titleWords}
                  onWordsChange={(w) => update({ titleWords: w })}
                  placeholder="type a word, press Enter"
                />
              </div>
              <select
                value={value.titleMode}
                onChange={(e) => update({ titleMode: e.target.value as "any" | "all" })}
                className="text-xs bg-background border border-border rounded px-2 py-1 text-foreground self-start"
              >
                <option value="any">any</option>
                <option value="all">all</option>
              </select>
            </div>
          </div>

          {/* Text search */}
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1">
              Article text contains
            </label>
            <div className="flex gap-2">
              <div className="flex-1">
                <ChipInput
                  words={value.textWords}
                  onWordsChange={(w) => update({ textWords: w })}
                  placeholder="type a word, press Enter"
                />
              </div>
              <select
                value={value.textMode}
                onChange={(e) => update({ textMode: e.target.value as "any" | "all" })}
                className="text-xs bg-background border border-border rounded px-2 py-1 text-foreground self-start"
              >
                <option value="any">any</option>
                <option value="all">all</option>
              </select>
            </div>
          </div>

          {/* Date range */}
          <div>
            <label className="text-xs font-medium text-muted-foreground block mb-1 flex items-center gap-1">
              <CalendarDays size={11} /> Date range
            </label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={value.dateFrom}
                onChange={(e) => update({ dateFrom: e.target.value })}
                className="flex-1 text-xs bg-background text-foreground border border-border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-ring [color-scheme:light] dark:[color-scheme:dark]"
              />
              <span className="text-xs text-muted-foreground">to</span>
              <input
                type="date"
                value={value.dateTo}
                onChange={(e) => update({ dateTo: e.target.value })}
                className="flex-1 text-xs bg-background text-foreground border border-border rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-ring [color-scheme:light] dark:[color-scheme:dark]"
              />
            </div>
          </div>

          {/* Tags */}
          {tags && tags.length > 0 && (
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1">
                Tags
              </label>
              <div className="flex flex-wrap gap-1">
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    onClick={() => update({ selectedTags: toggleArrayItem(value.selectedTags, tag.name) })}
                    className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                      value.selectedTags.includes(tag.name)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sites */}
          {sites && sites.length > 0 && (
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1">
                Sites
              </label>
              <div className="flex flex-wrap gap-1">
                {sites.map((site) => (
                  <button
                    key={site.slug}
                    onClick={() => update({ selectedSites: toggleArrayItem(value.selectedSites, site.slug) })}
                    className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                      value.selectedSites.includes(site.slug)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {site.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {active && (
            <button
              onClick={handleClear}
              className="text-xs text-destructive hover:underline"
            >
              Clear all filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export { useDebounce };
