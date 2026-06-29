import { useEffect, useState } from "react";

export interface ParsedRfqItem {
  brand: string | null;
  model_or_desc: string;
  qty: number;
}

/** New richer extraction shape used by the inbound-email AI agent. */
export interface ExtractedRfqItem {
  brand: string | null;
  item_name: string;
  model_no: string | null;
  hsn_code: string | null;
  qty: number;
}

export interface QuotePrefill {
  firm?: "nirmal" | "techno";
  smartPasteText?: string;
  autoParse?: boolean;
  /** Pre-parsed items (legacy — currently unused by the inbound webhook). */
  parsedItems?: ParsedRfqItem[];
  /** Structured AI extraction from the inbound webhook. Bypasses Smart Paste. */
  extractedItems?: ExtractedRfqItem[];
  /** Client / company name to inject into the Customer field. */
  clientCompanyName?: string;
  /** RFQ inbox row id, marked processed after the modal finishes injecting. */
  rfqId?: string;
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
