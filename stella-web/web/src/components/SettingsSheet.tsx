import { useSettings, useUpdateSettings } from "@/hooks/use-settings";

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsSheet({ open, onClose }: SettingsSheetProps) {
  const { data: settings } = useSettings();
  const update = useUpdateSettings();

  if (!open) return null;

  const fontFamily = settings?.font_family || "sans";
  const fontSize = settings?.font_size || "16";
  const lineHeight = settings?.line_height || "1.8";
  const contentWidth = settings?.content_width || "700";

  function set(key: string, value: string) {
    update.mutate({ [key]: value });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div
        className="w-80 bg-background border-l border-border p-4 overflow-y-auto h-full shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-semibold">Reading Settings</h2>
          <button onClick={onClose} className="text-muted-foreground">✕</button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-sm text-muted-foreground">Font</label>
            <select
              value={fontFamily}
              onChange={(e) => set("font_family", e.target.value)}
              className="w-full mt-1 px-2 py-1 border border-border rounded bg-background text-foreground text-sm"
            >
              <option value="sans">Sans-serif</option>
              <option value="serif">Serif</option>
              <option value="mono">Monospace</option>
            </select>
          </div>

          <div>
            <label className="text-sm text-muted-foreground">
              Font Size: {fontSize}px
            </label>
            <input
              type="range"
              min="12"
              max="24"
              value={fontSize}
              onChange={(e) => set("font_size", e.target.value)}
              className="w-full mt-1"
            />
          </div>

          <div>
            <label className="text-sm text-muted-foreground">
              Line Height: {lineHeight}
            </label>
            <input
              type="range"
              min="1.2"
              max="2.4"
              step="0.1"
              value={lineHeight}
              onChange={(e) => set("line_height", e.target.value)}
              className="w-full mt-1"
            />
          </div>

          <div>
            <label className="text-sm text-muted-foreground">
              Content Width: {contentWidth}px
            </label>
            <input
              type="range"
              min="400"
              max="1000"
              step="50"
              value={contentWidth}
              onChange={(e) => set("content_width", e.target.value)}
              className="w-full mt-1"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
