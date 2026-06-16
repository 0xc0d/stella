import { Moon, Sun, Monitor } from "lucide-react";
import { useTheme, type ThemeMode } from "@/lib/theme-provider";

const options: ThemeMode[] = ["light", "dark", "auto"];

export function ThemeToggle() {
  const { mode, setMode } = useTheme();

  function cycle() {
    const idx = options.indexOf(mode);
    const next = options[(idx + 1) % options.length];
    setMode(next);
  }

  const icon =
    mode === "dark" ? (
      <Moon size={14} />
    ) : mode === "light" ? (
      <Sun size={14} />
    ) : (
      <Monitor size={14} />
    );

  return (
    <button
      onClick={cycle}
      className="text-sm px-2 py-1 rounded hover:bg-accent flex items-center gap-1"
      title={`Mode: ${mode}`}
    >
      {icon} {mode}
    </button>
  );
}
