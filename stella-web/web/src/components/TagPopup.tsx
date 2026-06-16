import { useState, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTags } from "@/hooks/use-tags";
import { api } from "@/lib/api";
import { X, Tag, Check } from "lucide-react";

interface TagPopupProps {
  postId: number;
  currentTagNames: string[];
  position: { x: number; y: number };
  onClose: () => void;
}

export function TagPopup({ postId, currentTagNames, position, onClose }: TagPopupProps) {
  const { data: allTags } = useTags();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const currentTagObjects = (allTags ?? []).filter((t) => currentTagNames.includes(t.name));
  const currentTagIds = currentTagObjects.map((t) => t.id);

  const filtered = (allTags ?? []).filter((t) => {
    if (!search) return true;
    return t.name.toLowerCase().includes(search.toLowerCase());
  });

  const exactMatch = (allTags ?? []).some(
    (t) => t.name.toLowerCase() === search.trim().toLowerCase()
  );

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  async function toggleTag(tagId: number) {
    const isAdded = currentTagIds.includes(tagId);
    const newIds = isAdded
      ? currentTagIds.filter((id) => id !== tagId)
      : [...currentTagIds, tagId];
    await api.setPostTags(postId, newIds);
    qc.invalidateQueries({ queryKey: ["posts"] });
    qc.invalidateQueries({ queryKey: ["post", postId] });
    qc.invalidateQueries({ queryKey: ["tags"] });
  }

  async function createAndAdd() {
    const name = search.trim();
    if (!name) return;
    try {
      const result = await api.createTag(name);
      const newIds = [...currentTagIds, result.id];
      await api.setPostTags(postId, newIds);
      qc.invalidateQueries({ queryKey: ["posts"] });
      qc.invalidateQueries({ queryKey: ["post", postId] });
      qc.invalidateQueries({ queryKey: ["tags"] });
      setSearch("");
    } catch { /* tag may already exist */ }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (search.trim() && !exactMatch) {
        createAndAdd();
      } else if (search.trim() && exactMatch) {
        const tag = (allTags ?? []).find(
          (t) => t.name.toLowerCase() === search.trim().toLowerCase()
        );
        if (tag) toggleTag(tag.id);
        setSearch("");
      }
    }
  }

  const style: React.CSSProperties = {
    position: "fixed",
    left: Math.min(position.x, window.innerWidth - 260),
    top: Math.min(position.y, window.innerHeight - 300),
    zIndex: 70,
  };

  return (
    <>
      <div className="fixed inset-0 z-[69]" onClick={onClose} />
      <div
        ref={popupRef}
        style={style}
        className="bg-background border border-border rounded-lg shadow-xl w-[240px] overflow-hidden"
      >
        <div className="flex items-center gap-1.5 px-3 py-2 border-b border-border">
          <Tag size={13} className="text-muted-foreground shrink-0" />
          <span className="text-xs font-medium text-muted-foreground">Manage tags</span>
          <button onClick={onClose} className="ml-auto text-muted-foreground hover:text-foreground">
            <X size={14} />
          </button>
        </div>

        <div className="px-2 py-2">
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search or create tag..."
            className="w-full text-sm px-2 py-1.5 bg-background border border-border rounded text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <div className="max-h-[200px] overflow-y-auto">
          {filtered.map((tag) => {
            const isOn = currentTagIds.includes(tag.id);
            return (
              <button
                key={tag.id}
                onClick={() => toggleTag(tag.id)}
                className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center justify-between gap-2 transition-colors"
              >
                <span className={isOn ? "font-medium" : ""}>{tag.name}</span>
                {isOn && <Check size={14} className="text-primary shrink-0" />}
              </button>
            );
          })}

          {search.trim() && !exactMatch && (
            <button
              onClick={createAndAdd}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-muted flex items-center gap-2 text-primary border-t border-border"
            >
              <span>Create "{search.trim()}"</span>
            </button>
          )}

          {filtered.length === 0 && !search.trim() && (
            <div className="px-3 py-2 text-xs text-muted-foreground">No tags yet</div>
          )}
        </div>
      </div>
    </>
  );
}
