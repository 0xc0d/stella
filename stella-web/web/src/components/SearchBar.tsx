import { useRef, useEffect } from "react";
import { Search } from "lucide-react";

interface SearchBarProps {
  value: string;
  onSearch: (query: string) => void;
  focusRef?: React.RefObject<{ focus: () => void } | null>;
}

export function SearchBar({ value, onSearch, focusRef }: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusRef) {
      (focusRef as any).current = { focus: () => inputRef.current?.focus() };
    }
  }, [focusRef]);

  return (
    <div className="px-3 py-2 border-b border-border">
      <div className="relative">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search posts... (/ to focus)"
          className="w-full pl-8 pr-3 py-1.5 text-sm border border-border rounded-md bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
    </div>
  );
}
