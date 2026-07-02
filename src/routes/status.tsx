import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useStaffMode, getStaffMode, useStaffRole } from "@/lib/staffMode";
import { formatINR } from "@/lib/taparia";
import { openQuoteModal } from "@/lib/quoteModal";
import { requestRestoreLastQuote, printQuotationFromSnapshot } from "@/components/QuotationModal";
import { ChevronDown, ChevronRight, Pencil, Check, Search, AlertTriangle, TrendingUp, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

type Status = "Quoted" | "Follow-up Due" | "Converted" | "Lost";
const STATUSES: Status[] = ["Quoted", "Follow-up Due", "Converted", "Lost"];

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
interface Snapshot {
  firm: string;
  firm_id: "nirmal" | "techno";
  company_name: string;
  created_at: string;
  items: SnapshotItem[];
  taparia_discount: number;
  stanley_discount: number;
  bosch_discount: number;
  kristeel_discount: number;
  multitec_discount?: number;
  de_neers_discount?: number;
  jhalani_discount?: number;
  meco_discount?: number;
  subtotal_before_discount: number;
  subtotal_after_discount: number;
  total_gst: number;
  grand_total_incl_gst: number;
  savings: number;
}

interface Row {
  id: string;
  company_name: string;
  firm: string;
  mode: string;
  created_at: string;
  status: Status;
  status_updated_at: string;
  follow_up_due_at: string | null;
  notes: string | null;
  grand_total: number | null;
  quotation_snapshot: Snapshot | null;
  status_manually_set: boolean;
  tally_synced?: boolean;
  tally_synced_at?: string | null;
}

export const Route = createFileRoute("/status")({
  head: () => ({
    meta: [
      { title: "Quotation Status — Staff" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  beforeLoad: () => {
    if (typeof window !== "undefined" && !getStaffMode()) {
      throw redirect({ to: "/" });
    }
  },
  component: StatusPage,
});

function fmtDate(s: string) {
  const d = new Date(s);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function statusBadge(s: Status) {
  switch (s) {
    case "Quoted":
      return "bg-blue-500/15 text-blue-300 border border-blue-500/40";
    case "Follow-up Due":
      return "bg-amber-500/15 text-amber-300 border border-amber-500/40";
    case "Converted":
      return "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40";
    case "Lost":
      return "bg-red-500/15 text-red-400/80 border border-red-500/30";
  }
}

function StatusPage() {
  const staff = useStaffMode();
  const role = useStaffRole();
  const isBoss = role === "boss";
  const navigate = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"All" | Status>("All");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [bridgeHealth, setBridgeHealth] = useState<{ bridge: boolean; tally: boolean } | null>(null);

  useEffect(() => {
    if (!staff) navigate({ to: "/" });
  }, [staff, navigate]);

  useEffect(() => {
    if (!staff) return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.functions.invoke("push-to-tally", {
          body: { action: "health" },
        });
        if (!cancelled && data) setBridgeHealth({ bridge: !!data.bridge, tally: !!data.tally });
      } catch {
        if (!cancelled) setBridgeHealth({ bridge: false, tally: false });
      }
    })();
    return () => { cancelled = true; };
  }, [staff]);

  const applyAutoRules = useCallback(async () => {
    const now = new Date();
    const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    await supabase
      .from("quote_history")
      .update({ status: "Follow-up Due" })
      .eq("status", "Quoted")
      .eq("status_manually_set", false)
      .lt("created_at", threeDaysAgo);
    await supabase
      .from("quote_history")
      .update({ status: "Lost" })
      .eq("status", "Follow-up Due")
      .eq("status_manually_set", false)
      .lt("status_updated_at", sevenDaysAgo);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    await applyAutoRules();
    const { data, error } = await supabase
      .from("quote_history")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (!error && data) setRows(data as unknown as Row[]);
    setLoading(false);
  }, [applyAutoRules]);

  useEffect(() => {
    if (staff) load();
  }, [staff, load]);

  const updateRow = async (id: string, patch: Partial<Row>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const dbPatch: Record<string, unknown> = { ...patch };
    if (patch.status) dbPatch.status_manually_set = true;
    await supabase.from("quote_history").update(dbPatch as never).eq("id", id);
  };

  const pushToTally = useCallback(async (r: Row): Promise<boolean> => {
    const snap = r.quotation_snapshot;
    if (!snap) {
      toast.error("No snapshot available for this quote.");
      return false;
    }
    const d = new Date(snap.created_at);
    const date = `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
    const items = snap.items.map((it) => {
      const qty = Number(it.qty) || 0;
      const unit = Number(it.unit_price) || 0;
      const disc = Number(it.discount_pct) || 0;
      const gross = qty * unit;
      const line_total = gross * (1 - disc / 100);
      const gst_amount = line_total * ((Number(it.gst_rate) || 0) / 100);
      return {
        model_no: it.model_no,
        description: it.description,
        hsn_code: it.hsn_code ?? "",
        qty,
        unit_price: unit,
        discount_percent: disc,
        line_total: Math.round(line_total * 100) / 100,
        gst_percent: Number(it.gst_rate) || 0,
        gst_amount: Math.round(gst_amount * 100) / 100,
        total_with_gst: Math.round((line_total + gst_amount) * 100) / 100,
        brand: it.brand,
      };
    });
    const totalGst = items.reduce((s, x) => s + x.gst_amount, 0);
    const payload = {
      action: "push",
      quote_id: r.id,
      company_name: snap.company_name,
      date,
      firm: snap.firm,
      items,
      subtotal: snap.subtotal_after_discount,
      total_cgst: Math.round((totalGst / 2) * 100) / 100,
      total_sgst: Math.round((totalGst / 2) * 100) / 100,
      grand_total: snap.grand_total_incl_gst,
    };
    try {
      const { data, error } = await supabase.functions.invoke("push-to-tally", { body: payload });
      if (error) throw new Error(error.message);
      if (!data?.ok) throw new Error(data?.error || "Unknown error from Tally bridge");
      const nowIso = new Date().toISOString();
      await supabase.from("quote_history").update({ tally_synced: true, tally_synced_at: nowIso } as never).eq("id", r.id);
      setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, tally_synced: true, tally_synced_at: nowIso } : x)));
      toast.success("Voucher created in TallyPrime successfully");
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(msg);
      return false;
    }
  }, []);

  const filtered = useMemo(() => {
    const qLower = q.trim().toLowerCase();
    const fromTs = from ? new Date(from).getTime() : 0;
    const toTs = to ? new Date(to).getTime() + 24 * 60 * 60 * 1000 : Infinity;
    return rows.filter((r) => {
      if (filter !== "All" && r.status !== filter) return false;
      if (qLower && !r.company_name.toLowerCase().includes(qLower)) return false;
      const ts = new Date(r.created_at).getTime();
      if (ts < fromTs || ts > toTs) return false;
      return true;
    });
  }, [rows, filter, q, from, to]);

  const stats = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayEnd = todayStart + 24 * 60 * 60 * 1000;
    let totalQuoted = 0;
    let totalConverted = 0;
    let convertedCount = 0;
    let quotedCount = 0;
    let dueToday = 0;
    for (const r of rows) {
      const ts = new Date(r.created_at).getTime();
      if (ts >= monthStart) {
        quotedCount++;
        totalQuoted += r.grand_total ?? 0;
        if (r.status === "Converted") {
          convertedCount++;
          totalConverted += r.grand_total ?? 0;
        }
      }
      if (r.follow_up_due_at) {
        const due = new Date(r.follow_up_due_at).getTime();
        if (due >= todayStart && due < todayEnd && r.status !== "Converted" && r.status !== "Lost") {
          dueToday++;
        }
      }
    }
    const rate = quotedCount > 0 ? Math.round((convertedCount / quotedCount) * 100) : 0;
    return { totalQuoted, totalConverted, rate, dueToday };
  }, [rows]);

  const openInModal = (snap: Snapshot) => {
    try {
      const payload = {
        firm: snap.firm_id,
        customer: { company: snap.company_name },
        items: snap.items.map((it) => ({
          id: Math.random().toString(36).slice(2),
          brand: it.brand,
          model_no: it.model_no,
          description: it.description,
          hsn_code: it.hsn_code,
          price: it.unit_price,
          qty: it.qty,
          source: it.source,
          customDiscount: it.source === "custom" ? it.discount_pct : undefined,
        })),
        discounts: {
          Taparia: snap.taparia_discount,
          Stanley: snap.stanley_discount,
          Bosch: snap.bosch_discount,
          Kristeel: snap.kristeel_discount,
          Multitec: snap.multitec_discount ?? 0,
          "De Neers": snap.de_neers_discount ?? 0,
          Jhalani: snap.jhalani_discount ?? 0,
          Meco: snap.meco_discount ?? 0,
        },
      };
      window.localStorage.setItem("nirmal_last_quote", JSON.stringify(payload));
      requestRestoreLastQuote();
      openQuoteModal();
    } catch (e) {
      console.error(e);
    }
  };

  if (!staff) return null;

  return (
    <div className="ne-container py-8 space-y-6">
      <div>
        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary mb-1">
          Staff Dashboard
        </div>
        <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
          Quotation Status
        </h1>
      </div>
      {bridgeHealth && (!bridgeHealth.bridge || !bridgeHealth.tally) && (
        <div className="flex items-start gap-3 border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100/90">
          <AlertTriangle size={16} className="text-amber-400 mt-0.5 shrink-0" />
          <div>
            {!bridgeHealth.bridge
              ? "Tally bridge is offline — Push to Tally will not work. Make sure the bridge script is running on the office PC."
              : "Bridge is running but TallyPrime is not open. Please open TallyPrime to enable syncing."}
          </div>
        </div>
      )}


      {/* Rules */}
      <div className="grid gap-3 md:grid-cols-2">
        {[
          "Quoted → Follow-up Due: automatically after 3 days if not converted or lost",
          "Follow-up Due → Lost: automatically after 7 more days if not converted",
        ].map((txt) => (
          <div
            key={txt}
            className="flex items-start gap-3 border border-amber-500/30 bg-amber-500/5 p-4"
          >
            <AlertTriangle size={18} className="text-amber-400 mt-0.5 shrink-0" />
            <div className="text-sm text-amber-100/90">{txt}</div>
          </div>
        ))}
      </div>

      {/* Stats */}
      <div className={`grid gap-3 grid-cols-1 ${isBoss ? "sm:grid-cols-2 lg:grid-cols-4" : ""}`}>
        {isBoss && <StatCard label="Quoted This Month" value={formatINR(stats.totalQuoted)} />}
        {isBoss && <StatCard label="Converted This Month" value={formatINR(stats.totalConverted)} accent="emerald" />}
        {isBoss && (
          <StatCard
            label="Conversion Rate"
            value={`${stats.rate}%`}
            accent="blue"
            icon={<TrendingUp size={14} />}
          />
        )}
        <StatCard label="Follow-ups Due Today" value={String(stats.dueToday)} accent="amber" />
      </div>


      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 border hairline-strong bg-surface p-3">
        <div className="flex flex-wrap gap-1">
          {(["All", ...STATUSES] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider border transition-colors ${
                filter === s
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search company…"
              className="pl-7 pr-3 py-1.5 bg-background border hairline-strong text-xs focus:outline-none focus:border-primary w-56"
            />
          </div>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-2 py-1.5 bg-background border hairline-strong text-xs focus:outline-none focus:border-primary"
          />
          <span className="text-muted-foreground text-xs">→</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-2 py-1.5 bg-background border hairline-strong text-xs focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Table (desktop) */}
      <div className="hidden md:block border hairline-strong overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface text-muted-foreground">
            <tr className="text-left">
              <Th className="w-8"></Th>
              <Th>Company</Th>
              <Th>Firm</Th>
              <Th>Date</Th>
              <Th className="text-right">Value</Th>
              <Th>Status</Th>
              <Th>Notes</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8} className="p-8 text-center text-muted-foreground text-xs uppercase tracking-wider">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="p-8 text-center text-muted-foreground text-xs uppercase tracking-wider">
                  No quotations
                </td>
              </tr>
            )}
            {filtered.map((r) => {
              const isExp = expanded === r.id;
              const isEdit = editing === r.id;
              const muted = r.status === "Converted" || r.status === "Lost";
              return (
                <RowGroup
                  key={r.id}
                  r={r}
                  isExp={isExp}
                  isEdit={isEdit}
                  muted={muted}
                  onToggle={() => setExpanded(isExp ? null : r.id)}
                  onEdit={() => setEditing(isEdit ? null : r.id)}
                  onUpdate={(p) => updateRow(r.id, p)}
                  onOpenInModal={openInModal}
                  onPushToTally={pushToTally}
                />
              );
            })}

          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {filtered.map((r) => (
          <MobileCard
            key={r.id}
            r={r}
            onUpdate={(p) => updateRow(r.id, p)}
            onOpenInModal={openInModal}
            onPushToTally={pushToTally}
          />

        ))}
      </div>
    </div>
  );
}

function Th({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <th className={`px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] ${className}`}>
      {children}
    </th>
  );
}

function StatCard({
  label,
  value,
  accent,
  icon,
}: {
  label: string;
  value: string;
  accent?: "amber" | "emerald" | "blue";
  icon?: React.ReactNode;
}) {
  const color =
    accent === "amber"
      ? "text-amber-300"
      : accent === "emerald"
      ? "text-emerald-300"
      : accent === "blue"
      ? "text-blue-300"
      : "text-foreground";
  return (
    <div className="border hairline-strong bg-surface p-4">
      <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-1.5">
        {icon}
        {label}
      </div>
      <div className={`mt-2 font-display text-2xl font-bold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}

function RowGroup({
  r,
  isExp,
  isEdit,
  muted,
  onToggle,
  onEdit,
  onUpdate,
  onOpenInModal,
  onPushToTally,
}: {
  r: Row;
  isExp: boolean;
  isEdit: boolean;
  muted: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onUpdate: (p: Partial<Row>) => void;
  onOpenInModal: (s: Snapshot) => void;
  onPushToTally: (r: Row) => Promise<boolean>;
}) {
  const [note, setNote] = useState(r.notes ?? "");
  useEffect(() => setNote(r.notes ?? ""), [r.notes]);
  const followUp = r.status === "Follow-up Due";
  return (
    <>
      <tr
        className={`group border-t hairline transition-colors hover:bg-surface ${
          muted ? "opacity-60" : ""
        } ${followUp ? "border-l-2 border-l-amber-500/60" : ""}`}
      >
        <td className="px-2">
          <button onClick={onToggle} className="text-muted-foreground hover:text-foreground p-1">
            {isExp ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
        </td>
        <td className="px-3 py-3">
          <button onClick={onToggle} className="text-left font-semibold hover:text-primary">
            {r.company_name}
          </button>
        </td>
        <td className="px-3 py-3 text-muted-foreground">{r.firm}</td>
        <td className="px-3 py-3 font-mono text-xs text-muted-foreground">{fmtDate(r.created_at)}</td>
        <td className="px-3 py-3 text-right tabular-nums font-semibold">
          {r.grand_total != null ? formatINR(r.grand_total) : "—"}
        </td>
        <td className="px-3 py-3">
          {isEdit ? (
            <select
              autoFocus
              value={r.status}
              onChange={(e) => {
                onUpdate({ status: e.target.value as Status });
                onEdit();
              }}
              className="bg-background border hairline-strong px-2 py-1 text-xs focus:outline-none focus:border-primary"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${statusBadge(
                  r.status,
                )}`}
              >
                {followUp && <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />}
                {r.status}
              </span>
              {r.tally_synced && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
                  <CheckCircle2 size={10} /> Tally
                </span>
              )}
            </div>
          )}
        </td>
        <td className="px-3 py-3 max-w-xs">
          {isEdit ? (
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => {
                if (note !== (r.notes ?? "")) onUpdate({ notes: note });
              }}
              placeholder="Add note…"
              className="w-full bg-background border hairline-strong px-2 py-1 text-xs focus:outline-none focus:border-primary"
            />
          ) : (
            <span className="text-xs text-muted-foreground truncate block">
              {(r.notes || "").slice(0, 40)}
              {(r.notes?.length ?? 0) > 40 ? "…" : ""}
            </span>
          )}
        </td>
        <td className="px-3 py-3 text-right">
          <button
            onClick={onEdit}
            className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider border hairline-strong text-muted-foreground hover:text-foreground hover:border-primary"
          >
            {isEdit ? <Check size={12} /> : <Pencil size={12} />}
            {isEdit ? "Done" : "Edit"}
          </button>
        </td>
      </tr>
      {isExp && (
        <tr className="border-t hairline bg-background">
          <td colSpan={8} className="p-5">
            <SnapshotView r={r} onOpenInModal={onOpenInModal} onUpdate={onUpdate} onPushToTally={onPushToTally} />
          </td>
        </tr>
      )}
    </>
  );
}

function SnapshotView({
  r,
  onOpenInModal,
  onUpdate,
  onPushToTally,
}: {
  r: Row;
  onOpenInModal: (s: Snapshot) => void;
  onUpdate: (p: Partial<Row>) => void;
  onPushToTally: (r: Row) => Promise<boolean>;
}) {
  const [pushing, setPushing] = useState(false);
  const isConverted = r.status === "Converted";
  const synced = !!r.tally_synced;
  const snap = r.quotation_snapshot;
  const [note, setNote] = useState(r.notes ?? "");
  useEffect(() => setNote(r.notes ?? ""), [r.notes]);
  if (!snap) {
    return (
      <div className="text-xs text-muted-foreground">
        No snapshot stored for this quotation (legacy entry).
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-muted-foreground">
        <div>
          <span className="font-mono uppercase tracking-[0.2em] text-[10px]">Firm:</span>{" "}
          <span className="text-foreground">{snap.firm}</span>
        </div>
        <div>
          <span className="font-mono uppercase tracking-[0.2em] text-[10px]">Date:</span>{" "}
          <span className="text-foreground">{fmtDate(snap.created_at)}</span>
        </div>
        <div>
          <span className="font-mono uppercase tracking-[0.2em] text-[10px]">Items:</span>{" "}
          <span className="text-foreground">{snap.items.length}</span>
        </div>
      </div>
      <div className="overflow-x-auto border hairline">
        <table className="w-full text-xs">
          <thead className="bg-surface text-muted-foreground">
            <tr className="text-left">
              <Th>Brand</Th>
              <Th>Model</Th>
              <Th>Description</Th>
              <Th className="text-right">Qty</Th>
              <Th className="text-right">Unit ₹</Th>
              <Th className="text-right">Disc %</Th>
              <Th className="text-right">GST %</Th>
              <Th className="text-right">Line ₹</Th>
            </tr>
          </thead>
          <tbody>
            {snap.items.map((it, i) => (
              <tr key={i} className="border-t hairline">
                <td className="px-3 py-2">{it.brand}</td>
                <td className="px-3 py-2 font-mono text-[11px]">{it.model_no}</td>
                <td className="px-3 py-2 text-muted-foreground">{it.description}</td>
                <td className="px-3 py-2 text-right tabular-nums">{it.qty}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatINR(it.unit_price)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{it.discount_pct}</td>
                <td className="px-3 py-2 text-right tabular-nums">{it.gst_rate}</td>
                <td className="px-3 py-2 text-right tabular-nums font-semibold">
                  {formatINR(it.line_total_incl_gst)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="text-xs space-y-0.5 min-w-[240px]">
          <Line label="Subtotal" value={formatINR(snap.subtotal_after_discount)} />
          <Line label="GST" value={formatINR(snap.total_gst)} />
          <Line label="Grand Total" value={formatINR(snap.grand_total_incl_gst)} bold />
          {snap.savings > 0 && (
            <div className="text-emerald-400 text-[11px] pt-1">
              You saved {formatINR(snap.savings)}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-[260px]">
          <label className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Notes
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => {
              if (note !== (r.notes ?? "")) onUpdate({ notes: note });
            }}
            rows={2}
            className="mt-1 w-full bg-background border hairline-strong px-2 py-1.5 text-xs focus:outline-none focus:border-primary resize-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onOpenInModal(snap)}
            className="bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90"
          >
            Open in Quotation Modal
          </button>
          <button
            onClick={() =>
              printQuotationFromSnapshot(
                {
                  firm_id: snap.firm_id,
                  company_name: snap.company_name,
                  items: snap.items,
                  taparia_discount: snap.taparia_discount,
                  stanley_discount: snap.stanley_discount,
                  bosch_discount: snap.bosch_discount,
                  kristeel_discount: snap.kristeel_discount,
                  multitec_discount: snap.multitec_discount,
                  de_neers_discount: snap.de_neers_discount,
                  jhalani_discount: snap.jhalani_discount,
                  meco_discount: snap.meco_discount,
                },
                "Proforma Invoice",
              )
            }
            className="bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90"
          >
            Convert to Proforma Invoice
          </button>
          {isConverted && (
            <button
              onClick={async () => {
                setPushing(true);
                try { await onPushToTally(r); } finally { setPushing(false); }
              }}
              disabled={pushing}
              className={`inline-flex items-center gap-2 border-l-4 border-l-emerald-500 px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-60 ${
                synced
                  ? "bg-surface text-muted-foreground hover:text-foreground border border-border"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }`}
            >
              {pushing && <Loader2 size={12} className="animate-spin" />}
              {synced ? "Re-sync to Tally" : "Push to Tally"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between gap-6 ${bold ? "font-bold text-sm pt-1 border-t hairline" : ""}`}>
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function MobileCard({
  r,
  onUpdate,
  onOpenInModal,
  onPushToTally,
}: {
  r: Row;
  onUpdate: (p: Partial<Row>) => void;
  onOpenInModal: (s: Snapshot) => void;
  onPushToTally: (r: Row) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const followUp = r.status === "Follow-up Due";
  const muted = r.status === "Converted" || r.status === "Lost";
  return (
    <div
      className={`border hairline-strong bg-surface p-4 ${muted ? "opacity-60" : ""} ${
        followUp ? "border-l-2 border-l-amber-500/60" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-semibold">{r.company_name}</div>
          <div className="text-[11px] text-muted-foreground font-mono">
            {r.firm} · {fmtDate(r.created_at)}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${statusBadge(
              r.status,
            )}`}
          >
            {followUp && <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />}
            {r.status}
          </span>
          {r.tally_synced && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
              <CheckCircle2 size={10} /> Tally
            </span>
          )}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Value</span>
        <span className="tabular-nums font-semibold">
          {r.grand_total != null ? formatINR(r.grand_total) : "—"}
        </span>
      </div>
      <div className="mt-3">
        <select
          value={r.status}
          onChange={(e) => onUpdate({ status: e.target.value as Status })}
          className="w-full bg-background border hairline-strong px-2 py-1.5 text-xs focus:outline-none focus:border-primary"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-primary"
      >
        {open ? "Hide details" : "Show details"}
      </button>
      {open && r.quotation_snapshot && (
        <div className="mt-3">
          <SnapshotView r={r} onOpenInModal={onOpenInModal} onUpdate={onUpdate} onPushToTally={onPushToTally} />
        </div>
      )}
    </div>
  );
}
