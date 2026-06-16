import { useEffect } from "react";

interface KeyMap {
  [key: string]: () => void;
}

export function useKeyboard(keyMap: KeyMap) {
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const key = e.ctrlKey || e.metaKey ? `ctrl+${e.key}` : e.key;
      const action = keyMap[key];
      if (action) {
        e.preventDefault();
        action();
      }
    }

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [keyMap]);
}
