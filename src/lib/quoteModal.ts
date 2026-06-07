import { useEffect, useState } from "react";

export interface QuotePrefill {
  firm?: "nirmal" | "techno";
  smartPasteText?: string;
  autoParse?: boolean;
}

type Listener = (open: boolean, prefill: QuotePrefill | null) => void;
let _open = false;
let _prefill: QuotePrefill | null = null;
const listeners = new Set<Listener>();

export function openQuoteModal(prefill?: QuotePrefill) {
  _open = true;
  _prefill = prefill ?? null;
  listeners.forEach((l) => l(_open, _prefill));
}
export function closeQuoteModal() {
  _open = false;
  _prefill = null;
  listeners.forEach((l) => l(_open, _prefill));
}

export function useQuoteModal() {
  const [open, setOpen] = useState(_open);
  const [prefill, setPrefill] = useState<QuotePrefill | null>(_prefill);
  useEffect(() => {
    const l: Listener = (v, p) => {
      setOpen(v);
      setPrefill(p);
    };
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return { open, prefill, openQuoteModal, closeQuoteModal };
}
