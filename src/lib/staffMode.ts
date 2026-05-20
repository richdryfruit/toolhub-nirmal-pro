import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Staff mode is now backed entirely by Supabase Auth.
// A user is "staff" iff there is an active Supabase session.
// No sessionStorage / localStorage flags are used.

type Listener = (on: boolean) => void;
const listeners = new Set<Listener>();
let current = false;
let initialized = false;

function emit(on: boolean) {
  if (current === on) return;
  current = on;
  listeners.forEach((fn) => fn(on));
}

function init() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  // Subscribe first to catch any rehydration event.
  supabase.auth.onAuthStateChange((_event, session) => {
    emit(!!session);
  });
  supabase.auth.getSession().then(({ data }) => {
    emit(!!data.session);
  });
}

if (typeof window !== "undefined") {
  init();
}

export function getStaffMode() {
  return current;
}

export async function getStaffModeAsync(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  const on = !!data.session;
  emit(on);
  return on;
}

export async function setStaffMode(on: boolean) {
  if (!on) {
    await supabase.auth.signOut();
    emit(false);
  }
  // Turning ON is handled by the OTP flow in StaffToggle.
}

export function useStaffMode(): boolean {
  const [on, setOn] = useState(current);
  useEffect(() => {
    init();
    const l: Listener = (v) => setOn(v);
    listeners.add(l);
    setOn(current);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return on;
}
