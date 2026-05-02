import { useEffect, useState } from "react";

export type Theme = "dark" | "light";
const STORAGE_KEY = "ne-theme";

function getInitial(): Theme {
  if (typeof window === "undefined") return "dark";
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === "light" ? "light" : "dark";
}

function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(theme);
}

type Listener = (t: Theme) => void;
const listeners = new Set<Listener>();
let current: Theme = "dark";

if (typeof window !== "undefined") {
  current = getInitial();
  applyTheme(current);
}

export function setTheme(theme: Theme) {
  current = theme;
  applyTheme(theme);
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore (private mode)
  }
  listeners.forEach((l) => l(theme));
}

export function toggleTheme() {
  setTheme(current === "dark" ? "light" : "dark");
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setLocal] = useState<Theme>(current);
  useEffect(() => {
    const l: Listener = (t) => setLocal(t);
    listeners.add(l);
    // sync in case SSR rendered with default
    setLocal(current);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return [theme, setTheme];
}
