import { X } from "lucide-react";

interface KeyboardHelpProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: "j / ↓", action: "Next post" },
  { key: "k / ↑", action: "Previous post" },
  { key: "Enter", action: "Open selected post" },
  { key: "Esc", action: "Close article panel" },
  { key: "b", action: "Toggle bookmark" },
  { key: "/", action: "Focus search" },
  { key: "?", action: "Show this help" },
];

export function KeyboardHelp({ open, onClose }: KeyboardHelpProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-background border border-border rounded-lg p-6 w-80 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-3">
          <h2 className="font-semibold">Keyboard Shortcuts</h2>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="space-y-2">
          {SHORTCUTS.map((s) => (
            <div key={s.key} className="flex justify-between text-sm">
              <kbd className="bg-muted px-2 py-0.5 rounded text-xs font-mono">
                {s.key}
              </kbd>
              <span className="text-muted-foreground">{s.action}</span>
            </div>
          ))}
        </div>
        <button
          onClick={onClose}
          className="mt-4 w-full py-1.5 bg-muted rounded text-sm"
        >
          Close
        </button>
      </div>
    </div>
  );
}
