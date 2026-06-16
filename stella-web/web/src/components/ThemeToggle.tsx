import { useSettings, useUpdateSettings } from "@/hooks/use-settings";

export function ThemeToggle() {
  const { data: settings } = useSettings();
  const update = useUpdateSettings();

  const current = settings?.theme || "auto";
  const options = ["light", "dark", "auto"] as const;

  function cycle() {
    const idx = options.indexOf(current as any);
    const next = options[(idx + 1) % options.length];
    update.mutate({ theme: next });
  }

  const icon = current === "dark" ? "\u{1F319}" : current === "light" ? "\u{2600}\u{FE0F}" : "\u{1F317}";

  return (
    <button
      onClick={cycle}
      className="text-sm px-2 py-1 rounded hover:bg-accent"
      title={`Theme: ${current}`}
    >
      {icon} {current}
    </button>
  );
}
