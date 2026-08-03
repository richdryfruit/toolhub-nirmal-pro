import { useEffect, useMemo, useRef, useState } from "react";
import { X, Search, Trash2, Phone, MessageCircle, Mail, FileText, ArrowRight, Loader2, ShoppingCart, History, Sparkles, Upload, ChevronDown } from "lucide-react";
import { toast as sonnerToast } from "sonner";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { supabase } from "@/integrations/supabase/client";
import { useDebounced } from "@/hooks/useDebounced";
import { formatINR } from "@/lib/taparia";
import { searchAllProducts, type UnifiedProduct, type BrandName } from "@/lib/products";
import { ALL_BRANDS, brandBadgeClass } from "@/lib/brand";
import { useT } from "@/lib/i18n";
import { useStaffMode } from "@/lib/staffMode";

import type { QuotePrefill } from "@/lib/quoteModal";

interface Props {
  open: boolean;
  onClose: () => void;
  prefill?: QuotePrefill | null;
}


interface LineItem {
  id: string;
  /**
   * Brand name. For DB-sourced items this is one of BrandName. For custom
   * items it can be any user-typed string (already normalised to a canonical
   * BrandName when fuzzy-detected).
   */
  brand: string;
  model_no: string;
  description: string;
  hsn_code: string | null;
  price: number;
  qty: number;
  /** Marks manually-added (not-from-DB) items. Hidden in PDFs. */
  source?: "custom";
  /** Per-item override (used by custom items). When set, takes precedence over brand discount. */
  customDiscount?: number;
  /** Stanley-table flag — true when the SKU is marked phased-out in the catalog. */
  isPhasedOut?: boolean;
  /** Stanley-table sub-brand label (DeWalt, Black+Decker, etc.) when applicable. */
  subBrand?: string | null;
}

const KNOWN_BRANDS: BrandName[] = ALL_BRANDS;

export type Discounts = Record<BrandName, number>;

export const ZERO_DISCOUNTS: Discounts = {
  Taparia: 0,
  Stanley: 0,
  Bosch: 0,
  Kristeel: 0,
  Multitec: 0,
  "De Neers": 0,
  Jhalani: 0,
  Meco: 0,
  KPT: 0,
};

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function sanitizeDiscounts(d: Partial<Discounts> | undefined | null): Discounts {
  const out: Discounts = { ...ZERO_DISCOUNTS };
  if (!d) return out;
  for (const b of KNOWN_BRANDS) {
    const v = (d as Record<string, number | undefined>)[b];
    if (typeof v === "number") out[b] = clampPct(v);
  }
  return out;
}

/** Case-insensitive fuzzy substring match. Returns canonical brand or null. */
function canonicalBrand(input: string): BrandName | null {
  const s = (input || "").toLowerCase().replace(/\s+/g, "");
  if (!s) return null;
  const checks: Array<{ key: string; brand: BrandName }> = [
    { key: "tapar", brand: "Taparia" },
    { key: "tapr", brand: "Taparia" },
    { key: "stanl", brand: "Stanley" },
    { key: "stanly", brand: "Stanley" },
    { key: "bosch", brand: "Bosch" },
    { key: "bosc", brand: "Bosch" },
    { key: "kriste", brand: "Kristeel" },
    { key: "krist", brand: "Kristeel" },
    { key: "krisst", brand: "Kristeel" },
    { key: "multitec", brand: "Multitec" },
    { key: "multitech", brand: "Multitec" },
    { key: "multec", brand: "Multitec" },
    { key: "deneer", brand: "De Neers" },
    { key: "dener", brand: "De Neers" },
    { key: "jhalani", brand: "Jhalani" },
    { key: "jalani", brand: "Jhalani" },
    { key: "jhlani", brand: "Jhalani" },
    { key: "meco", brand: "Meco" },
    { key: "kpt", brand: "KPT" },
    { key: "ketsy", brand: "KPT" },
    { key: "kpts", brand: "KPT" },
    { key: "ketsi", brand: "KPT" },
  ];
  for (const c of checks) if (s.includes(c.key)) return c.brand;
  return null;
}

interface Customer {
  company: string;
}

type FirmId = "nirmal" | "techno";

const LS_KEY = "nirmal_last_quote";

const FIRMS: Record<FirmId, { name: string; addressLines: string[]; phone: string; email: string }> = {
  nirmal: {
    name: "Nirmal Enterprises",
    addressLines: [
      "30, Kalyan Chambers, Satranjiwala Chowk",
      "811/2, Kapad Ganj, Raviwar Peth",
      "Pune, Maharashtra – 411002",
    ],
    phone: "+91 93733 33331",
    email: "nirmal.ent@gmail.com",
  },
  techno: {
    name: "Techno Electrical Trading Engineers",
    addressLines: [
      "Plot No. 133, Shivraj Industrial Premises",
      "F-11, Sector 7 Rd, PCNTDA, MIDC",
      "Bhosari, Pune, Maharashtra – 411026",
    ],
    phone: "+91 9834775529",
    email: "tete.pimpri@gmail.com",
  },
};

const COMPANY_PHONE = "+91 93733 33331";
const COMPANY_PHONE_TEL = "+919373333331";
const COMPANY_PHONE_2 = "+91 9834775529";
const COMPANY_EMAIL_INTERNAL = "nirmal.ent@gmail.com";
const COMPANY_WA = "919373333331";

function brandPct(brand: string, discounts: Discounts): number {
  const c = KNOWN_BRANDS.includes(brand as BrandName) ? (brand as BrandName) : canonicalBrand(brand);
  if (!c) return 0;
  return discounts[c] ?? 0;
}

function effectiveDiscountPct(l: LineItem, discounts: Discounts): number {
  if (l.source === "custom" && typeof l.customDiscount === "number") {
    return clampPct(l.customDiscount);
  }
  return brandPct(l.brand, discounts);
}

function lineDiscountedTotal(l: LineItem, discounts: Discounts): number {
  const pct = effectiveDiscountPct(l, discounts);
  return l.price * l.qty * (1 - pct / 100);
}

/** GST rate (% total) for a given line. Taparia OC/BGP/BGPT = 5%, otherwise 18%. */
function gstRateFor(brand: string, model_no: string): number {
  const c = KNOWN_BRANDS.includes(brand as BrandName) ? (brand as BrandName) : canonicalBrand(brand);
  const m = (model_no || "").trim().toUpperCase();
  if (c === "Taparia") {
    if (m.startsWith("OC")) return 5;
    if (m.startsWith("BGPT") || m.startsWith("BGP")) return 5;
    return 18;
  }
  return 18;
}

function brandSubtotal(items: LineItem[], brand: BrandName): number {
  return items.filter((l) => l.brand === brand).reduce((s, l) => s + l.price * l.qty, 0);
}


function newId() {
  return Math.random().toString(36).slice(2);
}

function todayStr() {
  return new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function quoteNo() {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
  return `NE-Q-${stamp}`;
}

interface SavedQuote {
  firm: FirmId;
  customer: Customer;
  items: LineItem[];
  // legacy fields (back-compat with older localStorage payloads)
  tapariaDiscount?: number;
  stanleyDiscount?: number;
  boschDiscount?: number;
  kristeelDiscount?: number;
  // current
  discounts?: Partial<Discounts>;
}

function loadSavedQuote(): SavedQuote | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedQuote;
    if (!parsed || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function hasSavedQuote(): boolean {
  return loadSavedQuote() !== null;
}

// Module-level signal to request restore on next mount/open
let _restoreRequested = false;
export function requestRestoreLastQuote() {
  _restoreRequested = true;
}

interface QuoteHistoryRow {
  id: string;
  company_name: string;
  firm: string;
  mode: string;
  created_at: string;
}

interface SnapshotItem {
  brand: string;
  model_no: string;
  description: string;
  hsn_code: string | null;
  qty: number;
  unit_price: number;
  discount_pct: number;
  gst_rate: number;
  line_total: number;
  line_total_incl_gst: number;
  source?: "custom";
}
interface QuotationSnapshot {
  firm: string;
  firm_id: FirmId;
  company_name: string;
  created_at: string;
  items: SnapshotItem[];
  taparia_discount: number;
  stanley_discount: number;
  bosch_discount: number;
  kristeel_discount: number;
  multitec_discount: number;
  de_neers_discount: number;
  jhalani_discount: number;
  meco_discount: number;
  kpt_discount: number;
  subtotal_before_discount: number;
  subtotal_after_discount: number;
  total_gst: number;
  grand_total_incl_gst: number;
  savings: number;
}

function buildSnapshot(args: {
  customer: Customer;
  items: LineItem[];
  discounts: Discounts;
  firmId: FirmId;
}): QuotationSnapshot {
  const { customer, items, discounts, firmId } = args;
  let subBefore = 0;
  let subAfter = 0;
  let totalGst = 0;
  const snapItems: SnapshotItem[] = items.map((l) => {
    const gross = l.price * l.qty;
    const pct = effectiveDiscountPct(l, discounts);
    const lineTotal = gross * (1 - pct / 100);
    const gstRate = gstRateFor(l.brand, l.model_no);
    const gstAmt = lineTotal * (gstRate / 100);
    subBefore += gross;
    subAfter += lineTotal;
    totalGst += gstAmt;
    return {
      brand: l.brand,
      model_no: l.model_no,
      description: l.description,
      hsn_code: l.hsn_code ?? null,
      qty: l.qty,
      unit_price: l.price,
      discount_pct: pct,
      gst_rate: gstRate,
      line_total: lineTotal,
      line_total_incl_gst: lineTotal + gstAmt,
      source: l.source,
    };
  });
  return {
    firm: firmId === "techno" ? "Techno" : "Nirmal",
    firm_id: firmId,
    company_name: customer.company.trim(),
    created_at: new Date().toISOString(),
    items: snapItems,
    taparia_discount: discounts.Taparia,
    stanley_discount: discounts.Stanley,
    bosch_discount: discounts.Bosch,
    kristeel_discount: discounts.Kristeel,
    multitec_discount: discounts.Multitec,
    de_neers_discount: discounts["De Neers"],
    jhalani_discount: discounts.Jhalani,
    meco_discount: discounts.Meco,
    kpt_discount: discounts.KPT,
    subtotal_before_discount: subBefore,
    subtotal_after_discount: subAfter,
    total_gst: totalGst,
    grand_total_incl_gst: subAfter + totalGst,
    savings: subBefore - subAfter,
  };
}


async function logQuoteHistory(
  companyName: string,
  firmId: FirmId,
  staff: boolean,
  snapshot?: QuotationSnapshot,
) {
  const name = companyName.trim();
  if (!name) return;
  try {
    await supabase.from("quote_history").insert({
      company_name: name,
      firm: firmId === "techno" ? "Techno" : "Nirmal",
      mode: staff ? "staff" : "client",
      quotation_snapshot: (snapshot ?? null) as never,
      grand_total: snapshot?.grand_total_incl_gst ?? null,
    });
  } catch (e) {
    console.error("logQuoteHistory failed", e);
  }
}

export default function QuotationModal({ open, onClose, prefill }: Props) {
  const t = useT();
  const staff = useStaffMode();
  const [step, setStep] = useState<1 | 2>(1);
  const [customer, setCustomer] = useState<Customer>({ company: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [items, setItems] = useState<LineItem[]>([]);
  const [discounts, setDiscounts] = useState<Discounts>({ ...ZERO_DISCOUNTS });
  const setBrandDiscount = (b: BrandName, v: number) =>
    setDiscounts((d) => ({ ...d, [b]: clampPct(v) }));
  const [firm, setFirm] = useState<FirmId>("nirmal");

  const [query, setQuery] = useState("");
  const debounced = useDebounced(query, 400);
  const [results, setResults] = useState<UnifiedProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const hydrated = useRef(false);

  // Custom-product form state
  const [customOpen, setCustomOpen] = useState(false);
  const [customForm, setCustomForm] = useState({ brand: "", model_no: "", description: "", hsn_code: "", price: "", discount: "0" });
  const [customError, setCustomError] = useState<string | null>(null);

  // Quote History dropdown
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRows, setHistoryRows] = useState<QuoteHistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Smart Paste (AI) state
  const [smartOpen, setSmartOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteImageDataUrl, setPasteImageDataUrl] = useState<string | null>(null);
  const [pasteImageName, setPasteImageName] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [unmatched, setUnmatched] = useState<Array<{ requested: string; qty: number; brand: string | null }>>([]);
  const [ambiguous, setAmbiguous] = useState<Array<{ id: string; requested: string; qty: number; brand: string | null; matches: UnifiedProduct[] }>>([]);
  const [parseProgress, setParseProgress] = useState(0);
  const [parseProcessed, setParseProcessed] = useState(0);
  const [parseTotal, setParseTotal] = useState(0);
  const [parsePhase, setParsePhase] = useState<"idle" | "ai" | "matching" | "done">("idle");
  const [unmatchedPage, setUnmatchedPage] = useState(0);
  const [ambiguousPage, setAmbiguousPage] = useState(0);
  const parseCancelRef = useRef<{ cancelled: boolean }>({ cancelled: false });
  const PAGE_SIZE = 20;





  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const { data } = await supabase
        .from("quote_history")
        .select("id, company_name, firm, mode, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      const seen = new Set<string>();
      const unique: QuoteHistoryRow[] = [];
      for (const r of (data || []) as QuoteHistoryRow[]) {
        const key = r.company_name.trim().toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(r);
        if (unique.length >= 50) break;
      }
      setHistoryRows(unique);
    } catch (e) {
      console.error(e);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Restore on open if requested
  useEffect(() => {
    if (!open) return;
    if (_restoreRequested) {
      _restoreRequested = false;
      const saved = loadSavedQuote();
      if (saved) {
        setFirm(saved.firm ?? "nirmal");
        setCustomer(saved.customer ?? { company: "" });
        setItems(saved.items ?? []);
        // Prefer the new `discounts` record; fall back to legacy per-brand fields.
        const merged = sanitizeDiscounts({
          Taparia: saved.discounts?.Taparia ?? saved.tapariaDiscount,
          Stanley: saved.discounts?.Stanley ?? saved.stanleyDiscount,
          Bosch: saved.discounts?.Bosch ?? saved.boschDiscount,
          Kristeel: saved.discounts?.Kristeel ?? saved.kristeelDiscount,
          Multitec: saved.discounts?.Multitec,
          "De Neers": saved.discounts?.["De Neers"],
          Jhalani: saved.discounts?.Jhalani,
          Meco: saved.discounts?.Meco,
          KPT: saved.discounts?.KPT,
        });
        setDiscounts(merged);
        setStep(saved.items && saved.items.length > 0 ? 2 : 1);
      }
    }
    hydrated.current = true;
  }, [open]);

  useEffect(() => {
    if (!open) {
      setStep(1);
      setQuery("");
      setResults([]);
      setErrors({});
      setToast(null);
      hydrated.current = false;
    }
  }, [open]);

  // Persist on changes
  useEffect(() => {
    if (!open || !hydrated.current) return;
    try {
      const payload: SavedQuote = { firm, customer, items, discounts };
      window.localStorage.setItem(LS_KEY, JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  }, [open, firm, customer, items, discounts]);

  useEffect(() => {
    let cancelled = false;
    const q = debounced.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    searchAllProducts(q, 20).then((res) => {
      if (cancelled) return;
      setResults(res);
      setSearching(false);
    });
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const summary = useMemo(() => {
    // Per-brand subtotals + discounts for every known brand actually present.
    const perBrand = KNOWN_BRANDS.map((b) => {
      const sub = brandSubtotal(items, b);
      const pct = discounts[b] ?? 0;
      return { brand: b, sub, pct, disc: sub * (pct / 100) };
    }).filter((r) => r.sub > 0);

    const grandTotal = items.reduce((s, l) => s + lineDiscountedTotal(l, discounts), 0);

    // GST aggregation
    let sub5 = 0, gst5 = 0, sub18 = 0, gst18 = 0;
    for (const l of items) {
      const lineTotal = lineDiscountedTotal(l, discounts);
      const rate = gstRateFor(l.brand, l.model_no);
      const gstAmt = lineTotal * (rate / 100);
      if (rate === 5) { sub5 += lineTotal; gst5 += gstAmt; }
      else { sub18 += lineTotal; gst18 += gstAmt; }
    }
    const totalGst = gst5 + gst18;
    const grandTotalIncl = grandTotal + totalGst;
    const mixed = sub5 > 0 && sub18 > 0;
    return { perBrand, grandTotal, sub5, gst5, sub18, gst18, totalGst, grandTotalIncl, mixed };
  }, [items, discounts]);


  if (!open) return null;

  const validateStep1 = () => {
    const e: Record<string, string> = {};
    if (!customer.company.trim()) e.company = t("quote_required");
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const addItem = (p: UnifiedProduct) => {
    if (p.price == null) return;
    const key = `${p.brand}::${p.model_no}`;
    setItems((prev) => {
      const found = prev.find((x) => `${x.brand}::${x.model_no}` === key);
      if (found) {
        return prev.map((x) =>
          `${x.brand}::${x.model_no}` === key ? { ...x, qty: x.qty + 1 } : x,
        );
      }
      return [
        ...prev,
        {
          id: newId(),
          brand: p.brand,
          model_no: p.model_no,
          description: p.description,
          hsn_code: p.hsn_code ?? null,
          price: Number(p.price),
          qty: 1,
          isPhasedOut: p.is_phased_out === true,
          subBrand: p.sub_brand ?? null,
        },
      ];
    });
    setQuery("");
    setResults([]);
  };

  const updateQty = (id: string, qty: number) => {
    setItems((prev) =>
      prev.map((x) => (x.id === id ? { ...x, qty: Math.max(1, Math.floor(qty || 1)) } : x)),
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
  };

  /** Add a DB product with a specific qty (merges with existing line). */
  const addItemWithQty = (
    p: UnifiedProduct,
    qty: number,
    overrides?: { hsn_code?: string | null },
  ) => {
    if (p.price == null) return;
    const safeQty = Math.max(1, Math.floor(qty || 1));
    const key = `${p.brand}::${p.model_no}`;
    const overrideHsn = overrides?.hsn_code?.trim() || null;
    setItems((prev) => {
      const found = prev.find((x) => `${x.brand}::${x.model_no}` === key);
      if (found) {
        return prev.map((x) =>
          `${x.brand}::${x.model_no}` === key
            ? {
                ...x,
                qty: x.qty + safeQty,
                // Fill HSN from extraction only when DB row was missing it.
                hsn_code: x.hsn_code ?? overrideHsn,
              }
            : x,
        );
      }
      return [
        ...prev,
        {
          id: newId(),
          brand: p.brand,
          model_no: p.model_no,
          description: p.description,
          hsn_code: (p.hsn_code ?? null) || overrideHsn,
          price: Number(p.price),
          qty: safeQty,
          isPhasedOut: p.is_phased_out === true,
          subBrand: p.sub_brand ?? null,
        },
      ];
    });
  };

  const onPasteImageFile = async (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      sonnerToast.error("Please drop an image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPasteImageDataUrl(typeof reader.result === "string" ? reader.result : null);
      setPasteImageName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const CHUNK_SIZE = 50;
  const BATCH_TIMEOUT_MS = 65_000;

  const resetSmartParseState = () => {
    parseCancelRef.current.cancelled = true;
    setUnmatched([]);
    setAmbiguous([]);
    setParseProgress(0);
    setParseProcessed(0);
    setParseTotal(0);
    setParsePhase("idle");
    setUnmatchedPage(0);
    setAmbiguousPage(0);
  };

  // Clear all transient smart-paste memory when modal closes
  useEffect(() => {
    if (!open) {
      resetSmartParseState();
      setPasteText("");
      setPasteImageDataUrl(null);
      setPasteImageName(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Handle prefill from notification bell / external callers
  const prefillAppliedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!open || !prefill) return;
    const key = JSON.stringify(prefill);
    if (prefillAppliedRef.current === key) return;
    prefillAppliedRef.current = key;
    if (prefill.firm) setFirm(prefill.firm);
    if (prefill.clientCompanyName) {
      setCustomer({ company: prefill.clientCompanyName });
    }

    if (prefill.extractedItems && prefill.extractedItems.length > 0) {
      // Structured AI extraction — skip Smart Paste UI, match directly against DB.
      void runStructuredMatch(prefill.extractedItems);
    } else if (prefill.smartPasteText) {
      // Raw text handoff — inject into Smart Paste textarea but do NOT auto-parse.
      setSmartOpen(true);
      setPasteText(prefill.smartPasteText);
    }
    if (!open) prefillAppliedRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, prefill]);

  /**
   * Structured matcher used by the inbound-email AI handoff. Each input item has
   * brand / item_name / model_no / hsn_code / qty. We try model_no first, then
   * fall back to item_name. HSN from the email overrides DB null.
   */
  const runStructuredMatch = async (
    parsed: Array<{
      brand: string | null;
      item_name: string;
      model_no: string | null;
      hsn_code: string | null;
      qty: number;
    }>,
  ) => {
    if (!parsed || parsed.length === 0) return;
    setSmartOpen(true);
    setParsing(true);
    setUnmatched([]);
    setAmbiguous([]);
    setUnmatchedPage(0);
    setAmbiguousPage(0);
    setParseProcessed(0);
    setParseTotal(parsed.length);
    setParseProgress(20);
    setParsePhase("matching");
    parseCancelRef.current = { cancelled: false };
    const cancelToken = parseCancelRef.current;

    const chunks: typeof parsed[] = [];
    for (let i = 0; i < parsed.length; i += CHUNK_SIZE) {
      chunks.push(parsed.slice(i, i + CHUNK_SIZE));
    }

    const nextUnmatched: typeof unmatched = [];
    const nextAmbiguous: typeof ambiguous = [];
    let autoAdded = 0;
    let processed = 0;

    try {
      for (let ci = 0; ci < chunks.length; ci++) {
        if (cancelToken.cancelled) break;
        const chunk = chunks[ci];

        const results = await Promise.all(
          chunk.map(async (it) => {
            const brandCanonical = it.brand ? canonicalBrand(it.brand) : null;
            const primary = (it.model_no || "").trim();
            const secondary = (it.item_name || "").trim();
            const queries = [primary, secondary].filter((q) => q.length >= 2);

            let res: UnifiedProduct[] = [];
            for (const q of queries) {
              res = await searchAllProducts(q, 12);
              if (brandCanonical) {
                const filtered = res.filter((r) => r.brand === brandCanonical);
                if (filtered.length > 0) res = filtered;
              }
              res = res.filter((r) => r.price != null);
              if (res.length > 0) break;
            }
            return { it, res };
          }),
        );
        if (cancelToken.cancelled) break;

        for (const { it, res } of results) {
          const label = (it.model_no || it.item_name).trim();
          if (res.length === 0) {
            nextUnmatched.push({ requested: label, qty: it.qty, brand: it.brand ?? null });
          } else if (res.length === 1) {
            addItemWithQty(res[0], it.qty, { hsn_code: it.hsn_code });
            autoAdded += 1;
          } else {
            nextAmbiguous.push({
              id: newId(),
              requested: label,
              qty: it.qty,
              brand: it.brand ?? null,
              matches: res.slice(0, 8),
            });
          }
        }

        processed += chunk.length;
        setParseProcessed(processed);
        setParseProgress(20 + Math.round(((ci + 1) / chunks.length) * 80));
      }

      setUnmatched(nextUnmatched);
      setAmbiguous(nextAmbiguous);
      setParseProgress(100);
      setParsePhase("done");

      const summary =
        `Matched ${parsed.length} · added ${autoAdded}` +
        (nextAmbiguous.length ? ` · ${nextAmbiguous.length} ambiguous` : "") +
        (nextUnmatched.length ? ` · ${nextUnmatched.length} unmatched` : "");
      sonnerToast.success(summary);
    } catch (e) {
      console.error(e);
      sonnerToast.error(e instanceof Error ? e.message : "Matching failed");
      setParsePhase("idle");
      setParseProgress(0);
    } finally {
      setParsing(false);
    }
  };

  /**
   * Shared matching loop. Takes already-parsed items (from AI text/image
   * extraction OR from the inbound-email webhook's pre-parsed JSON) and
   * runs the chunked DB cross-reference, populating lines + warnings.
   */
  const runSmartMatch = async (
    parsed: Array<{ brand: string | null; model_or_desc: string; qty: number }>,
  ) => {
    if (!parsed || parsed.length === 0) {
      sonnerToast.error("No items to match.");
      return;
    }
    setParsing(true);
    setUnmatched([]);
    setAmbiguous([]);
    setUnmatchedPage(0);
    setAmbiguousPage(0);
    setParseProcessed(0);
    setParseTotal(parsed.length);
    setParseProgress(20);
    setParsePhase("matching");
    parseCancelRef.current = { cancelled: false };
    const cancelToken = parseCancelRef.current;

    const chunks: typeof parsed[] = [];
    for (let i = 0; i < parsed.length; i += CHUNK_SIZE) {
      chunks.push(parsed.slice(i, i + CHUNK_SIZE));
    }

    const nextUnmatched: typeof unmatched = [];
    const nextAmbiguous: typeof ambiguous = [];
    let autoAdded = 0;
    let processed = 0;
    let timedOut = false;
    let remaining: typeof parsed = [];

    try {
      for (let ci = 0; ci < chunks.length; ci++) {
        if (cancelToken.cancelled) break;
        const chunk = chunks[ci];

        const chunkPromise = Promise.all(
          chunk.map(async (it) => {
            const brandCanonical = it.brand ? canonicalBrand(it.brand) : null;
            const query = it.model_or_desc.trim();
            let res = await searchAllProducts(query, 12);
            if (brandCanonical) {
              const filtered = res.filter((r) => r.brand === brandCanonical);
              if (filtered.length > 0) res = filtered;
            }
            res = res.filter((r) => r.price != null);
            return { it, query, res };
          }),
        );

        let results: Array<{ it: typeof chunk[number]; query: string; res: UnifiedProduct[] }>;
        try {
          results = await Promise.race([
            chunkPromise,
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error("batch_timeout")), BATCH_TIMEOUT_MS),
            ),
          ]);
        } catch (err) {
          if (err instanceof Error && err.message === "batch_timeout") {
            timedOut = true;
            remaining = chunks.slice(ci).flat();
            break;
          }
          throw err;
        }
        if (cancelToken.cancelled) break;

        for (const { it, query, res } of results) {
          if (res.length === 0) {
            nextUnmatched.push({ requested: query, qty: it.qty, brand: it.brand ?? null });
          } else if (res.length === 1) {
            addItemWithQty(res[0], it.qty);
            autoAdded += 1;
          } else {
            nextAmbiguous.push({
              id: newId(),
              requested: query,
              qty: it.qty,
              brand: it.brand ?? null,
              matches: res.slice(0, 8),
            });
          }
        }

        processed += chunk.length;
        setParseProcessed(processed);
        setParseProgress(20 + Math.round(((ci + 1) / chunks.length) * 80));
      }

      if (timedOut) {
        for (const it of remaining) {
          nextUnmatched.push({
            requested: it.model_or_desc.trim(),
            qty: it.qty,
            brand: it.brand ?? null,
          });
        }
      }

      setUnmatched(nextUnmatched);
      setAmbiguous(nextAmbiguous);
      setParseProgress(100);
      setParsePhase("done");

      const summary =
        `Parsed ${parsed.length} · added ${autoAdded}` +
        (nextAmbiguous.length ? ` · ${nextAmbiguous.length} ambiguous` : "") +
        (nextUnmatched.length ? ` · ${nextUnmatched.length} unmatched` : "");
      if (timedOut) sonnerToast.warning(`Batch timeout — partial results. ${summary}`);
      else sonnerToast.success(summary);
    } catch (e) {
      console.error(e);
      sonnerToast.error(e instanceof Error ? e.message : "Matching failed");
      setParsePhase("idle");
      setParseProgress(0);
    } finally {
      setParsing(false);
    }
  };

  const runSmartParse = async () => {
    if (!pasteText.trim() && !pasteImageDataUrl) {
      sonnerToast.error("Paste some text or drop an image first.");
      return;
    }
    setParsing(true);
    setUnmatched([]);
    setAmbiguous([]);
    setParseProcessed(0);
    setParseTotal(0);
    setParseProgress(2);
    setParsePhase("ai");
    parseCancelRef.current = { cancelled: false };
    const cancelToken = parseCancelRef.current;

    try {
      const { data, error } = await supabase.functions.invoke("parse-rfq", {
        body: {
          text: pasteText.trim() || undefined,
          image: pasteImageDataUrl || undefined,
        },
      });
      if (cancelToken.cancelled) return;
      if (error) throw new Error(error.message || "Parse failed");
      const parsed: Array<{ brand: string | null; model_or_desc: string; qty: number }> =
        (Array.isArray(data?.items) ? data.items : []).filter(
          (it: { model_or_desc?: string }) => it && typeof it.model_or_desc === "string" && it.model_or_desc.trim().length > 0,
        );
      if (parsed.length === 0) {
        sonnerToast.error("Couldn't extract any items.");
        setParsePhase("idle");
        setParseProgress(0);
        setParsing(false);
        return;
      }
      setParsing(false);
      await runSmartMatch(parsed);
      setPasteText("");
      setPasteImageDataUrl(null);
      setPasteImageName(null);
    } catch (e) {
      console.error(e);
      sonnerToast.error(e instanceof Error ? e.message : "Smart Paste failed");
      setParsePhase("idle");
      setParseProgress(0);
      setParsing(false);
    }
  };

  const dismissSmartWarnings = () => {
    resetSmartParseState();
  };





  const addCustomItem = () => {
    const brandRaw = customForm.brand.trim();
    const model = customForm.model_no.trim();
    const desc = customForm.description.trim();
    const hsn = customForm.hsn_code.trim();
    const priceNum = Number(customForm.price);
    if (!brandRaw || !model || !customForm.price.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      setCustomError("Brand, Model No, and a valid Unit Price are required.");
      return;
    }
    const canonical = canonicalBrand(brandRaw);
    const finalBrand = canonical ?? brandRaw;
    const discRaw = Number(customForm.discount);
    const customDiscount = staff && Number.isFinite(discRaw) ? Math.max(0, Math.min(100, discRaw)) : 0;
    const newItem: LineItem = {
      id: newId(),
      brand: finalBrand,
      model_no: model,
      description: desc,
      hsn_code: hsn || null,
      price: priceNum,
      qty: 1,
      source: "custom",
      customDiscount,
    };
    setItems((prev) => [newItem, ...prev]);
    setCustomForm({ brand: "", model_no: "", description: "", hsn_code: "", price: "", discount: "0" });
    setCustomError(null);
  };

  const handleDownload = () => {
    if (items.length === 0) {
      setToast(t("quote_addOne"));
      return;
    }
    const effDiscounts: Discounts = staff ? sanitizeDiscounts(discounts) : { ...ZERO_DISCOUNTS };
    printQuotation({
      customer,
      items,
      discounts: effDiscounts,
      firm: FIRMS[firm],
      firmId: firm,
    });
    const snap = buildSnapshot({ customer, items, discounts: effDiscounts, firmId: firm });
    logQuoteHistory(customer.company, firm, staff, snap);
  };


  const handlePlaceOrder = async () => {
    if (items.length === 0) {
      setToast(t("quote_addOne"));
      return;
    }
    setPlacing(true);
    try {
      const pdfBase64 = buildOrderPdfBase64({
        customer,
        items,
        discounts: { ...ZERO_DISCOUNTS },
        firm: FIRMS[firm],
        firmId: firm,
      });
      const orderItems = items.map((l) => {
        const lineTotal = l.price * l.qty;
        const gstPct = gstRateFor(l.brand, l.model_no);
        const gstAmt = lineTotal * (gstPct / 100);
        return {
          brand: l.brand,
          modelNo: l.model_no,
          description: l.description,
          qty: l.qty,
          unitPrice: l.price,
          lineTotal,
          gstRate: gstPct,
          gstAmount: gstAmt,
          totalInclGst: lineTotal + gstAmt,
        };
      });
      const grandTotal = items.reduce((s, l) => s + l.price * l.qty, 0);
      const totalGst = orderItems.reduce((s, i) => s + i.gstAmount, 0);
      const grandTotalIncl = grandTotal + totalGst;
      const { data, error } = await supabase.functions.invoke("send-order-email", {
        body: {
          customerEmail: "",
          companyName: customer.company,
          selectedFirm: FIRMS[firm].name,
          orderItems,
          grandTotal,
          totalGst,
          grandTotalIncl,
          pdfBase64,
        },
      });
      if (error || !data?.success) throw new Error(error?.message || data?.error || "Send failed");
      sonnerToast.success("Order placed successfully! We will contact you shortly.");
      const snap = buildSnapshot({ customer, items, discounts: { ...ZERO_DISCOUNTS }, firmId: firm });
      logQuoteHistory(customer.company, firm, staff, snap);
    } catch (err) {
      console.error("Place order failed:", err);
      sonnerToast.error("Failed to send order. Please try WhatsApp or call us.");
    } finally {
      setPlacing(false);
    }
  };

  const waLink = `https://wa.me/${COMPANY_WA}?text=${encodeURIComponent("Hi, I'd like a manual quotation from Nirmal Enterprises")}`;
  const mailtoManual = `mailto:${COMPANY_EMAIL_INTERNAL}?subject=${encodeURIComponent("Manual Quotation Request")}&body=${encodeURIComponent("Hi, I'd like a manual quotation. Please reach out to me with details.")}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Get a quotation"
      className="fixed inset-0 z-[100] flex items-stretch sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-6"
    >
      <div className="relative w-full max-w-7xl bg-background border hairline-strong shadow-card max-h-[100vh] sm:max-h-[92vh] flex flex-col">
        <header className="flex items-center justify-between border-b hairline px-5 sm:px-6 py-4 shrink-0">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary">
              {t("quote_step", { n: step })}
            </div>
            <div className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide">
              {step === 1 ? t("quote_step1Title") : t("quote_step2Title")}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-2 hover:bg-surface transition-colors"
          >
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-6">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="block font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground mb-2">
                  Issuing Firm <span className="text-primary">*</span>
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(Object.keys(FIRMS) as FirmId[]).map((id) => {
                    const f = FIRMS[id];
                    const active = firm === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFirm(id)}
                        className={`text-left border px-4 py-3 transition-colors ${active ? "border-primary bg-primary/5" : "hairline-strong hover:border-primary/60"}`}
                      >
                        <div className="font-display text-sm font-semibold uppercase tracking-wide">
                          {f.name}
                        </div>
                        <div className="mt-1 text-[11px] text-muted-foreground">
                          {f.addressLines[f.addressLines.length - 1]}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4">
                <Field
                  label={t("quote_company")}
                  value={customer.company}
                  onChange={(v) => setCustomer({ company: v })}
                  error={errors.company}
                />
                {staff && (
                  <div className="relative -mt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !historyOpen;
                        setHistoryOpen(next);
                        if (next && historyRows.length === 0) loadHistory();
                      }}
                      className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-primary transition-colors"
                    >
                      <History size={12} /> Quote History
                    </button>
                    {historyOpen && (
                      <div className="absolute z-10 mt-2 left-0 right-0 sm:right-auto sm:w-[480px] max-h-72 overflow-y-auto bg-background border hairline-strong shadow-card">
                        {historyLoading ? (
                          <div className="px-4 py-3 text-xs text-muted-foreground">Loading…</div>
                        ) : historyRows.length === 0 ? (
                          <div className="px-4 py-3 text-xs text-muted-foreground">No history yet.</div>
                        ) : (
                          <ul className="divide-y hairline">
                            {historyRows.map((r) => (
                              <li
                                key={r.id}
                                onClick={() => {
                                  setCustomer({ company: r.company_name });
                                  setHistoryOpen(false);
                                }}
                                className="grid grid-cols-[1fr_auto_auto] gap-3 items-center px-3 py-2 text-xs hover:bg-surface cursor-pointer"
                              >
                                <span className="truncate font-medium">{r.company_name}</span>
                                <span className="text-muted-foreground tabular-nums">
                                  {new Date(r.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                                </span>
                                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">{r.firm}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  {t("quote_useDetailsNote")}
                </p>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              {staff && (
                <div className="mb-4 border hairline-strong bg-surface">
                  <button
                    type="button"
                    onClick={() => setSmartOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-background/40 transition-colors"
                  >
                    <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-primary">
                      <Sparkles size={14} /> Smart Paste (Text / Image)
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-muted-foreground transition-transform ${smartOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {smartOpen && (
                    <div className="px-4 pb-4 pt-1 space-y-3 border-t hairline">
                      <textarea
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        onPaste={(e) => {
                          const cbi = e.clipboardData?.items;
                          if (!cbi) return;
                          for (let i = 0; i < cbi.length; i++) {
                            if (cbi[i].type.startsWith("image/")) {
                              e.preventDefault();
                              const blob = cbi[i].getAsFile();
                              if (blob) onPasteImageFile(blob);
                              break;
                            }
                          }
                        }}
                        rows={5}
                        placeholder="Paste WhatsApp/Email text here... (Ctrl+V / Cmd+V also works for images)"
                        className="w-full bg-background border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary resize-y"
                      />
                      <label
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOver(true);
                        }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOver(false);
                          const file = e.dataTransfer.files?.[0];
                          onPasteImageFile(file);
                        }}
                        className={`flex flex-col items-center justify-center gap-1.5 border-2 border-dashed px-4 py-6 text-xs cursor-pointer transition-colors ${
                          dragOver ? "border-primary bg-primary/5" : "hairline-strong hover:border-primary/60"
                        }`}
                      >
                        <Upload size={18} className="text-muted-foreground" />
                        <span className="text-muted-foreground">
                          {pasteImageName
                            ? `Image: ${pasteImageName} (click to replace)`
                            : "Drop an image here, or click to upload"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => onPasteImageFile(e.target.files?.[0])}
                        />
                      </label>
                      <div className="flex items-center gap-3 flex-wrap">
                        <button
                          type="button"
                          onClick={runSmartParse}
                          disabled={parsing || (!pasteText.trim() && !pasteImageDataUrl)}
                          className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 disabled:opacity-50 transition-colors"
                        >
                          {parsing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                          {parsing ? "Parsing…" : "Parse & Match"}
                        </button>
                        {pasteImageDataUrl && (
                          <div className="flex items-center gap-2 border hairline-strong bg-background px-2 py-1.5">
                            <img
                              src={pasteImageDataUrl}
                              alt="Pasted preview"
                              className="h-8 w-8 object-cover rounded border hairline"
                            />
                            <span className="text-[11px] text-muted-foreground truncate max-w-[160px]">
                              {pasteImageName || "Pasted image"}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setPasteImageDataUrl(null);
                                setPasteImageName(null);
                              }}
                              aria-label="Remove image"
                              className="text-muted-foreground hover:text-destructive transition-colors"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                      {(parsing || parsePhase === "done") && (
                        <div className="space-y-1">
                          <div className="h-2 w-full bg-background border hairline overflow-hidden">
                            <div
                              className="h-full bg-primary transition-all duration-200"
                              style={{ width: `${Math.max(0, Math.min(100, parseProgress))}%` }}
                            />
                          </div>
                          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                            {parsePhase === "ai"
                              ? "Phase 1 · Asking Gemini…"
                              : parsePhase === "matching"
                              ? `Processing items ${parseProcessed} of ${parseTotal}…`
                              : parsePhase === "done"
                              ? `Done · ${parseProcessed} of ${parseTotal} processed`
                              : ""}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {(() => {
                const phasedLines = items.filter((x) => x.isPhasedOut);
                if (phasedLines.length === 0) return null;
                return (
                  <div className="mb-4 border-2 border-amber-500/70 bg-amber-100 text-amber-950 px-4 py-3">
                    <div className="font-mono text-[11px] uppercase tracking-[0.22em] font-semibold mb-2">
                      ⚠ SKU Phased Out — Do Not Quote ({phasedLines.length})
                    </div>
                    <ul className="space-y-1 text-sm">
                      {phasedLines.map((l) => (
                        <li key={l.id} className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] uppercase tracking-[0.15em] px-1.5 py-0.5 bg-red-600 text-white">
                            Phased Out
                          </span>
                          {l.subBrand && (
                            <span className="font-mono text-[10px] uppercase tracking-[0.15em] px-1.5 py-0.5 bg-amber-950/10">
                              {l.subBrand}
                            </span>
                          )}
                          <span className="font-mono text-xs line-through">{l.model_no}</span>
                          <span className="truncate">— {l.description}</span>
                          <button
                            type="button"
                            onClick={() => removeItem(l.id)}
                            className="ml-auto px-2 py-0.5 text-[11px] font-mono uppercase tracking-[0.15em] bg-amber-950 text-amber-50 hover:bg-amber-900"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}

              {staff && (unmatched.length > 0 || ambiguous.length > 0) && (() => {
                const unmTotalPages = Math.max(1, Math.ceil(unmatched.length / PAGE_SIZE));
                const ambTotalPages = Math.max(1, Math.ceil(ambiguous.length / PAGE_SIZE));
                const unmPage = Math.min(unmatchedPage, unmTotalPages - 1);
                const ambPage = Math.min(ambiguousPage, ambTotalPages - 1);
                const unmSlice = unmatched.slice(unmPage * PAGE_SIZE, unmPage * PAGE_SIZE + PAGE_SIZE);
                const ambSlice = ambiguous.slice(ambPage * PAGE_SIZE, ambPage * PAGE_SIZE + PAGE_SIZE);
                return (
                  <div className="mb-4 border-2 border-amber-500/60 bg-amber-100 text-amber-950 px-4 py-3 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="font-mono text-[11px] uppercase tracking-[0.22em] font-semibold">
                        Smart Paste — Needs Attention ({unmatched.length + ambiguous.length})
                      </div>
                      <button
                        type="button"
                        onClick={dismissSmartWarnings}
                        className="text-[11px] font-mono uppercase tracking-[0.2em] hover:underline"
                      >
                        Dismiss
                      </button>
                    </div>
                    {unmatched.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <div className="text-[11px] font-semibold uppercase tracking-wider">
                            Not found in database ({unmatched.length})
                          </div>
                          {unmTotalPages > 1 && (
                            <div className="flex items-center gap-2 text-[11px] font-mono">
                              <button
                                type="button"
                                disabled={unmPage === 0}
                                onClick={() => setUnmatchedPage((p) => Math.max(0, p - 1))}
                                className="px-2 py-0.5 bg-amber-950/10 hover:bg-amber-950/20 disabled:opacity-40"
                              >
                                Prev
                              </button>
                              <span>{unmPage + 1} / {unmTotalPages}</span>
                              <button
                                type="button"
                                disabled={unmPage >= unmTotalPages - 1}
                                onClick={() => setUnmatchedPage((p) => p + 1)}
                                className="px-2 py-0.5 bg-amber-950/10 hover:bg-amber-950/20 disabled:opacity-40"
                              >
                                Next
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm min-w-[600px]">
                            <thead>
                              <tr className="font-mono text-[10px] uppercase tracking-wider text-amber-950/70 border-b border-amber-950/10">
                                <th className="text-left py-1 pr-4">Qty</th>
                                <th className="text-left py-1 pr-4">Brand</th>
                                <th className="text-left py-1 pr-4">Requested</th>
                                <th className="text-left py-1">Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {unmSlice.map((u, i) => (
                                <tr key={`${unmPage}-${i}`} className="border-b border-amber-950/5">
                                  <td className="py-1.5 pr-4 tabular-nums">{u.qty}x</td>
                                  <td className="py-1.5 pr-4">{u.brand || <span className="text-amber-950/40">—</span>}</td>
                                  <td className="py-1.5 pr-4 font-mono">{u.requested}</td>
                                  <td className="py-1.5 text-amber-800/80">Not found</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                    {ambiguous.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <div className="text-[11px] font-semibold uppercase tracking-wider">
                            Ambiguous matches — pick one ({ambiguous.length})
                          </div>
                          {ambTotalPages > 1 && (
                            <div className="flex items-center gap-2 text-[11px] font-mono">
                              <button
                                type="button"
                                disabled={ambPage === 0}
                                onClick={() => setAmbiguousPage((p) => Math.max(0, p - 1))}
                                className="px-2 py-0.5 bg-amber-950/10 hover:bg-amber-950/20 disabled:opacity-40"
                              >
                                Prev
                              </button>
                              <span>{ambPage + 1} / {ambTotalPages}</span>
                              <button
                                type="button"
                                disabled={ambPage >= ambTotalPages - 1}
                                onClick={() => setAmbiguousPage((p) => p + 1)}
                                className="px-2 py-0.5 bg-amber-950/10 hover:bg-amber-950/20 disabled:opacity-40"
                              >
                                Next
                              </button>
                            </div>
                          )}
                        </div>
                        <ul className="space-y-2 text-sm">
                          {ambSlice.map((a) => (
                            <li key={a.id}>
                              <div>
                                Requested: <strong>{a.qty}x {a.brand ? `${a.brand} ` : ""}{a.requested}</strong>. Did you mean:
                              </div>
                              <div className="mt-1 flex flex-wrap gap-1.5">
                                {a.matches.map((m) => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => {
                                      addItemWithQty(m, a.qty);
                                      setAmbiguous((prev) => prev.filter((x) => x.id !== a.id));
                                      sonnerToast.success(`Added ${a.qty}x ${m.brand} ${m.model_no}`);
                                    }}
                                    className="inline-flex items-center gap-1 bg-amber-950 text-amber-50 hover:bg-amber-900 px-2 py-0.5 text-[11px] font-mono rounded"
                                    title={`${m.description} · ${formatINR(m.price)}`}
                                  >
                                    <span className="opacity-70">{m.brand}</span>
                                    <span>{m.model_no}</span>
                                  </button>
                                ))}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })()}



              <div className="relative mb-4">

                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("quote_searchPlaceholder")}
                  className="w-full bg-surface border hairline-strong pl-10 pr-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                />
              </div>

              {query.trim().length >= 2 && (
                <div className="border hairline-strong bg-surface mb-6 max-h-64 overflow-y-auto">
                  {searching ? (
                    <div className="px-4 py-3 text-xs text-muted-foreground">{t("live_searching")}</div>
                  ) : results.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-muted-foreground">{t("quote_noMatches")}</div>
                  ) : (
                    <ul className="divide-y hairline">
                      {results.map((r) => {
                        const phased = r.is_phased_out === true;
                        const subBrand = r.sub_brand && r.sub_brand !== r.brand ? r.sub_brand : null;
                        return (
                        <li
                          key={r.id}
                          className={`flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-background/40 cursor-pointer ${phased ? "opacity-70" : ""}`}
                          onClick={() => addItem(r)}
                          title={phased ? "SKU Phased Out — Do Not Quote" : undefined}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`font-mono text-[9px] uppercase tracking-[0.2em] px-1.5 py-0.5 ${brandBadgeClass(r.brand)}`}>{r.brand}</span>
                              {subBrand && (
                                <span className="font-mono text-[9px] uppercase tracking-[0.15em] px-1.5 py-0.5 bg-foreground/10 text-foreground/80 border hairline">
                                  {subBrand}
                                </span>
                              )}
                              {phased && (
                                <span className="font-mono text-[9px] uppercase tracking-[0.15em] px-1.5 py-0.5 bg-red-600 text-white">
                                  Phased Out
                                </span>
                              )}
                              <span className={`font-mono text-xs ${phased ? "line-through" : ""}`}>{r.model_no}</span>
                            </div>
                            <div className="text-sm truncate">{r.description}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-sm font-semibold tabular-nums">
                              {formatINR(r.price)}
                            </div>
                            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
                              + {t("quote_addToOrder")}
                            </div>
                          </div>
                        </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              <div className="mb-4">
                <button
                  type="button"
                  onClick={() => setCustomOpen((v) => !v)}
                  className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary hover:underline"
                >
                  {customOpen ? "− Hide Custom Product" : "+ Add Custom Product"}
                </button>
                {customOpen && (
                  <div className="mt-2 border hairline-strong bg-surface px-3 py-3 space-y-2">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        value={customForm.brand}
                        onChange={(e) => setCustomForm((f) => ({ ...f, brand: e.target.value }))}
                        placeholder="Brand"
                        className="bg-background border hairline-strong px-2 py-1.5 text-sm focus:outline-none focus:border-primary"
                      />
                      <input
                        value={customForm.model_no}
                        onChange={(e) => setCustomForm((f) => ({ ...f, model_no: e.target.value }))}
                        placeholder="Model No"
                        className="bg-background border hairline-strong px-2 py-1.5 text-sm font-mono focus:outline-none focus:border-primary"
                      />
                      <input
                        value={customForm.description}
                        onChange={(e) => setCustomForm((f) => ({ ...f, description: e.target.value }))}
                        placeholder="Description"
                        className="bg-background border hairline-strong px-2 py-1.5 text-sm focus:outline-none focus:border-primary"
                      />
                      <input
                        value={customForm.hsn_code}
                        onChange={(e) => setCustomForm((f) => ({ ...f, hsn_code: e.target.value }))}
                        placeholder="HSN Code (optional)"
                        className="bg-background border hairline-strong px-2 py-1.5 text-sm font-mono focus:outline-none focus:border-primary"
                      />
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        value={customForm.price}
                        onChange={(e) => setCustomForm((f) => ({ ...f, price: e.target.value }))}
                        placeholder="Unit Price ₹"
                        className="ne-qty-input bg-background border hairline-strong px-2 py-1.5 text-sm tabular-nums focus:outline-none focus:border-primary"
                      />
                      {staff && (
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={100}
                          value={customForm.discount}
                          onChange={(e) => setCustomForm((f) => ({ ...f, discount: e.target.value }))}
                          onFocus={(e) => e.target.select()}
                          placeholder="Discount %"
                          className="ne-qty-input w-20 bg-background border hairline-strong px-2 py-1.5 text-sm tabular-nums focus:outline-none focus:border-primary"
                        />
                      )}
                      <button
                        type="button"
                        onClick={addCustomItem}
                        className="bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors"
                      >
                        Add to Order
                      </button>
                    </div>
                    {customError && (
                      <div className="text-xs text-destructive">{customError}</div>
                    )}
                  </div>
                )}
              </div>

              {items.length === 0 ? (
                <div className="border hairline py-10 text-center text-muted-foreground text-sm">
                  {t("quote_emptyHint")}
                </div>
              ) : (
                <div className="border hairline-strong">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[1200px]">
                      <thead>
                        <tr className="bg-surface font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                          <th className="text-left px-3 py-2.5">Brand</th>
                          <th className="text-left px-3 py-2.5">{t("th_modelNo")}</th>
                          <th className="text-left px-3 py-2.5">{t("th_description")}</th>
                          <th className="text-left px-3 py-2.5">HSN Code</th>
                          <th className="text-right px-3 py-2.5">{t("quote_th_unitPrice")}</th>
                          <th className="text-right px-3 py-2.5">{t("quote_th_qty")}</th>
                          <th className="text-right px-3 py-2.5">Discount</th>
                          <th className="text-right px-3 py-2.5">{t("quote_th_lineTotal")}</th>
                          <th className="text-right px-3 py-2.5">GST %</th>
                          <th className="text-right px-3 py-2.5">GST ₹</th>
                          <th className="text-right px-3 py-2.5">Total incl. GST</th>
                          <th className="px-2 py-2.5"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((l) => {
                          const pct = staff
                            ? effectiveDiscountPct(l, discounts)
                            : (l.source === "custom" ? (l.customDiscount ?? 0) : 0);
                          const lineTotal = l.price * l.qty * (1 - pct / 100);
                          const gstPct = gstRateFor(l.brand, l.model_no);
                          const gstAmt = lineTotal * (gstPct / 100);
                          const totalIncl = lineTotal + gstAmt;
                          return (
                            <tr key={l.id} className="border-t hairline">
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <span className={`inline-block font-mono text-[9px] uppercase tracking-[0.2em] px-1.5 py-0.5 ${brandBadgeClass(l.brand)}`}>{l.brand}</span>
                                {l.source === "custom" && (
                                  <span className="ml-1 inline-block font-mono text-[9px] uppercase tracking-[0.2em] px-1.5 py-0.5 bg-muted text-muted-foreground border border-border">custom</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">{l.model_no}</td>
                              <td className="px-3 py-2.5 max-w-[480px] truncate">{l.description}</td>
                              <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">{l.hsn_code || "-"}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{formatINR(l.price)}</td>
                              <td className="px-3 py-2.5 text-right">
                                <input
                                  type="number"
                                  min={1}
                                  value={l.qty}
                                  onChange={(e) => updateQty(l.id, Number(e.target.value))}
                                  onFocus={(e) => e.target.select()}
                                  className="ne-qty-input w-16 bg-background text-foreground border hairline-strong px-2 py-1 text-right text-sm focus:outline-none focus:border-primary"
                                  aria-label={`Quantity for ${l.model_no}`}
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-xs whitespace-nowrap">{pct}%</td>
                              <td className="px-3 py-2.5 text-right tabular-nums font-semibold whitespace-nowrap">{formatINR(lineTotal)}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-xs whitespace-nowrap">{gstPct}%</td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-xs whitespace-nowrap">{formatINR(gstAmt)}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums font-semibold whitespace-nowrap">{formatINR(totalIncl)}</td>
                              <td className="px-2 py-2.5 text-right">
                                <button
                                  onClick={() => removeItem(l.id)}
                                  aria-label={t("quote_remove")}
                                  className="text-muted-foreground hover:text-destructive transition-colors"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="border-t hairline bg-surface px-4 py-3 space-y-2">
                    {staff && summary.perBrand.map((row) => (
                      <div key={row.brand}>
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2">
                            <span className={`font-mono text-[9px] uppercase tracking-[0.2em] px-1.5 py-0.5 ${brandBadgeClass(row.brand)}`}>{row.brand}</span>
                            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Subtotal</span>
                          </span>
                          <span className="tabular-nums">{formatINR(row.sub)}</span>
                        </div>
                        {row.pct > 0 && (
                          <div className="mt-1 flex items-center justify-between text-sm text-primary">
                            <span className="flex items-center gap-2">
                              <span className={`font-mono text-[9px] uppercase tracking-[0.2em] px-1.5 py-0.5 ${brandBadgeClass(row.brand)}`}>{row.brand}</span>
                              <span className="font-mono text-[10px] uppercase tracking-[0.25em]">Discount ({row.pct}%)</span>
                            </span>
                            <span className="tabular-nums">− {formatINR(row.disc)}</span>
                          </div>
                        )}
                      </div>
                    ))}
                    <div className="flex items-center justify-between border-t hairline pt-2 text-sm">
                      <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                        Subtotal (before GST)
                      </span>
                      <span className="tabular-nums">{formatINR(summary.grandTotal)}</span>
                    </div>
                    {summary.mixed ? (
                      <>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span className="font-mono text-[10px] uppercase tracking-[0.25em]">Items @ 5% GST</span>
                          <span className="tabular-nums">{formatINR(summary.sub5)} · GST {formatINR(summary.gst5)}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span className="font-mono text-[10px] uppercase tracking-[0.25em]">Items @ 18% GST</span>
                          <span className="tabular-nums">{formatINR(summary.sub18)} · GST {formatINR(summary.gst18)}</span>
                        </div>
                      </>
                    ) : null}
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                        Total GST
                      </span>
                      <span className="tabular-nums">{formatINR(summary.totalGst)}</span>
                    </div>
                    <div className="flex items-center justify-between border-t hairline pt-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                        Grand Total incl. GST
                      </span>
                      <span className="font-display text-xl font-bold tabular-nums">
                        {formatINR(summary.grandTotalIncl)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {staff && items.length > 0 && (
                <div className="mt-4 border hairline-strong bg-surface px-4 py-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {KNOWN_BRANDS.map((b) => (
                    <div key={b} className="flex items-center justify-between gap-3">
                      <label
                        className={`font-mono text-[10px] uppercase tracking-[0.2em] px-1.5 py-1 ${brandBadgeClass(b)}`}
                        aria-label={`${b} discount percent`}
                      >
                        {b}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={discounts[b]}
                        onChange={(e) => setBrandDiscount(b, Number(e.target.value))}
                        onFocus={(e) => e.target.select()}
                        className="ne-qty-input w-20 bg-background text-foreground border hairline-strong px-2 py-1.5 text-right text-sm focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  ))}
                </div>
              )}

              {toast && (
                <div className="mt-4 border hairline-strong bg-surface px-4 py-3 text-xs text-foreground">
                  {toast}
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="border-t hairline px-5 sm:px-6 py-4 shrink-0 bg-surface/40">
          {step === 1 ? (
            <div className="flex justify-end gap-3">
              <button
                onClick={onClose}
                className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
              >
                {t("quote_cancel")}
              </button>
              <button
                onClick={() => {
                  if (validateStep1()) setStep(2);
                }}
                className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors"
              >
                {t("quote_continue")} <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            <div className="grid gap-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => setStep(1)}
                  className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
                >
                  {t("quote_back")}
                </button>
                <button
                  onClick={handleDownload}
                  disabled={items.length === 0}
                  className="flex-1 inline-flex items-center justify-center gap-2 border border-primary text-primary px-6 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-primary/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FileText size={14} /> {t("quote_download")}
                </button>
                {!staff && (
                  <button
                    onClick={handlePlaceOrder}
                    disabled={items.length === 0 || placing}
                    className="flex-1 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-6 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {placing ? <Loader2 size={14} className="animate-spin" /> : <ShoppingCart size={14} />}
                    {placing ? "Sending…" : "Place Order"}
                  </button>
                )}
              </div>

              <div className="border-t hairline pt-3">
                <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground mb-2">
                  {t("quote_orManual")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <a
                    href={`tel:${COMPANY_PHONE_TEL}`}
                    className="inline-flex items-center justify-center gap-2 border hairline-strong px-4 py-2.5 text-xs font-semibold uppercase tracking-wider hover:border-primary hover:text-primary transition-colors"
                  >
                    <Phone size={14} /> {t("quote_callUs")}
                  </a>
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center justify-center gap-2 border hairline-strong px-4 py-2.5 text-xs font-semibold uppercase tracking-wider hover:border-primary hover:text-primary transition-colors"
                  >
                    <MessageCircle size={14} /> {t("quote_whatsappUs")}
                  </a>
                  <a
                    href={mailtoManual}
                    className="inline-flex items-center justify-center gap-2 border hairline-strong px-4 py-2.5 text-xs font-semibold uppercase tracking-wider hover:border-primary hover:text-primary transition-colors"
                  >
                    <Mail size={14} /> {t("quote_emailUs")}
                  </a>
                </div>
                <div className="mt-2 text-[11px] text-muted-foreground">
                  {COMPANY_PHONE} (HQ) · {COMPANY_PHONE_2} (Bhosari)
                </div>
              </div>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  error,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="block font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground mb-2">
        {label} <span className="text-primary">*</span>
        {error && <span className="text-destructive ml-2 normal-case tracking-normal">{error}</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-surface border hairline-strong px-4 py-3 text-sm focus:outline-none focus:border-primary transition-colors"
      />
    </div>
  );
}

/* ========== Print-based PDF generation ========== */

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

function printQuotation({
  customer,
  items,
  discounts,
  firm,
  firmId,
  docType = "Quotation",
}: {
  customer: Customer;
  items: LineItem[];
  discounts: Discounts;
  firm: { name: string; addressLines: string[]; phone: string; email: string };
  firmId: FirmId;
  docType?: "Quotation" | "Proforma Invoice";
}) {
  const docUpper = docType.toUpperCase();
  const fileSlug = docType === "Proforma Invoice" ? "proforma_invoice" : "quotation";
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) return;

  const accent = firmId === "techno" ? "#2e2787" : "#E05A00";
  const savedColor = firmId === "techno" ? "#2e2787" : "#E8820C";

  const grandTotal = items.reduce((s, l) => s + lineDiscountedTotal(l, discounts), 0);

  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  const dateStamp = `${dd}-${mm}-${yyyy}`;
  const safeCompany = (customer.company || "customer")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "customer";
  const fileTitle = `${fileSlug}_${safeCompany}_${dateStamp}`;

  let pdfSub5 = 0, pdfGst5 = 0, pdfSub18 = 0, pdfGst18 = 0;
  const rowsHtml = items
    .map((l, i) => {
      const pct = effectiveDiscountPct(l, discounts);
      const lineTotal = l.price * l.qty * (1 - pct / 100);
      const gstPct = gstRateFor(l.brand, l.model_no);
      const gstAmt = lineTotal * (gstPct / 100);
      const totalIncl = lineTotal + gstAmt;
      if (gstPct === 5) { pdfSub5 += lineTotal; pdfGst5 += gstAmt; }
      else { pdfSub18 += lineTotal; pdfGst18 += gstAmt; }
      return `
      <tr>
        <td>${i + 1}</td>
        <td class="mono">${escapeHtml(l.model_no)}</td>
        <td>${escapeHtml(l.description)}</td>
        <td class="mono">${escapeHtml(l.hsn_code || "-")}</td>
        <td>${escapeHtml(l.brand)}</td>
        <td class="num">${l.qty}</td>
        <td class="num">${formatINR(l.price)}</td>
        <td class="num">${pct}%</td>
        <td class="num">${formatINR(lineTotal)}</td>
        <td class="num">${gstPct}%</td>
        <td class="num">${formatINR(gstAmt)}</td>
        <td class="num">${formatINR(totalIncl)}</td>
      </tr>`;
    })
    .join("");

  const totalGstPdf = pdfGst5 + pdfGst18;
  const grandTotalIncl = grandTotal + totalGstPdf;
  const mixedPdf = pdfSub5 > 0 && pdfSub18 > 0;

  const addressHtml = firm.addressLines.map((l) => escapeHtml(l)).join("<br/>");

  const summaryRows: string[] = [];
  summaryRows.push(
    `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Subtotal (before GST)</span><span class="num">${formatINR(grandTotal)}</span></div>`,
  );
  if (mixedPdf) {
    summaryRows.push(
      `<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:12px;color:#555;"><span>5% GST on ${formatINR(pdfSub5)}</span><span class="num">${formatINR(pdfGst5)}</span></div>`,
    );
    summaryRows.push(
      `<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:12px;color:#555;"><span>18% GST on ${formatINR(pdfSub18)}</span><span class="num">${formatINR(pdfGst18)}</span></div>`,
    );
  }
  summaryRows.push(
    `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Total GST</span><span class="num">${formatINR(totalGstPdf)}</span></div>`,
  );
  summaryRows.push(
    `<div class="grand"><span>Grand Total (incl. GST)</span><span class="num">${formatINR(grandTotalIncl)}</span></div>`,
  );
  const grossTotalPdf = items.reduce((s, l) => s + l.price * l.qty, 0);
  const totalSavedPdf = grossTotalPdf - grandTotal;
  if (totalSavedPdf > 0) {
    summaryRows.push(
      `<div style="display:flex;justify-content:flex-end;padding:8px 0 0;font-weight:700;color:${savedColor};">You saved ${formatINR(totalSavedPdf)} on this order.</div>`,
    );
  }

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${fileTitle}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; color:#1a1a1a; padding:32px; }
  .head { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #1a1a1a; padding-bottom:16px; margin-bottom:24px; }
  .brand { font-weight:800; font-size:22px; letter-spacing:0.04em; text-transform:uppercase; }
  .firm-addr { font-size:11px; color:#555; margin-top:6px; line-height:1.5; }
  .meta { text-align:right; font-size:12px; color:#444; }
  .meta strong { display:block; color:#1a1a1a; font-size:13px; }
  .accent { color:${accent}; }
  h2 { font-size:11px; letter-spacing:0.25em; text-transform:uppercase; color:#666; margin:24px 0 8px; }
  .cust { display:grid; grid-template-columns:1fr 1fr; gap:6px 24px; font-size:13px; }
  .cust div span { color:#666; font-size:11px; text-transform:uppercase; letter-spacing:0.15em; display:block; }
  table { width:100%; border-collapse:collapse; margin-top:8px; font-size:10px; }
  th, td { padding:5px 6px; border-bottom:1px solid #e5e5e5; text-align:left; vertical-align:top; }
  th { background:#f6f6f6; font-size:10px; text-transform:uppercase; letter-spacing:0.15em; color:#444; }
  .num { text-align:right; font-variant-numeric: tabular-nums; white-space:nowrap; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size:11px; }
  .summary { margin-top:14px; margin-left:auto; width:340px; font-size:13px; }
  .summary div.grand { border-top:2px solid #1a1a1a; padding-top:10px; margin-top:6px; font-size:15px; font-weight:700; display:flex; justify-content:space-between; }
  footer { margin-top:32px; padding-top:14px; border-top:1px solid #e5e5e5; font-size:11px; color:#555; line-height:1.6; }
  footer strong { color:#1a1a1a; }
  @media print { body { padding:14mm; } .no-print { display:none; } }
</style>
</head><body>
  <div class="head">
    <div>
      <div class="brand">${
        firmId === "techno"
          ? `<span style="color:#1a1a1a;">TECHNO ELECTRICAL</span> <span style="color:#2e2787;">TRADING ENGINEERS</span>`
          : `<span style="color:#1a1a1a;">NIRMAL</span> <span style="color:#E8820C;">ENTERPRISES</span>`
      }</div>
      <div class="firm-addr">${addressHtml}</div>
    </div>
    <div class="meta">
      <strong>${docUpper}</strong>
      No: ${quoteNo()}<br/>
      Date: ${todayStr()}
    </div>
  </div>

  <h2>Customer Details</h2>
  <div class="cust">
    <div><span>Company</span>${escapeHtml(customer.company)}</div>
  </div>

  <h2>Items</h2>
  <table>
    <thead><tr>
      <th>#</th><th>Model</th><th>Description</th><th>HSN Code</th><th>Brand</th>
      <th class="num">Qty</th><th class="num">Unit Price</th><th class="num">Discount %</th><th class="num">Discounted Price</th><th class="num">GST %</th><th class="num">GST Amount</th><th class="num">Total incl. GST</th>
    </tr></thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="summary">
    ${summaryRows.join("")}
  </div>

  <footer>
    <strong>${escapeHtml(firm.name)}</strong><br/>
    ${addressHtml}<br/>
    ${escapeHtml(firm.phone)} · ${escapeHtml(firm.email)}<br/><br/>
    Prices are indicative ex-Pune. ${docType} valid for 7 days from issue date.
  </footer>

  <div class="no-print" style="margin-top:24px;text-align:center;">
    <button onclick="window.print()" style="padding:10px 20px;background:${accent};color:#fff;border:0;font-size:12px;letter-spacing:0.2em;text-transform:uppercase;cursor:pointer;">Download / Save as PDF</button>
  </div>

  <script>document.title=${JSON.stringify(fileTitle)};setTimeout(function(){ window.print(); }, 300);<\/script>
</body></html>`;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

/* ========== Public: print a stored snapshot (used by Status page) ========== */

export interface PrintableSnapshot {
  firm_id: FirmId;
  company_name: string;
  items: SnapshotItem[];
  taparia_discount: number;
  stanley_discount: number;
  bosch_discount: number;
  kristeel_discount: number;
  multitec_discount?: number;
  de_neers_discount?: number;
  jhalani_discount?: number;
  meco_discount?: number;
  kpt_discount?: number;
}

export function printQuotationFromSnapshot(
  snap: PrintableSnapshot,
  docType: "Quotation" | "Proforma Invoice" = "Quotation",
) {
  const firmId = snap.firm_id;
  const firm = FIRMS[firmId];
  const items: LineItem[] = snap.items.map((it) => ({
    id: Math.random().toString(36).slice(2),
    brand: it.brand,
    model_no: it.model_no,
    description: it.description,
    hsn_code: it.hsn_code,
    price: it.unit_price,
    qty: it.qty,
    source: it.source,
    customDiscount: it.source === "custom" ? it.discount_pct : undefined,
  }));
  const discounts: Discounts = sanitizeDiscounts({
    Taparia: snap.taparia_discount,
    Stanley: snap.stanley_discount,
    Bosch: snap.bosch_discount,
    Kristeel: snap.kristeel_discount,
    Multitec: snap.multitec_discount,
    "De Neers": snap.de_neers_discount,
    Jhalani: snap.jhalani_discount,
    Meco: snap.meco_discount,
    KPT: snap.kpt_discount,
  });
  printQuotation({
    customer: { company: snap.company_name },
    items,
    discounts,
    firm,
    firmId,
    docType,
  });
}


/* ========== jsPDF-based PDF for email attachment ========== */

function buildOrderPdfBase64({
  customer,
  items,
  discounts,
  firm,
  firmId,
}: {
  customer: Customer;
  items: LineItem[];
  discounts: Discounts;
  firm: { name: string; addressLines: string[]; phone: string; email: string };
  firmId: FirmId;
}): string {
  const doc = new jsPDF({ unit: "pt", format: "a4" });

  const accentRgb: [number, number, number] =
    firmId === "techno" ? [46, 39, 135] : [224, 90, 0];
  const savedRgb: [number, number, number] =
    firmId === "techno" ? [46, 39, 135] : [232, 130, 12];

  const grandTotal = items.reduce((s, l) => s + lineDiscountedTotal(l, discounts), 0);

  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 40;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  {
    const part1 = firmId === "techno" ? "TECHNO ELECTRICAL" : "NIRMAL";
    const part2 = firmId === "techno" ? " TRADING ENGINEERS" : " ENTERPRISES";
    const part2Rgb: [number, number, number] = firmId === "techno" ? [46, 39, 135] : [232, 130, 12];
    doc.setTextColor(0, 0, 0);
    doc.text(part1, 40, y);
    const w1 = doc.getTextWidth(part1);
    doc.setTextColor(part2Rgb[0], part2Rgb[1], part2Rgb[2]);
    doc.text(part2, 40 + w1, y);
    doc.setTextColor(0, 0, 0);
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(85);
  firm.addressLines.forEach((line, i) => {
    doc.text(line, 40, y + 14 + i * 11);
  });

  doc.setFontSize(10);
  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.text("QUOTATION", pageWidth - 40, y, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`No: ${quoteNo()}`, pageWidth - 40, y + 14, { align: "right" });
  doc.text(`Date: ${todayStr()}`, pageWidth - 40, y + 26, { align: "right" });

  y += 70;
  doc.setDrawColor(0);
  doc.setLineWidth(1);
  doc.line(40, y, pageWidth - 40, y);
  y += 16;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("CUSTOMER", 40, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Company: ${customer.company}`, 40, y + 14);
  y += 36;

  let pdfSub5 = 0, pdfGst5 = 0, pdfSub18 = 0, pdfGst18 = 0;
  autoTable(doc, {
    startY: y,
    head: [["#", "Model", "Description", "HSN Code", "Brand", "Qty", "Unit Price", "Disc %", "Disc. Price", "GST %", "GST ₹", "Total incl. GST"]],
    body: items.map((l, i) => {
      const pct = effectiveDiscountPct(l, discounts);
      const lineTotal = l.price * l.qty * (1 - pct / 100);
      const gstPct = gstRateFor(l.brand, l.model_no);
      const gstAmt = lineTotal * (gstPct / 100);
      const totalIncl = lineTotal + gstAmt;
      if (gstPct === 5) { pdfSub5 += lineTotal; pdfGst5 += gstAmt; }
      else { pdfSub18 += lineTotal; pdfGst18 += gstAmt; }
      return [
        String(i + 1),
        l.model_no,
        l.description,
        l.hsn_code || "-",
        l.brand,
        String(l.qty),
        formatINR(l.price),
        `${pct}%`,
        formatINR(lineTotal),
        `${gstPct}%`,
        formatINR(gstAmt),
        formatINR(totalIncl),
      ];
    }),
    styles: { fontSize: 7, cellPadding: 3 },
    headStyles: { fillColor: accentRgb, textColor: 255, fontSize: 7 },
    columnStyles: {
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "right" },
      8: { halign: "right" },
      9: { halign: "right" },
      10: { halign: "right" },
      11: { halign: "right" },
    },
    margin: { left: 40, right: 40 },
  });

  // @ts-ignore
  let endY = (doc as any).lastAutoTable.finalY + 16;
  const rightX = pageWidth - 40;
  const totalGstPdf = pdfGst5 + pdfGst18;
  const grandTotalIncl = grandTotal + totalGstPdf;
  const mixedPdf = pdfSub5 > 0 && pdfSub18 > 0;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(0);
  doc.text(`Subtotal (before GST): ${formatINR(grandTotal)}`, rightX, endY, { align: "right" });
  endY += 14;
  if (mixedPdf) {
    doc.setFontSize(9);
    doc.setTextColor(85);
    doc.text(`5% GST on ${formatINR(pdfSub5)}: ${formatINR(pdfGst5)}`, rightX, endY, { align: "right" });
    endY += 12;
    doc.text(`18% GST on ${formatINR(pdfSub18)}: ${formatINR(pdfGst18)}`, rightX, endY, { align: "right" });
    endY += 12;
    doc.setFontSize(10);
    doc.setTextColor(0);
  }
  doc.text(`Total GST: ${formatINR(totalGstPdf)}`, rightX, endY, { align: "right" });
  endY += 14;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`Grand Total (incl. GST): ${formatINR(grandTotalIncl)}`, rightX, endY, { align: "right" });
  endY += 14;

  const grossTotalPdf = items.reduce((s, l) => s + l.price * l.qty, 0);
  const totalSavedPdf = grossTotalPdf - grandTotal;
  if (totalSavedPdf > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(savedRgb[0], savedRgb[1], savedRgb[2]);
    doc.text(`You saved ${formatINR(totalSavedPdf)} on this order.`, rightX, endY, { align: "right" });
    doc.setTextColor(0);
    endY += 16;
  }

  endY += 30;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(85);
  doc.text(firm.name, 40, endY);
  firm.addressLines.forEach((line, i) => doc.text(line, 40, endY + 12 + i * 11));
  doc.text(`${firm.phone} · ${firm.email}`, 40, endY + 12 + firm.addressLines.length * 11 + 4);

  // jsPDF returns "data:application/pdf;base64,XXXX" — strip prefix
  const dataUri = doc.output("datauristring");
  return dataUri.split(",")[1] || "";
}
