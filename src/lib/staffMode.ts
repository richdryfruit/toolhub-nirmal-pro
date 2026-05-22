import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Listener = (on: boolean) => void;
const listeners = new Set<Listener>();
let current = false;

// Synchronous best-effort read from Supabase's localStorage token so that
// route `beforeLoad` guards work on first paint after a reload. The async
// onAuthStateChange below is the source of truth and will correct any drift.
function readInitialFromStorage(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
    if (!projectId) return false;
    const raw = window.localStorage.getItem(`sb-${projectId}-auth-token`);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    const expiresAt: number | undefined = parsed?.expires_at;
    if (!parsed?.access_token) return false;
    if (expiresAt && expiresAt * 1000 < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

current = readInitialFromStorage();

function emit(on: boolean) {
  if (on === current) return;
  current = on;
  listeners.forEach((fn) => fn(on));
}

if (typeof window !== "undefined") {
  // Hydrate from the real session and subscribe to future auth changes.
  void supabase.auth.getSession().then(({ data }) => {
    emit(!!data.session);
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    emit(!!session);
  });
}

/** Sign the staff user out. `true` is a no-op — sign-in happens via OTP. */
export function setStaffMode(on: boolean) {
  if (!on) {
    void supabase.auth.signOut();
    emit(false);
  }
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
