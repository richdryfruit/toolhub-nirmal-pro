import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getStaffMode, useStaffMode } from "@/lib/staffMode";
import { Loader2, PackageCheck, Truck, ArrowLeft, FileDown, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

type DispatchStatus = "Quoted" | "Follow-up Due" | "Converted" | "Packing" | "Dispatched" | "Lost";

interface SnapshotItem {
  brand: string;
  model_no: string;
  description: string;
  hsn_code: string | null;
  qty: number;
  source?: "custom";
}
interface Snapshot {
  firm: string;
  company_name: string;
  created_at: string;
  items: SnapshotItem[];
}

type PublicDispatchStatus = "Dispatched" | "In Transit" | "Delivered";

interface Row {
  id: string;
  company_name: string;
  firm: string;
  created_at: string;
  status: DispatchStatus;
  quotation_snapshot: Snapshot | null;
  delivery_address: string | null;
  packed_items: Record<string, boolean> | null;
  dispatched_at: string | null;
  tracking_token: string | null;
  recipient_email: string | null;
  recipient_phone: string | null;
  tracking_notes: string | null;
  dispatch_status: PublicDispatchStatus | null;
}

function makeTrackingToken(): string {
  const raw = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "").toUpperCase();
  return raw.slice(0, 10);
}

const TRACK_BASE = "https://nirmalenterprises.net/track";

export const Route = createFileRoute("/dispatch")({
  head: () => ({
    meta: [
      { title: "Dispatch — Staff" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  beforeLoad: () => {
    if (typeof window !== "undefined" && !getStaffMode()) {
      throw redirect({ to: "/" });
    }
  },
  component: DispatchPage,
});

function fmtDate(s: string) {
  const d = new Date(s);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function statusPill(s: DispatchStatus) {
  if (s === "Converted") return "bg-emerald-500/15 text-emerald-300 border-emerald-500/40";
  if (s === "Packing") return "bg-amber-500/15 text-amber-300 border-amber-500/40";
  if (s === "Dispatched") return "bg-sky-500/15 text-sky-300 border-sky-500/40";
  return "bg-muted text-muted-foreground border-border";
}

function DispatchPage() {
  const staff = useStaffMode();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!staff) navigate({ to: "/" });
  }, [staff, navigate]);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("quote_history")
      .select("id,company_name,firm,created_at,status,quotation_snapshot,delivery_address,packed_items,dispatched_at,tracking_token,recipient_email,recipient_phone,tracking_notes,dispatch_status")
      .in("status", ["Converted", "Packing", "Dispatched"])
      .order("created_at", { ascending: false })
      .limit(300);
    if (!error && data) setRows(data as unknown as Row[]);
    setLoading(false);
  }, []);

  useEffect(() => { if (staff) load(); }, [staff, load]);

  const startPacking = async (r: Row) => {
    if (r.status !== "Packing") {
      const { error } = await supabase
        .from("quote_history")
        .update({ status: "Packing", status_manually_set: true } as never)
        .eq("id", r.id);
      if (error) { console.error("[dispatch] startPacking update failed:", error); toast.error(`Could not update status: ${error.message}`); return; }
      setRows((prev) => prev.map((x) => x.id === r.id ? { ...x, status: "Packing" } : x));
    }
    setActiveId(r.id);
  };

  const active = useMemo(() => rows.find((r) => r.id === activeId) || null, [rows, activeId]);

  if (active) {
    return (
      <PackingDetail
        row={active}
        onBack={() => setActiveId(null)}
        onUpdated={(patch) => {
          setRows((prev) => prev.map((x) => x.id === active.id ? { ...x, ...patch } : x));
        }}
      />
    );
  }

  const buckets = {
    Converted: rows.filter((r) => r.status === "Converted"),
    Packing: rows.filter((r) => r.status === "Packing"),
    Dispatched: rows.filter((r) => r.status === "Dispatched"),
  };

  return (
    <div className="ne-container py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-primary mb-1">Staff · Fulfillment</div>
          <h1 className="font-display text-3xl font-bold">Dispatch Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Orders ready to pack & ship. Start packing to verify line items and generate a Delivery Challan.
          </p>
        </div>
        <button
          onClick={load}
          className="text-xs font-semibold uppercase tracking-wider px-3 py-2 border hairline-strong hover:border-primary"
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="animate-spin mr-2" size={18} /> Loading orders…
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {(["Converted", "Packing", "Dispatched"] as const).map((bucket) => (
            <div key={bucket} className="border hairline-strong bg-surface/40">
              <div className="px-4 py-3 border-b hairline flex items-center justify-between">
                <div className="font-semibold text-sm uppercase tracking-wider">{bucket}</div>
                <div className="text-xs text-muted-foreground">{buckets[bucket].length}</div>
              </div>
              <div className="divide-y divide-border/50 max-h-[70vh] overflow-y-auto">
                {buckets[bucket].length === 0 && (
                  <div className="px-4 py-6 text-xs text-muted-foreground">No orders.</div>
                )}
                {buckets[bucket].map((r) => {
                  const items = r.quotation_snapshot?.items ?? [];
                  const total = items.reduce((s, it) => s + (Number(it.qty) || 0), 0);
                  return (
                    <div key={r.id} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{r.company_name}</div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">
                            {r.firm?.toUpperCase()} · {fmtDate(r.created_at)} · {items.length} SKUs · {total} units
                          </div>
                          <span className={`inline-flex mt-2 items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border ${statusPill(r.status)}`}>
                            {r.status}
                          </span>
                        </div>
                        <button
                          onClick={() => startPacking(r)}
                          className="shrink-0 inline-flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider hover:bg-primary/90"
                        >
                          {r.status === "Dispatched" ? <><Truck size={12} /> View DC</> :
                            r.status === "Packing" ? <><PackageCheck size={12} /> Resume</> :
                            <><PackageCheck size={12} /> Start Packing</>}
                        </button>
                      </div>
                      {r.status === "Dispatched" && r.tracking_token && (
                        <div className="mt-2 flex items-center gap-2">
                          <DispatchStatusSelect
                            value={(r.dispatch_status ?? "Dispatched") as PublicDispatchStatus}
                            onChange={async (next) => {
                              const prev = r.dispatch_status;
                              setRows((rows) => rows.map((x) => x.id === r.id ? { ...x, dispatch_status: next } : x));
                              const { error } = await supabase
                                .from("quote_history")
                                .update({ dispatch_status: next } as never)
                                .eq("id", r.id);
                              if (error) {
                                console.error("[dispatch] status update failed:", error);
                                toast.error(`Could not update status: ${error.message}`);
                                setRows((rows) => rows.map((x) => x.id === r.id ? { ...x, dispatch_status: prev } : x));
                              } else {
                                toast.success(`Marked as ${next}`);
                              }
                            }}
                          />
                          {r.dispatch_status === "Delivered" && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">🏠 Delivered</span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PackingDetail({
  row,
  onBack,
  onUpdated,
}: {
  row: Row;
  onBack: () => void;
  onUpdated: (patch: Partial<Row>) => void;
}) {
  const items = row.quotation_snapshot?.items ?? [];
  const [checks, setChecks] = useState<Record<string, boolean>>(() => row.packed_items ?? {});
  const [address, setAddress] = useState<string>(row.delivery_address ?? "");
  const [saving, setSaving] = useState(false);
  const [showDispatchForm, setShowDispatchForm] = useState(false);
  const [email, setEmail] = useState<string>(row.recipient_email ?? "");
  const [phone, setPhone] = useState<string>(row.recipient_phone ?? "");
  const [note, setNote] = useState<string>(row.tracking_notes ?? "");

  const keyFor = (idx: number, it: SnapshotItem) => `${idx}:${it.model_no}`;
  const allChecked = items.length > 0 && items.every((it, i) => checks[keyFor(i, it)]);
  const checkedCount = items.filter((it, i) => checks[keyFor(i, it)]).length;
  const isDispatched = row.status === "Dispatched";

  const persistDraft = useCallback(async (patch: { packed_items?: Record<string, boolean>; delivery_address?: string }) => {
    await supabase.from("quote_history").update(patch as never).eq("id", row.id);
  }, [row.id]);

  const toggle = (k: string) => {
    if (isDispatched) return;
    setChecks((prev) => {
      const next = { ...prev, [k]: !prev[k] };
      void persistDraft({ packed_items: next });
      return next;
    });
  };

  const saveAddress = () => {
    void persistDraft({ delivery_address: address });
    onUpdated({ delivery_address: address });
    toast.success("Delivery address saved");
  };

  const openDispatchForm = () => {
    if (!allChecked) return;
    if (!address.trim()) { toast.error("Enter a delivery address first."); return; }
    setShowDispatchForm(true);
  };

  const confirmDispatch = async () => {
    const cleanEmail = email.trim();
    const cleanPhone = phone.replace(/\D/g, "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) { toast.error("Enter a valid recipient email."); return; }
    if (cleanPhone.length !== 10) { toast.error("Phone must be 10 digits."); return; }

    setSaving(true);
    const token = makeTrackingToken();
    const dispatchedAtISO = new Date().toISOString();
    const { error } = await supabase
      .from("quote_history")
      .update({
        status: "Dispatched",
        status_manually_set: true,
        dispatched_at: dispatchedAtISO,
        delivery_address: address,
        packed_items: checks,
        tracking_token: token,
        recipient_email: cleanEmail,
        recipient_phone: cleanPhone,
        tracking_notes: note.trim() || null,
        dispatch_status: "Dispatched",
      } as never)
      .eq("id", row.id);
    setSaving(false);
    if (error) {
      console.error("[dispatch] confirmDispatch update failed:", error);
      toast.error(`Could not mark as dispatched: ${error.message}`);
      return;
    }

    const trackUrl = `${TRACK_BASE}/${token}`;
    const noteLine = note.trim() ? `\n${note.trim()}\n` : "";
    const waText =
      `Hello from Nirmal Enterprises! 📦\n\nYour order has been dispatched.\n\nTrack it here: ${trackUrl}\n${noteLine}\nThank you!\nNirmal Enterprises`;
    const emailSubject = "Your Order from Nirmal Enterprises has been Dispatched";
    const emailBody =
      `Dear Customer,\n\nYour order has been dispatched.\n\nTrack your order: ${trackUrl}\n${note.trim() ? `\nNote: ${note.trim()}\n` : ""}\nQueries: nirmal.ent@gmail.com\n\nNirmal Enterprises`;

    try { await navigator.clipboard.writeText(trackUrl); } catch { /* clipboard denied */ }
    window.open(`https://wa.me/91${cleanPhone}?text=${encodeURIComponent(waText)}`, "_blank");
    window.open(`mailto:${cleanEmail}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`, "_blank");

    onUpdated({
      status: "Dispatched",
      dispatched_at: dispatchedAtISO,
      delivery_address: address,
      packed_items: checks,
      tracking_token: token,
      recipient_email: cleanEmail,
      recipient_phone: cleanPhone,
      tracking_notes: note.trim() || null,
      dispatch_status: "Dispatched",
    });
    setShowDispatchForm(false);
    toast.success("Order dispatched! Tracking link copied. WhatsApp and email opened.");
    generateDeliveryChallan({ ...row, status: "Dispatched", delivery_address: address }, items);
  };

  return (
    <div className="ne-container py-8">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft size={14} /> Back to Dispatch
      </button>

      <div className="mb-6 flex items-start justify-between gap-6 flex-wrap">
        <div>
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-primary mb-1">Packing Slip</div>
          <h1 className="font-display text-3xl font-bold">{row.company_name}</h1>
          <div className="text-xs text-muted-foreground mt-1">
            {row.firm?.toUpperCase()} · Created {fmtDate(row.created_at)} · {items.length} line items
          </div>
        </div>
        <span className={`inline-flex items-center px-3 py-1 text-xs font-semibold uppercase tracking-wider border ${statusPill(row.status)}`}>
          {row.status}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 border hairline-strong bg-surface/40">
          <div className="px-4 py-3 border-b hairline flex items-center justify-between">
            <div className="font-semibold text-sm uppercase tracking-wider">Line Items Checklist</div>
            <div className="text-xs text-muted-foreground">{checkedCount} / {items.length} packed</div>
          </div>
          <div className="divide-y divide-border/50">
            {items.length === 0 && (
              <div className="px-4 py-6 text-xs text-muted-foreground">No line items in this quote.</div>
            )}
            {items.map((it, i) => {
              const k = keyFor(i, it);
              const checked = !!checks[k];
              return (
                <label key={k} className={`flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 ${checked ? "opacity-70" : ""}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isDispatched}
                    onChange={() => toggle(k)}
                    className="mt-1 h-5 w-5 accent-primary cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm font-medium ${checked ? "line-through text-muted-foreground" : ""}`}>
                      {it.description}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {it.brand} · {it.model_no || "—"} {it.hsn_code ? `· HSN ${it.hsn_code}` : ""}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-sm font-semibold">× {it.qty}</div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          <div className="border hairline-strong bg-surface/40 p-4">
            <label className="block text-xs font-semibold uppercase tracking-wider mb-2">
              Delivery Address / Job Site
            </label>
            <textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              onBlur={saveAddress}
              disabled={isDispatched}
              rows={6}
              placeholder="Enter exact drop-off location, site contact, landmarks…"
              className="w-full bg-background border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary"
            />
          </div>

          {!isDispatched ? (
            <button
              onClick={openDispatchForm}
              disabled={!allChecked || saving || !address.trim()}
              className="w-full inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 text-sm font-semibold uppercase tracking-wider hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {saving ? <Loader2 className="animate-spin" size={16} /> : <Truck size={16} />}
              Mark as Dispatched
            </button>
          ) : (
            <button
              onClick={() => generateDeliveryChallan(row, items)}
              className="w-full inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 text-sm font-semibold uppercase tracking-wider hover:bg-primary/90"
            >
              <FileDown size={16} /> Download Delivery Challan
            </button>
          )}

          {!allChecked && !isDispatched && (
            <p className="text-[11px] text-amber-400/80">
              All {items.length} items must be packed before dispatching.
            </p>
          )}
          {isDispatched && (
            <div className="space-y-2">
              <div className="border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 px-3 py-2 text-xs inline-flex items-center gap-2">
                <CheckCircle2 size={14} /> Dispatched {row.dispatched_at ? fmtDate(row.dispatched_at) : ""}
              </div>
              {row.tracking_token && (
                <div className="border hairline-strong bg-background/40 p-3 text-[11px] space-y-1">
                  <div className="uppercase tracking-wider text-muted-foreground">Tracking link</div>
                  <a
                    href={`${TRACK_BASE}/${row.tracking_token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-primary break-all hover:underline"
                  >
                    {TRACK_BASE}/{row.tracking_token}
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showDispatchForm && (
        <DispatchConfirmModal
          email={email}
          phone={phone}
          note={note}
          onEmail={setEmail}
          onPhone={setPhone}
          onNote={setNote}
          onCancel={() => setShowDispatchForm(false)}
          onConfirm={confirmDispatch}
          saving={saving}
        />
      )}
    </div>
  );
}

function generateDeliveryChallan(row: Row, items: SnapshotItem[]) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const M = 40;
  let y = M;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("DELIVERY CHALLAN", W / 2, y, { align: "center" });
  y += 8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("(Non-priced warehouse dispatch document)", W / 2, y + 8, { align: "center" });
  y += 24;

  doc.setDrawColor(0); doc.setLineWidth(0.5);
  doc.line(M, y, W - M, y); y += 14;

  doc.setFontSize(11); doc.setFont("helvetica", "bold");
  doc.text("Nirmal Enterprises", M, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text(`DC No: DC-${row.id.slice(0, 8).toUpperCase()}`, W - M, y, { align: "right" });
  y += 12;
  doc.text("Authorised Distributor — Tools & Industrial Supplies", M, y);
  doc.text(`Date: ${fmtDate(row.dispatched_at || new Date().toISOString())}`, W - M, y, { align: "right" });
  y += 18;

  doc.setFont("helvetica", "bold"); doc.text("Consignee / Client:", M, y); y += 12;
  doc.setFont("helvetica", "normal");
  doc.text(row.company_name, M, y); y += 14;

  doc.setFont("helvetica", "bold"); doc.text("Delivery Address / Job Site:", M, y); y += 12;
  doc.setFont("helvetica", "normal");
  const addr = (row.delivery_address || "—").split("\n");
  for (const line of addr) {
    const wrapped = doc.splitTextToSize(line, W - 2 * M);
    for (const w of wrapped) { doc.text(w, M, y); y += 12; }
  }
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [["#", "Description", "Brand", "Model No", "HSN", "Qty"]],
    body: items.map((it, i) => [
      String(i + 1),
      it.description || "",
      it.brand || "",
      it.model_no || "",
      it.hsn_code || "",
      String(it.qty),
    ]),
    styles: { fontSize: 9, cellPadding: 4 },
    headStyles: { fillColor: [30, 30, 30], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 24, halign: "right" },
      5: { cellWidth: 40, halign: "right" },
    },
  });

  // @ts-expect-error jspdf-autotable adds lastAutoTable
  const endY: number = doc.lastAutoTable?.finalY ?? y + 200;
  let ny = endY + 28;
  if (ny > doc.internal.pageSize.getHeight() - 100) { doc.addPage(); ny = M; }

  doc.setFontSize(9); doc.setFont("helvetica", "italic");
  doc.text("Goods received in good condition and full quantity as listed above.", M, ny);
  ny += 40;

  doc.setFont("helvetica", "normal");
  doc.line(M, ny, M + 220, ny);
  doc.text("Receiver's Signature / Stamp", M, ny + 12);

  doc.line(W - M - 220, ny, W - M, ny);
  doc.text("For Nirmal Enterprises (Authorised Signatory)", W - M - 220, ny + 12);

  doc.save(`DeliveryChallan_${row.company_name.replace(/[^a-z0-9]+/gi, "_")}_${fmtDate(row.dispatched_at || new Date().toISOString())}.pdf`);
}

function DispatchStatusSelect({
  value,
  onChange,
}: {
  value: PublicDispatchStatus;
  onChange: (next: PublicDispatchStatus) => void | Promise<void>;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as PublicDispatchStatus)}
      className="bg-background border hairline-strong text-[11px] px-2 py-1 focus:outline-none focus:border-primary"
    >
      <option value="Dispatched">Dispatched</option>
      <option value="In Transit">In Transit</option>
      <option value="Delivered">Delivered</option>
    </select>
  );
}

function DispatchConfirmModal({
  email,
  phone,
  note,
  onEmail,
  onPhone,
  onNote,
  onCancel,
  onConfirm,
  saving,
}: {
  email: string;
  phone: string;
  note: string;
  onEmail: (v: string) => void;
  onPhone: (v: string) => void;
  onNote: (v: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
  saving: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onCancel}>
      <div className="w-full max-w-md bg-background border hairline-strong p-6" onClick={(e) => e.stopPropagation()}>
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-primary mb-1">Confirm Dispatch</div>
        <h2 className="font-display text-2xl font-bold mb-4">Send tracking to customer</h2>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">Recipient Email *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => onEmail(e.target.value)}
              placeholder="customer@example.com"
              className="w-full bg-background border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">Recipient Phone * (10 digits)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => onPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="9876543210"
              maxLength={10}
              className="w-full bg-background border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1">Message for customer (optional)</label>
            <textarea
              value={note}
              onChange={(e) => onNote(e.target.value)}
              rows={3}
              placeholder="Expected delivery: 2-3 days"
              className="w-full bg-background border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 mt-6">
          <button
            onClick={onCancel}
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold uppercase tracking-wider border hairline-strong hover:border-primary"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={saving}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 disabled:opacity-40"
          >
            {saving ? <Loader2 className="animate-spin" size={14} /> : <Truck size={14} />}
            Confirm Dispatch
          </button>
        </div>
      </div>
    </div>
  );
}
