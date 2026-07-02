import { useEffect, useState } from "react";

const KEY = "staffMode";
export type StaffRole = "boss" | "staff" | null;
type Listener = (role: StaffRole) => void;
const listeners = new Set<Listener>();
let currentRole: StaffRole = null;

function readInitial(): StaffRole {
  if (typeof window === "undefined") return null;
  try {
    const v = window.sessionStorage.getItem(KEY);
    if (v === "boss" || v === "staff") return v;
    // Legacy compatibility: old key `isStaffMode` = "1"
    if (window.sessionStorage.getItem("isStaffMode") === "1") return "staff";
  } catch {
    /* ignore */
  }
  return null;
}

currentRole = readInitial();

export function setStaffMode(value: boolean | StaffRole) {
  let role: StaffRole;
  if (value === true) role = "staff";
  else if (value === false || value === null) role = null;
  else role = value;
  currentRole = role;
  try {
    if (role) {
      window.sessionStorage.setItem(KEY, role);
      // Keep legacy flag in sync so old checks still work
      window.sessionStorage.setItem("isStaffMode", "1");
    } else {
      window.sessionStorage.removeItem(KEY);
      window.sessionStorage.removeItem("isStaffMode");
    }
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn(role));
}

export function getStaffMode(): boolean {
  return currentRole !== null;
}

export function getStaffRole(): StaffRole {
  return currentRole;
}

export function isBossMode(): boolean {
  return currentRole === "boss";
}

export function useStaffMode(): boolean {
  const [on, setOn] = useState(currentRole !== null);
  useEffect(() => {
    const l: Listener = (r) => setOn(r !== null);
    listeners.add(l);
    setOn(currentRole !== null);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return on;
}

export function useStaffRole(): StaffRole {
  const [role, setRole] = useState<StaffRole>(currentRole);
  useEffect(() => {
    const l: Listener = (r) => setRole(r);
    listeners.add(l);
    setRole(currentRole);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return role;
}
