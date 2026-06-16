import { useState, useRef, useEffect } from "react";

interface SearchBarProps {
  onSearch: (query: string) => void;
  focusRef?: React.RefObject<{ focus: () => void } | null>;
}

export function SearchBar({ onSearch, focusRef }: SearchBarProps) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusRef) {
      (focusRef as any).current = { focus: () => inputRef.current?.focus() };
    }
  }, [focusRef]);

  function handleChange(v: string) {
    setValue(v);
    onSearch(v);
  }

  return (
    <div className="px-3 py-2 border-b border-border">
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Search posts... (/ to focus)"
        className="w-full px-3 py-1.5 text-sm border border-border rounded-md bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      />
    </div>
  );
}
