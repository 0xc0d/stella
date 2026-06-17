import { useState, useRef, useEffect } from "react";
import { Trash2 } from "lucide-react";
import { ANNOTATION_COLORS, getColorClasses } from "@/lib/annotations";
import type { Annotation } from "@/lib/types";

interface AnnotationPopoverProps {
  annotation: Annotation;
  position: { top: number; left: number };
  onUpdate: (data: { note?: string; color?: string }) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function AnnotationPopover({ annotation, position, onUpdate, onDelete, onClose }: AnnotationPopoverProps) {
  const [noteText, setNoteText] = useState(annotation.note ?? "");
  const colors = getColorClasses(annotation.color);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const noteTextRef = useRef(noteText);
  noteTextRef.current = noteText;

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    return () => {
      const current = noteTextRef.current.trim();
      const original = annotation.note?.trim() ?? "";
      if (current !== original) {
        onUpdate({ note: current || undefined });
      }
    };
  }, []);

  function saveAndClose() {
    const current = noteText.trim();
    const original = annotation.note?.trim() ?? "";
    if (current !== original) {
      onUpdate({ note: current || undefined });
    }
    onClose();
  }

  return (
    <div
      className="fixed z-[100] bg-background border border-border rounded-lg shadow-lg w-[280px] animate-in fade-in-0 zoom-in-95 duration-150"
      style={{ top: Math.min(position.top + 8, window.innerHeight - 250), left: Math.min(position.left, window.innerWidth - 300) }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {annotation.text && (
        <div className={`px-3 py-1.5 border-b border-border ${colors.bg} rounded-t-lg`}>
          <p className="text-xs text-muted-foreground line-clamp-2 italic">
            &ldquo;{annotation.text.length > 80 ? annotation.text.slice(0, 80) + "…" : annotation.text}&rdquo;
          </p>
        </div>
      )}

      <div className="px-3 py-2">
        <textarea
          ref={textareaRef}
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          className="w-full text-sm bg-transparent border-none p-0 text-foreground placeholder:text-muted-foreground focus:outline-none resize-none"
          rows={2}
          placeholder="Add a note..."
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onUpdate({ note: noteText || undefined, color: annotation.color });
              onClose();
            }
            if (e.key === "Escape") {
              saveAndClose();
            }
          }}
        />
      </div>

      <div className="px-3 py-1.5 border-t border-border flex items-center justify-between">
        <div className="flex gap-1.5">
          {ANNOTATION_COLORS.map((c) => (
            <button
              key={c.name}
              className={`w-4 h-4 rounded-full ${c.dot} hover:ring-2 ring-ring transition-all ${c.name === annotation.color ? "ring-2 ring-ring" : ""}`}
              onClick={() => onUpdate({ note: noteText || undefined, color: c.name })}
            />
          ))}
        </div>
        <button
          onClick={onDelete}
          className="p-1 hover:bg-destructive/10 rounded text-muted-foreground hover:text-destructive transition-colors"
          title="Remove highlight"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}
