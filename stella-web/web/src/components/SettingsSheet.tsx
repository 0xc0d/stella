import { useSettings, useUpdateSettings } from "@/hooks/use-settings";
import { X, Type, ALargeSmall, Space } from "lucide-react";
import { useTheme } from "@/lib/theme-provider";

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

const FONTS = [
  { value: "sans", label: "System Sans-serif", family: "sans-serif" },
  { value: "inter", label: "Inter", family: "'Inter', sans-serif" },
  { value: "georgia", label: "Georgia", family: "Georgia, serif" },
  { value: "merriweather", label: "Merriweather", family: "'Merriweather', serif" },
  { value: "crimson", label: "Crimson Text", family: "'Crimson Text', serif" },
  { value: "literata", label: "Literata", family: "'Literata', serif" },
  { value: "source-code", label: "Source Code Pro", family: "'Source Code Pro', monospace" },
  { value: "jetbrains", label: "JetBrains Mono", family: "'JetBrains Mono', monospace" },
];

const FONT_SIZES = ["13", "14", "15", "16", "17", "18", "20", "22", "24"];
const LINE_HEIGHTS = ["1.3", "1.5", "1.6", "1.8", "2.0", "2.2"];

export function SettingsSheet({ open, onClose }: SettingsSheetProps) {
  const { data: settings } = useSettings();
  const update = useUpdateSettings();
  const { themeId, setTheme, themes } = useTheme();

  if (!open) return null;

  const fontFamily = settings?.font_family || "sans";
  const fontSize = settings?.font_size || "16";
  const lineHeight = settings?.line_height || "1.8";

  function set(key: string, value: string) {
    update.mutate({ [key]: value });
  }

  const selectClass = "w-full mt-1 px-2 py-1.5 border border-border rounded bg-background text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-ring";

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div
        className="w-80 bg-background border-l border-border p-5 overflow-y-auto h-full shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-semibold">Settings</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded hover:bg-muted">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5">
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Theme</label>
            <select
              value={themeId}
              onChange={(e) => setTheme(e.target.value)}
              className={selectClass}
            >
              {themes.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          <hr className="border-border" />

          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Type size={13} className="text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Typography</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-sm text-muted-foreground">Font</label>
                <select
                  value={fontFamily}
                  onChange={(e) => set("font_family", e.target.value)}
                  className={selectClass}
                >
                  {FONTS.map((f) => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground flex items-center gap-1">
                    <ALargeSmall size={12} /> Size
                  </label>
                  <select
                    value={fontSize}
                    onChange={(e) => set("font_size", e.target.value)}
                    className={selectClass}
                  >
                    {FONT_SIZES.map((s) => (
                      <option key={s} value={s}>{s}px</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm text-muted-foreground flex items-center gap-1">
                    <Space size={12} /> Spacing
                  </label>
                  <select
                    value={lineHeight}
                    onChange={(e) => set("line_height", e.target.value)}
                    className={selectClass}
                  >
                    {LINE_HEIGHTS.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <hr className="border-border" />

          <div className="text-xs text-muted-foreground">
            <span className="font-medium">Preview:</span>
            <p
              className="mt-2 p-3 rounded border border-border"
              style={{
                fontFamily: FONTS.find((f) => f.value === fontFamily)?.family || "sans-serif",
                fontSize: `${fontSize}px`,
                lineHeight: lineHeight,
              }}
            >
              The quick brown fox jumps over the lazy dog. 1234567890.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
