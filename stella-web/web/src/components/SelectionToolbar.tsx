import { useState } from "react";
import { MessageSquare, Copy, Check, X } from "lucide-react";
import { ANNOTATION_COLORS } from "@/lib/annotations";

interface SelectionToolbarProps {
  position: { top: number; left: number };
  onHighlight: (color: string) => void;
  onComment: (color: string) => void;
  onRemoveHighlight?: () => void;
  existingColor?: string;
  onDismiss: () => void;
}

export function SelectionToolbar({ position, onHighlight, onComment, onRemoveHighlight, existingColor, onDismiss }: SelectionToolbarProps) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    const sel = window.getSelection();
    if (sel) {
      navigator.clipboard.writeText(sel.toString());
      setCopied(true);
      setTimeout(() => { setCopied(false); onDismiss(); }, 600);
    }
  }

  return (
    <div
      className="fixed z-[100] bg-background border border-border rounded-xl shadow-lg min-w-[200px] overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150"
      style={{ top: position.top, left: position.left }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="py-1">
        <button
          onClick={handleCopy}
          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted/80 transition-colors"
        >
          {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} className="text-muted-foreground" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>

        <div className="mx-2 border-t border-border" />

        <div className="px-3 py-2 flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Highlight</span>
          <div className="flex gap-1.5">
            {ANNOTATION_COLORS.map((c) => (
              <button
                key={c.name}
                className={`w-5 h-5 rounded-full ${c.dot} hover:scale-110 transition-all ${
                  existingColor === c.name ? "ring-2 ring-ring ring-offset-1 ring-offset-background" : ""
                }`}
                title={c.name}
                onClick={() => onHighlight(c.name)}
              />
            ))}
            {existingColor && onRemoveHighlight && (
              <button
                className="w-5 h-5 rounded-full bg-muted/80 flex items-center justify-center hover:bg-destructive/20 hover:text-destructive transition-all"
                title="Remove highlight"
                onClick={onRemoveHighlight}
              >
                <X size={11} />
              </button>
            )}
          </div>
        </div>

        <div className="mx-2 border-t border-border" />

        <button
          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted/80 transition-colors"
          onClick={() => onComment(existingColor || "yellow")}
        >
          <MessageSquare size={14} className="text-muted-foreground" />
          <span>Note</span>
        </button>
      </div>
    </div>
  );
}
