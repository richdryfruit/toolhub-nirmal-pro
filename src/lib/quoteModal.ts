import { useEffect, useState } from "react";

type Listener = (open: boolean) => void;
let _open = false;
const listeners = new Set<Listener>();

export function openQuoteModal() {
  _open = true;
  listeners.forEach((l) => l(_open));
}
export function closeQuoteModal() {
  _open = false;
  listeners.forEach((l) => l(_open));
}

export function useQuoteModal() {
  const [open, setOpen] = useState(_open);
  useEffect(() => {
    const l: Listener = (v) => setOpen(v);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return { open, openQuoteModal, closeQuoteModal };
}
