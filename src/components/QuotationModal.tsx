import { useEffect, useMemo, useState } from "react";
import { X, Search, Trash2, Phone, MessageCircle, Mail, FileText, ArrowRight } from "lucide-react";
import { useDebounced } from "@/hooks/useDebounced";
import {
  searchTapariaProducts,
  formatINR,
  type TapariaProduct,
} from "@/lib/taparia";

interface Props {
  open: boolean;
  onClose: () => void;
}

interface LineItem {
  id: string;
  model_no: string;
  description: string;
  price: number;
  qty: number;
}

interface Customer {
  name: string;
  company: string;
  email: string;
  phone: string;
}

const COMPANY_PHONE = "+91 93733 33331";
const COMPANY_PHONE_TEL = "+919373333331";
const COMPANY_PHONE_2 = "+91 9834775529";
const COMPANY_PHONE_2_TEL = "+919834775529";
const COMPANY_EMAIL_INTERNAL = "nirmal.ent@gmail.com";
const COMPANY_WA = "919373333331";

const REDUCED_GST_MODELS = new Set(["GGL20C", "GGL30C", "GGL45C", "GGL45E", "GGL45F"]);

function gstRateForModel(model: string): { cgst: number; sgst: number } {
  const isReduced = REDUCED_GST_MODELS.has(model.trim().toUpperCase());
  return isReduced ? { cgst: 2.5, sgst: 2.5 } : { cgst: 9, sgst: 9 };
}

function computeTotals(items: LineItem[]) {
  let subtotal = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  for (const l of items) {
    const lineTotal = l.price * l.qty;
    const { cgst, sgst } = gstRateForModel(l.model_no);
    subtotal += lineTotal;
    totalCgst += (lineTotal * cgst) / 100;
    totalSgst += (lineTotal * sgst) / 100;
  }
  const totalGst = totalCgst + totalSgst;
  return {
    subtotal,
    totalCgst,
    totalSgst,
    totalGst,
    grandTotal: subtotal + totalGst,
  };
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

export default function QuotationModal({ open, onClose }: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [customer, setCustomer] = useState<Customer>({
    name: "",
    company: "",
    email: "",
    phone: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [items, setItems] = useState<LineItem[]>([]);

  const [query, setQuery] = useState("");
  const debounced = useDebounced(query, 300);
  const [results, setResults] = useState<TapariaProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Lock body scroll
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Reset on close
  useEffect(() => {
    if (!open) {
      setStep(1);
      setQuery("");
      setResults([]);
      setErrors({});
      setToast(null);
    }
  }, [open]);

  // Live search inside modal
  useEffect(() => {
    let cancelled = false;
    const q = debounced.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    searchTapariaProducts(q, 20).then((res) => {
      if (cancelled) return;
      setResults(res);
      setSearching(false);
    });
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const totals = useMemo(() => computeTotals(items), [items]);
  const { subtotal, totalCgst, totalSgst, totalGst, grandTotal } = totals;

  if (!open) return null;

  const validateStep1 = () => {
    const e: Record<string, string> = {};
    if (!customer.name.trim() || customer.name.trim().length < 2) e.name = "Required";
    if (!customer.company.trim()) e.company = "Required";
    if (!/^\S+@\S+\.\S+$/.test(customer.email.trim())) e.email = "Invalid email";
    if (customer.phone.trim().length < 7) e.phone = "Invalid phone";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const addItem = (p: TapariaProduct) => {
    if (p.price == null) return;
    setItems((prev) => {
      const found = prev.find((x) => x.model_no === p.model_no);
      if (found) {
        return prev.map((x) =>
          x.model_no === p.model_no ? { ...x, qty: x.qty + 1 } : x,
        );
      }
      return [
        ...prev,
        {
          id: newId(),
          model_no: p.model_no,
          description: p.description,
          price: Number(p.price),
          qty: 1,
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

  const buildEmailBody = () => {
    const lines = items.map((l, i) => {
      const lineTotal = l.price * l.qty;
      const { cgst, sgst } = gstRateForModel(l.model_no);
      const gstAmt = (lineTotal * (cgst + sgst)) / 100;
      return `${i + 1}. ${l.model_no} — ${l.description}\n   Qty: ${l.qty} × ${formatINR(l.price)} = ${formatINR(lineTotal)} | GST ${cgst + sgst}% (CGST ${cgst}% + SGST ${sgst}%) = ${formatINR(gstAmt)} | With GST: ${formatINR(lineTotal + gstAmt)}`;
    });
    return [
      `Quotation Request — ${quoteNo()}`,
      `Date: ${todayStr()}`,
      "",
      `Name: ${customer.name}`,
      `Company: ${customer.company}`,
      `Email: ${customer.email}`,
      `Phone: ${customer.phone}`,
      "",
      "Items:",
      ...lines,
      "",
      `Subtotal (before GST): ${formatINR(subtotal)}`,
      `Total CGST: ${formatINR(totalCgst)}`,
      `Total SGST: ${formatINR(totalSgst)}`,
      `Grand Total (incl. GST): ${formatINR(grandTotal)}`,
      "",
      "(Generated by Nirmal Enterprises quotation tool)",
    ].join("\n");
  };

  const handleGenerate = () => {
    if (items.length === 0) {
      setToast("Add at least one product to your order.");
      return;
    }
    // Trigger print of a hidden styled quotation div
    printQuotation({ customer, items, totals });

    // Open mail composer with both recipients pre-filled
    const subject = encodeURIComponent(`Quotation Request — ${customer.company || customer.name}`);
    const body = encodeURIComponent(
      `${buildEmailBody()}\n\nNote: A printable PDF of this quotation has been generated. Please attach the saved PDF to this email before sending.`,
    );
    const to = `${COMPANY_EMAIL_INTERNAL},${customer.email}`;
    window.location.href = `mailto:${to}?subject=${subject}&body=${body}`;
    setToast("Quotation PDF generated. Your email app is opening — attach the saved PDF and send.");
  };

  const waLink = `https://wa.me/${COMPANY_WA}?text=${encodeURIComponent("Hi, I'd like a manual quotation from Nirmal Enterprises")}`;
  const mailtoManual = `mailto:${COMPANY_EMAIL_INTERNAL}?subject=${encodeURIComponent("Manual Quotation Request")}&body=${encodeURIComponent("Hi, I'd like a manual quotation. Please reach out to me with details.")}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Get a quotation"
      className="fixed inset-0 z-[100] flex items-stretch sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl bg-background border hairline-strong shadow-card max-h-[100vh] sm:max-h-[92vh] flex flex-col">
        <header className="flex items-center justify-between border-b hairline px-5 sm:px-6 py-4 shrink-0">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary">
              Trade Desk · Step {step} of 2
            </div>
            <div className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide">
              {step === 1 ? "Your Details" : "Build Your Quotation"}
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
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Name"
                value={customer.name}
                onChange={(v) => setCustomer({ ...customer, name: v })}
                error={errors.name}
              />
              <Field
                label="Company"
                value={customer.company}
                onChange={(v) => setCustomer({ ...customer, company: v })}
                error={errors.company}
              />
              <Field
                label="Email"
                type="email"
                value={customer.email}
                onChange={(v) => setCustomer({ ...customer, email: v })}
                error={errors.email}
              />
              <Field
                label="Phone"
                type="tel"
                value={customer.phone}
                onChange={(v) => setCustomer({ ...customer, phone: v })}
                error={errors.phone}
              />
              <p className="sm:col-span-2 text-xs text-muted-foreground">
                We use these details only to prepare and send your quotation.
              </p>
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="relative mb-4">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Taparia products by model or description…"
                  className="w-full bg-surface border hairline-strong pl-10 pr-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                />
              </div>

              {query.trim().length >= 2 && (
                <div className="border hairline-strong bg-surface mb-6 max-h-64 overflow-y-auto">
                  {searching ? (
                    <div className="px-4 py-3 text-xs text-muted-foreground">Searching…</div>
                  ) : results.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-muted-foreground">No matches.</div>
                  ) : (
                    <ul className="divide-y hairline">
                      {results.map((r) => (
                        <li
                          key={r.id}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-background/40 cursor-pointer"
                          onClick={() => addItem(r)}
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-xs">{r.model_no}</div>
                            <div className="text-sm truncate">{r.description}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-sm font-semibold tabular-nums">
                              {formatINR(r.price)}
                            </div>
                            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
                              + Add
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {items.length === 0 ? (
                <div className="border hairline py-10 text-center text-muted-foreground text-sm">
                  Search above and click a product to add it to your quotation.
                </div>
              ) : (
                <div className="border hairline-strong">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[760px]">
                      <thead>
                        <tr className="bg-surface font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                          <th className="text-left px-3 py-2.5">Model</th>
                          <th className="text-left px-3 py-2.5">Description</th>
                          <th className="text-right px-3 py-2.5">Price</th>
                          <th className="text-right px-3 py-2.5">Qty</th>
                          <th className="text-right px-3 py-2.5">Line Total</th>
                          <th className="text-right px-3 py-2.5">CGST %</th>
                          <th className="text-right px-3 py-2.5">SGST %</th>
                          <th className="text-right px-3 py-2.5">GST ₹</th>
                          <th className="text-right px-3 py-2.5">Total + GST</th>
                          <th className="px-2 py-2.5"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((l) => {
                          const lineTotal = l.price * l.qty;
                          const { cgst, sgst } = gstRateForModel(l.model_no);
                          const gstAmt = (lineTotal * (cgst + sgst)) / 100;
                          return (
                            <tr key={l.id} className="border-t hairline">
                              <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">{l.model_no}</td>
                              <td className="px-3 py-2.5 max-w-[220px] truncate">{l.description}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{formatINR(l.price)}</td>
                              <td className="px-3 py-2.5 text-right">
                                <input
                                  type="number"
                                  min={1}
                                  value={l.qty}
                                  onChange={(e) => updateQty(l.id, Number(e.target.value))}
                                  className="w-16 bg-background border hairline-strong px-2 py-1 text-right text-sm focus:outline-none focus:border-primary"
                                  aria-label={`Quantity for ${l.model_no}`}
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{formatINR(lineTotal)}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums">{cgst}%</td>
                              <td className="px-3 py-2.5 text-right tabular-nums">{sgst}%</td>
                              <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{formatINR(gstAmt)}</td>
                              <td className="px-3 py-2.5 text-right tabular-nums font-semibold whitespace-nowrap">{formatINR(lineTotal + gstAmt)}</td>
                              <td className="px-2 py-2.5 text-right">
                                <button
                                  onClick={() => removeItem(l.id)}
                                  aria-label="Remove"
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
                  <div className="border-t hairline bg-surface px-4 py-3 grid gap-1.5 text-sm">
                    <SummaryRow label="Subtotal (before GST)" value={formatINR(subtotal)} />
                    <SummaryRow label="Total CGST" value={formatINR(totalCgst)} />
                    <SummaryRow label="Total SGST" value={formatINR(totalSgst)} />
                    <div className="flex items-center justify-between pt-2 border-t hairline">
                      <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                        Grand Total (incl. GST)
                      </span>
                      <span className="font-display text-xl font-bold tabular-nums">
                        {formatINR(grandTotal)}
                      </span>
                    </div>
                  </div>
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
                Cancel
              </button>
              <button
                onClick={() => {
                  if (validateStep1()) setStep(2);
                }}
                className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors"
              >
                Continue <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            <div className="grid gap-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => setStep(1)}
                  className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
                >
                  ← Back
                </button>
                <button
                  onClick={handleGenerate}
                  disabled={items.length === 0}
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-6 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FileText size={14} /> Generate &amp; Email Quotation
                </button>
              </div>

              <div className="border-t hairline pt-3">
                <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground mb-2">
                  Or Request A Manual Quotation
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <a
                    href={`tel:${COMPANY_PHONE_TEL}`}
                    className="inline-flex items-center justify-center gap-2 border hairline-strong px-4 py-2.5 text-xs font-semibold uppercase tracking-wider hover:border-primary hover:text-primary transition-colors"
                  >
                    <Phone size={14} /> Call Us
                  </a>
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center justify-center gap-2 border hairline-strong px-4 py-2.5 text-xs font-semibold uppercase tracking-wider hover:border-primary hover:text-primary transition-colors"
                  >
                    <MessageCircle size={14} /> WhatsApp Us
                  </a>
                  <a
                    href={mailtoManual}
                    className="inline-flex items-center justify-center gap-2 border hairline-strong px-4 py-2.5 text-xs font-semibold uppercase tracking-wider hover:border-primary hover:text-primary transition-colors"
                  >
                    <Mail size={14} /> Email Us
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
  totals,
}: {
  customer: Customer;
  items: LineItem[];
  totals: ReturnType<typeof computeTotals>;
}) {
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) return;
  const { subtotal, totalCgst, totalSgst, grandTotal } = totals;
  const rowsHtml = items
    .map((l, i) => {
      const lineTotal = l.price * l.qty;
      const { cgst, sgst } = gstRateForModel(l.model_no);
      const gstAmt = (lineTotal * (cgst + sgst)) / 100;
      return `
      <tr>
        <td>${i + 1}</td>
        <td class="mono">${escapeHtml(l.model_no)}</td>
        <td>${escapeHtml(l.description)}</td>
        <td class="num">${l.qty}</td>
        <td class="num">${formatINR(l.price)}</td>
        <td class="num">${formatINR(lineTotal)}</td>
        <td class="num">${cgst}%</td>
        <td class="num">${sgst}%</td>
        <td class="num">${formatINR(gstAmt)}</td>
        <td class="num">${formatINR(lineTotal + gstAmt)}</td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Quotation ${quoteNo()}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; color:#1a1a1a; padding:32px; }
  .head { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #1a1a1a; padding-bottom:16px; margin-bottom:24px; }
  .brand { font-weight:800; font-size:22px; letter-spacing:0.04em; text-transform:uppercase; }
  .sub { font-size:11px; letter-spacing:0.2em; text-transform:uppercase; color:#666; margin-top:4px; }
  .meta { text-align:right; font-size:12px; color:#444; }
  .meta strong { display:block; color:#1a1a1a; font-size:13px; }
  .accent { color:#E05A00; }
  h2 { font-size:11px; letter-spacing:0.25em; text-transform:uppercase; color:#666; margin:24px 0 8px; }
  .cust { display:grid; grid-template-columns:1fr 1fr; gap:6px 24px; font-size:13px; }
  .cust div span { color:#666; font-size:11px; text-transform:uppercase; letter-spacing:0.15em; display:block; }
  table { width:100%; border-collapse:collapse; margin-top:8px; font-size:11px; }
  th, td { padding:6px 8px; border-bottom:1px solid #e5e5e5; text-align:left; vertical-align:top; }
  th { background:#f6f6f6; font-size:9.5px; text-transform:uppercase; letter-spacing:0.15em; color:#444; }
  .num { text-align:right; font-variant-numeric: tabular-nums; white-space:nowrap; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size:10.5px; }
  .summary { margin-top:14px; margin-left:auto; width:340px; font-size:12px; }
  .summary div { display:flex; justify-content:space-between; padding:5px 0; border-bottom:1px solid #eee; }
  .summary div.grand { border-bottom:0; border-top:2px solid #1a1a1a; padding-top:10px; margin-top:6px; font-size:14px; font-weight:700; }
  footer { margin-top:32px; padding-top:14px; border-top:1px solid #e5e5e5; font-size:11px; color:#555; line-height:1.6; }
  footer strong { color:#1a1a1a; }
  @media print { body { padding:14mm; } .no-print { display:none; } }
</style>
</head><body>
  <div class="head">
    <div>
      <div class="brand">Nirmal <span class="accent">Enterprises</span></div>
      <div class="sub">Authorised Distributor · Professional Tools</div>
    </div>
    <div class="meta">
      <strong>QUOTATION</strong>
      No: ${quoteNo()}<br/>
      Date: ${todayStr()}
    </div>
  </div>

  <h2>Customer Details</h2>
  <div class="cust">
    <div><span>Name</span>${escapeHtml(customer.name)}</div>
    <div><span>Company</span>${escapeHtml(customer.company)}</div>
    <div><span>Email</span>${escapeHtml(customer.email)}</div>
    <div><span>Phone</span>${escapeHtml(customer.phone)}</div>
  </div>

  <h2>Items</h2>
  <table>
    <thead><tr>
      <th>#</th><th>Model</th><th>Description</th>
      <th class="num">Qty</th><th class="num">Unit Price</th><th class="num">Line Total</th>
      <th class="num">CGST %</th><th class="num">SGST %</th>
      <th class="num">GST ₹</th><th class="num">Total + GST</th>
    </tr></thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="summary">
    <div><span>Subtotal (before GST)</span><span class="num">${formatINR(subtotal)}</span></div>
    <div><span>Total CGST</span><span class="num">${formatINR(totalCgst)}</span></div>
    <div><span>Total SGST</span><span class="num">${formatINR(totalSgst)}</span></div>
    <div class="grand"><span>Grand Total (incl. GST)</span><span class="num">${formatINR(grandTotal)}</span></div>
  </div>

  <footer>
    <strong>Nirmal Enterprises</strong><br/>
    HQ: 30, Kalyan Chambers, Satranjiwala Chowk, 811/2, Kapad Ganj, Raviwar Peth, Pune – 411002<br/>
    Bhosari Branch: Plot No. 133, Shivraj Industrial Premises, F-11, Sector 7 Rd, PCNTDA, MIDC, Bhosari, Pune – 411026<br/>
    ${COMPANY_PHONE} (HQ) · ${COMPANY_PHONE_2} (Bhosari) · nirmal.ent@gmail.com<br/><br/>
    Prices are indicative ex-Pune. GST is included as shown above; freight extra as applicable. Quotation valid for 7 days from issue date.
  </footer>

  <div class="no-print" style="margin-top:24px;text-align:center;">
    <button onclick="window.print()" style="padding:10px 20px;background:#E05A00;color:#fff;border:0;font-size:12px;letter-spacing:0.2em;text-transform:uppercase;cursor:pointer;">Print / Save as PDF</button>
  </div>

  <script>setTimeout(function(){ window.print(); }, 300);<\/script>
</body></html>`;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
