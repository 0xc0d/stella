import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { themes, getTheme, type Theme } from "@/lib/themes";

export type ThemeMode = "light" | "dark" | "auto";

interface ThemeContextValue {
  themeId: string;
  mode: ThemeMode;
  resolvedMode: "light" | "dark";
  setTheme: (id: string) => void;
  setMode: (mode: ThemeMode) => void;
  themes: Theme[];
}

const ThemeContext = createContext<ThemeContextValue>({
  themeId: "default",
  mode: "auto",
  resolvedMode: "light",
  setTheme: () => {},
  setMode: () => {},
  themes,
});

export function useTheme() {
  return useContext(ThemeContext);
}

function getSystemDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyColors(themeId: string, dark: boolean) {
  const theme = getTheme(themeId);
  const colors = dark ? theme.dark : theme.light;
  const root = document.documentElement;

  // Apply CSS custom properties
  root.style.setProperty("--color-background", colors.background);
  root.style.setProperty("--color-foreground", colors.foreground);
  root.style.setProperty("--color-muted", colors.muted);
  root.style.setProperty("--color-muted-foreground", colors["muted-foreground"]);
  root.style.setProperty("--color-border", colors.border);
  root.style.setProperty("--color-primary", colors.primary);
  root.style.setProperty("--color-primary-foreground", colors["primary-foreground"]);
  root.style.setProperty("--color-accent", colors.accent);
  root.style.setProperty("--color-accent-foreground", colors["accent-foreground"]);
  root.style.setProperty("--color-destructive", colors.destructive);
  root.style.setProperty("--color-ring", colors.ring);

  // Apply style tokens
  root.style.setProperty("--radius", theme.style.borderRadius);

  // Toggle .dark class for tailwind dark: variants
  if (dark) {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      try {
        return await api.getSettings();
      } catch {
        return {};
      }
    },
    retry: false,
  });

  const themeId = settings?.theme_id ?? "default";
  const mode = (settings?.theme_mode ?? "auto") as ThemeMode;

  const [systemDark, setSystemDark] = useState(getSystemDark);

  // Watch system preference
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const resolvedMode: "light" | "dark" =
    mode === "auto" ? (systemDark ? "dark" : "light") : mode;

  // Apply colors whenever themeId, resolvedMode changes
  useEffect(() => {
    applyColors(themeId, resolvedMode === "dark");
  }, [themeId, resolvedMode]);

  const setTheme = useCallback(
    (id: string) => {
      api.updateSettings({ theme_id: id }).then(() => {
        qc.invalidateQueries({ queryKey: ["settings"] });
      });
    },
    [qc]
  );

  const setMode = useCallback(
    (m: ThemeMode) => {
      api.updateSettings({ theme_mode: m }).then(() => {
        qc.invalidateQueries({ queryKey: ["settings"] });
      });
    },
    [qc]
  );

  return (
    <ThemeContext.Provider
      value={{ themeId, mode, resolvedMode, setTheme, setMode, themes }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
