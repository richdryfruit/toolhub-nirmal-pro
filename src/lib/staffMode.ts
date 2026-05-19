import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Staff mode is now purely a reflection of whether a Supabase Auth session exists.
// Anyone with a valid session is considered staff.

type Listener = (on: boolean) => void;
const listeners = new Set<Listener>();
let current = false;
let hydrated = false;
const hydratedListeners = new Set<(h: boolean) => void>();

function setCurrent(on: boolean) {
  if (current !== on) {
    current = on;
    listeners.forEach((fn) => fn(on));
  }
}

function setHydrated(h: boolean) {
  if (hydrated !== h) {
    hydrated = h;
    hydratedListeners.forEach((fn) => fn(h));
  }
}

if (typeof window !== "undefined") {
  // Initial silent session check
  supabase.auth
    .getSession()
    .then(({ data }) => {
      setCurrent(!!data.session);
    })
    .catch(() => {
      /* ignore */
    })
    .finally(() => setHydrated(true));

  // React to sign-in / sign-out / token refresh anywhere in the app
  supabase.auth.onAuthStateChange((_event, session) => {
    setCurrent(!!session);
    setHydrated(true);
  });
}

/**
 * Sign the staff user out. (We no longer have a way to set staff mode `true`
 * from outside — that happens automatically when an OTP verification succeeds.)
 */
export async function setStaffMode(on: boolean) {
  if (on) return; // no-op; use the OTP flow in <StaffToggle />
  try {
    await supabase.auth.signOut();
  } catch {
    /* ignore */
  }
  setCurrent(false);
}

export function getStaffMode() {
  return current;
}

export function getStaffHydrated() {
  return hydrated;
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

export function useStaffHydrated(): boolean {
  const [h, setH] = useState(hydrated);
  useEffect(() => {
    const l = (v: boolean) => setH(v);
    hydratedListeners.add(l);
    setH(hydrated);
    return () => {
      hydratedListeners.delete(l);
    };
  }, []);
  return h;
}
