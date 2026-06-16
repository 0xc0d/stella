import { useState } from "react";
import { Check, Sun, Moon } from "lucide-react";
import { useTheme } from "@/lib/theme-provider";
import { themes, type Theme, type ThemeColors } from "@/lib/themes";

function ColorSwatch({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className="w-8 h-8 rounded border border-black/10"
        style={{ background: color }}
        title={label}
      />
      <span className="text-[10px] text-center leading-tight" style={{ color: "inherit", opacity: 0.6 }}>
        {label}
      </span>
    </div>
  );
}

function ThemeCard({ theme }: { theme: Theme }) {
  const { themeId, setTheme } = useTheme();
  const [previewDark, setPreviewDark] = useState(false);
  const isActive = themeId === theme.id;
  const colors: ThemeColors = previewDark ? theme.dark : theme.light;

  return (
    <div
      className="border overflow-hidden transition-all"
      style={{
        borderRadius: theme.style.borderRadius,
        borderColor: isActive ? colors.primary : colors.border,
        boxShadow: isActive
          ? `0 0 0 2px ${colors.primary}`
          : theme.style.cardShadow !== "none"
          ? theme.style.cardShadow
          : undefined,
      }}
    >
      {/* Card header */}
      <div
        className="px-4 py-3 flex items-center justify-between"
        style={{ background: colors.background, color: colors.foreground }}
      >
        <div>
          <div className="font-semibold text-sm" style={{ color: colors.foreground }}>
            {theme.name}
          </div>
          <div className="text-xs mt-0.5" style={{ color: colors["muted-foreground"] }}>
            {theme.description}
          </div>
        </div>
        <button
          onClick={() => setPreviewDark((v) => !v)}
          className="rounded-full p-1.5 transition-colors"
          style={{
            background: colors.muted,
            color: colors["muted-foreground"],
          }}
          title={previewDark ? "Show light" : "Show dark"}
        >
          {previewDark ? <Sun size={14} /> : <Moon size={14} />}
        </button>
      </div>

      {/* Color swatches */}
      <div
        className="px-4 py-3 flex flex-wrap gap-3"
        style={{ background: colors.muted }}
      >
        <ColorSwatch color={colors.background} label="bg" />
        <ColorSwatch color={colors.foreground} label="fg" />
        <ColorSwatch color={colors.primary} label="primary" />
        <ColorSwatch color={colors.accent} label="accent" />
        <ColorSwatch color={colors["muted-foreground"]} label="muted" />
        <ColorSwatch color={colors.border} label="border" />
        <ColorSwatch color={colors.destructive} label="error" />
      </div>

      {/* Style tokens preview */}
      <div
        className="px-4 py-2 flex items-center gap-3 text-[10px]"
        style={{ background: colors.muted, color: colors["muted-foreground"] }}
      >
        <span>r={theme.style.borderRadius}</span>
        <span>w={theme.style.fontWeight}</span>
        <span className="ml-auto" style={{
          padding: "2px 6px",
          borderRadius: theme.style.borderRadius,
          background: colors.background,
          boxShadow: theme.style.cardShadow === "none" ? "none" : theme.style.cardShadow,
          border: `1px solid ${colors.border}`,
        }}>
          sample card
        </span>
      </div>

      {/* Preview sample */}
      <div
        className="px-4 py-3 space-y-2"
        style={{ background: colors.background, color: colors.foreground }}
      >
        <p className="text-sm" style={{ color: colors.foreground }}>
          The quick brown fox jumps over the lazy dog.
        </p>
        <p className="text-xs" style={{ color: colors["muted-foreground"] }}>
          Secondary text and metadata appear here.
        </p>
        <div className="flex gap-2 pt-1">
          <span
            className="text-xs px-2 py-0.5 rounded-full"
            style={{ background: colors.primary, color: colors["primary-foreground"] }}
          >
            Tag
          </span>
          <span
            className="text-xs px-2 py-0.5 rounded-full"
            style={{ background: colors.accent, color: colors["accent-foreground"] }}
          >
            Accent
          </span>
          <span
            className="text-xs px-2 py-0.5 rounded-full"
            style={{
              background: "transparent",
              color: colors.destructive,
              border: `1px solid ${colors.destructive}`,
            }}
          >
            Error
          </span>
        </div>
      </div>

      {/* Apply button */}
      <div
        className="px-4 py-3 border-t flex items-center justify-between"
        style={{ borderColor: colors.border, background: colors.background }}
      >
        <span className="text-xs" style={{ color: colors["muted-foreground"] }}>
          {previewDark ? "Dark variant" : "Light variant"}
        </span>
        <button
          onClick={() => setTheme(theme.id)}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-medium transition-opacity"
          style={{
            background: isActive ? colors.primary : colors.accent,
            color: isActive ? colors["primary-foreground"] : colors["accent-foreground"],
            opacity: isActive ? 0.85 : 1,
          }}
        >
          {isActive && <Check size={12} />}
          {isActive ? "Active" : "Apply"}
        </button>
      </div>
    </div>
  );
}

export function ThemePreview() {
  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold">Themes</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Choose a color theme. Toggle the moon/sun icon on each card to preview light and dark variants.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {themes.map((theme) => (
            <ThemeCard key={theme.id} theme={theme} />
          ))}
        </div>
      </div>
    </div>
  );
}
