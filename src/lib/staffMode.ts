import { useEffect, useState } from "react";

const KEY = "ne-staff-mode";
type Listener = (on: boolean) => void;
const listeners = new Set<Listener>();
let current = false;

if (typeof window !== "undefined") {
  try {
    current = window.sessionStorage.getItem(KEY) === "1";
  } catch {
    /* ignore */
  }
}

export function setStaffMode(on: boolean) {
  current = on;
  try {
    if (on) window.sessionStorage.setItem(KEY, "1");
    else window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn(on));
}

export function getStaffMode() {
  return current;
}

export function useStaffMode(): boolean {
  const [on, setOn] = useState(current);
  useEffect(() => {
    const l: Listener = (v) => setOn(v);
    listeners.add(l);
    setOn(current);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return on;
}
