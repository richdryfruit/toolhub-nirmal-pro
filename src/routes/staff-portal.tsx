import { createFileRoute, redirect } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isBossMode, useStaffRole } from "@/lib/staffMode";
import { formatINR } from "@/lib/taparia";
import { toast } from "sonner";
import { Plus, Trash2, Pencil, Check, X, AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/staff-portal")({
  head: () => ({
    meta: [
      { title: "Staff Portal — Boss" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  beforeLoad: () => {
    if (typeof window !== "undefined" && !isBossMode()) {
      throw redirect({ to: "/" });
    }
  },
  component: StaffPortalPage,
});

type Firm = "Nirmal Enterprises" | "Techno Electrical Trading Engineers" | "Both";
type AttFirm = "Nirmal" | "Techno";
type AttStatus = "Present" | "Absent" | "Half Day";
type TxnType = "Salary" | "Advance" | "Loan" | "Loan Repayment" | "Deduction" | "Bonus";

interface Staff {
  id: string;
  full_name: string;
  base_salary: number;
  firm: Firm;
  joined_date: string;
  is_active: boolean;
  created_at: string;
}

interface Att {
  id: string;
  staff_id: string;
  date: string;
  firm: AttFirm;
  status: AttStatus;
}

interface Txn {
  id: string;
  staff_id: string;
  date: string;
  type: TxnType;
  amount: number;
  note: string | null;
  created_at: string;
}

interface Mis {
  id: string;
  staff_id: string;
  date: string;
  description: string;
  created_at: string;
}

const FIRMS: Firm[] = ["Nirmal Enterprises", "Techno Electrical Trading Engineers", "Both"];
const TXN_TYPES: TxnType[] = ["Salary", "Advance", "Loan", "Loan Repayment", "Deduction", "Bonus"];
const ATT_STATUSES: AttStatus[] = ["Present", "Absent", "Half Day"];

function firmsFor(f: Firm): AttFirm[] {
  if (f === "Nirmal Enterprises") return ["Nirmal"];
  if (f === "Techno Electrical Trading Engineers") return ["Techno"];
  return ["Nirmal", "Techno"];
}
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function monthsSince(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  return (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
}
function statusColor(s: AttStatus | null): string {
  if (s === "Present") return "bg-emerald-500";
  if (s === "Half Day") return "bg-amber-400";
  if (s === "Absent") return "bg-red-500";
  return "bg-muted";
}

function StaffPortalPage() {
  const role = useStaffRole();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(async () => {
    if (!isBossMode()) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("staff_members" as never)
      .select("*")
      .eq("is_active", true)
      .order("full_name", { ascending: true });
    if (error) {
      console.error(error);
      toast.error("Failed to load staff");
    } else {
      const list = (data ?? []) as unknown as Staff[];
      setStaff(list);
      if (!selectedId && list.length > 0) setSelectedId(list[0].id);
    }
    setLoading(false);
  }, [selectedId]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = useMemo(() => staff.find((s) => s.id === selectedId) ?? null, [staff, selectedId]);

  if (role !== "boss") return null;

  return (
    <div className="ne-container py-8">
      <div className="mb-6">
        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary mb-1">Boss Only</div>
        <h1 className="font-display text-3xl font-bold uppercase tracking-wide">Staff Portal</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage attendance, payroll and records for up to 50 active staff members.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        {/* Sidebar */}
        <aside className="border hairline-strong bg-surface">
          <div className="flex items-center justify-between p-3 border-b hairline">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              {staff.length} / 50 active
            </div>
            <button
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Plus size={12} /> Add
            </button>
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            {loading && <div className="p-4 text-xs text-muted-foreground">Loading…</div>}
            {!loading && staff.length === 0 && (
              <div className="p-4 text-xs text-muted-foreground">No staff yet.</div>
            )}
            {staff.map((s) => (
              <button
                key={s.id}
                onClick={() => setSelectedId(s.id)}
                className={`w-full text-left px-3 py-2.5 border-b hairline hover:bg-background transition-colors ${
                  selectedId === s.id ? "bg-background" : ""
                }`}
              >
                <div className="text-sm font-medium">{s.full_name}</div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                    {s.firm === "Nirmal Enterprises" ? "Nirmal" : s.firm === "Techno Electrical Trading Engineers" ? "Techno" : "Both"}
                  </span>
                  <span className="text-[10px] text-muted-foreground">· ₹{s.base_salary}</span>
                </div>
              </button>
            ))}
          </div>
        </aside>

        {/* Profile */}
        <div>
          {selected ? (
            <StaffProfile key={selected.id} staff={selected} onChange={load} />
          ) : (
            <div className="border hairline-strong bg-surface p-8 text-center text-sm text-muted-foreground">
              Select a staff member to view details.
            </div>
          )}
        </div>
      </div>

      {showAdd && (
        <AddStaffModal
          onClose={() => setShowAdd(false)}
          onCreated={() => {
            setShowAdd(false);
            load();
          }}
        />
      )}
    </div>
  );
}

function AddStaffModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [salary, setSalary] = useState("");
  const [firm, setFirm] = useState<Firm>("Nirmal Enterprises");
  const [joined, setJoined] = useState(todayISO());
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBossMode()) return;
    if (!name.trim()) return toast.error("Name required");
    setBusy(true);
    const { error } = await supabase.from("staff_members" as never).insert({
      full_name: name.trim(),
      base_salary: Number(salary) || 0,
      firm,
      joined_date: joined,
    } as never);
    setBusy(false);
    if (error) {
      console.error(error);
      toast.error(error.message || "Failed to add");
      return;
    }
    toast.success("Staff added");
    onCreated();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <form onSubmit={submit} className="w-full max-w-md bg-background border hairline-strong p-5 space-y-3">
        <div className="font-display text-lg font-bold uppercase tracking-wide">Add Staff</div>
        <label className="block">
          <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Full name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full bg-surface border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary" autoFocus />
        </label>
        <label className="block">
          <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Base Salary (₹)</span>
          <input type="number" min="0" value={salary} onChange={(e) => setSalary(e.target.value)} className="mt-1 w-full bg-surface border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary" />
        </label>
        <label className="block">
          <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Firm</span>
          <select value={firm} onChange={(e) => setFirm(e.target.value as Firm)} className="mt-1 w-full bg-surface border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary">
            {FIRMS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Join date</span>
          <input type="date" value={joined} onChange={(e) => setJoined(e.target.value)} className="mt-1 w-full bg-surface border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary" />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">Cancel</button>
          <button type="submit" disabled={busy} className="bg-primary text-primary-foreground px-5 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 disabled:opacity-50">
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

function StaffProfile({ staff, onChange }: { staff: Staff; onChange: () => void }) {
  const [name, setName] = useState(staff.full_name);
  const [salary, setSalary] = useState(String(staff.base_salary));
  const [editingName, setEditingName] = useState(false);
  const [editingSalary, setEditingSalary] = useState(false);
  const [att, setAtt] = useState<Att[]>([]);
  const [txns, setTxns] = useState<Txn[]>([]);
  const [mis, setMis] = useState<Mis[]>([]);
  const [monthCursor, setMonthCursor] = useState<{ y: number; m: number }>({
    y: new Date().getFullYear(),
    m: new Date().getMonth(),
  });
  const [openDay, setOpenDay] = useState<string | null>(null);

  const staffFirms = firmsFor(staff.firm);

  const loadAll = useCallback(async () => {
    const [a, t, m] = await Promise.all([
      supabase.from("staff_attendance" as never).select("*").eq("staff_id", staff.id),
      supabase.from("staff_transactions" as never).select("*").eq("staff_id", staff.id).order("date", { ascending: false }),
      supabase.from("staff_misdemeanors" as never).select("*").eq("staff_id", staff.id).order("date", { ascending: false }),
    ]);
    if (a.data) setAtt(a.data as unknown as Att[]);
    if (t.data) setTxns(t.data as unknown as Txn[]);
    if (m.data) setMis(m.data as unknown as Mis[]);
  }, [staff.id]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const saveField = async (patch: Partial<Staff>) => {
    const { error } = await supabase.from("staff_members" as never).update(patch as never).eq("id", staff.id);
    if (error) { console.error(error); toast.error("Save failed"); return; }
    onChange();
  };

  const deactivate = async () => {
    if (!confirm(`Deactivate ${staff.full_name}?`)) return;
    await saveField({ is_active: false });
    toast.success("Deactivated");
  };

  // Calendar cells for current month cursor
  const cells = useMemo(() => {
    const { y, m } = monthCursor;
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const arr: string[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      arr.push(`${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
    return arr;
  }, [monthCursor]);

  const attByKey = useMemo(() => {
    const map = new Map<string, AttStatus>();
    for (const a of att) map.set(`${a.date}|${a.firm}`, a.status);
    return map;
  }, [att]);

  const monthlyStats = useMemo(() => {
    let present = 0, absent = 0, half = 0, total = 0;
    for (const d of cells) {
      for (const f of staffFirms) {
        const s = attByKey.get(`${d}|${f}`);
        if (!s) continue;
        total++;
        if (s === "Present") present++;
        else if (s === "Absent") absent++;
        else if (s === "Half Day") half++;
      }
    }
    const effective = present + half * 0.5;
    const denom = present + absent + half;
    const pct = denom > 0 ? Math.round((effective / denom) * 100) : 0;
    return { present, absent, half, pct, total };
  }, [cells, staffFirms, attByKey]);

  const totals = useMemo(() => {
    let salary = 0, adv = 0, loan = 0, repay = 0, bonus = 0, deduct = 0;
    for (const t of txns) {
      const a = Number(t.amount) || 0;
      if (t.type === "Salary") salary += a;
      else if (t.type === "Advance") adv += a;
      else if (t.type === "Loan") loan += a;
      else if (t.type === "Loan Repayment") repay += a;
      else if (t.type === "Bonus") bonus += a;
      else if (t.type === "Deduction") deduct += a;
    }
    return { salary, adv, outstanding: loan - repay, bonus, deduct };
  }, [txns]);

  const upsertAttendance = async (date: string, firm: AttFirm, status: AttStatus) => {
    const existing = att.find((a) => a.date === date && a.firm === firm);
    if (existing) {
      const { error } = await supabase.from("staff_attendance" as never).update({ status, marked_at: new Date().toISOString() } as never).eq("id", existing.id);
      if (error) { console.error(error); return toast.error("Save failed"); }
    } else {
      const { error } = await supabase.from("staff_attendance" as never).insert({ staff_id: staff.id, date, firm, status } as never);
      if (error) { console.error(error); return toast.error("Save failed"); }
    }
    loadAll();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border hairline-strong bg-surface p-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="space-y-2 min-w-0">
            {editingName ? (
              <div className="flex items-center gap-2">
                <input value={name} onChange={(e) => setName(e.target.value)} className="bg-background border hairline-strong px-2 py-1 text-lg font-display font-bold" />
                <button onClick={async () => { await saveField({ full_name: name.trim() }); setEditingName(false); }} className="text-emerald-400"><Check size={16} /></button>
                <button onClick={() => { setName(staff.full_name); setEditingName(false); }} className="text-muted-foreground"><X size={16} /></button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="font-display text-2xl font-bold uppercase tracking-wide">{staff.full_name}</h2>
                <button onClick={() => setEditingName(true)} className="text-muted-foreground hover:text-foreground"><Pencil size={14} /></button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 text-sm">
              {editingSalary ? (
                <span className="inline-flex items-center gap-1">
                  <span className="text-muted-foreground">₹</span>
                  <input type="number" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-32 bg-background border hairline-strong px-2 py-0.5" />
                  <button onClick={async () => { await saveField({ base_salary: Number(salary) || 0 }); setEditingSalary(false); }} className="text-emerald-400"><Check size={14} /></button>
                  <button onClick={() => { setSalary(String(staff.base_salary)); setEditingSalary(false); }} className="text-muted-foreground"><X size={14} /></button>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <span className="text-muted-foreground text-xs uppercase tracking-widest">Base:</span>
                  <span className="font-semibold">{formatINR(staff.base_salary)}</span>
                  <button onClick={() => setEditingSalary(true)} className="text-muted-foreground hover:text-foreground"><Pencil size={12} /></button>
                </span>
              )}
              <span className="text-xs px-2 py-0.5 bg-primary/15 text-primary border border-primary/40 uppercase tracking-widest">
                {staff.firm === "Nirmal Enterprises" ? "Nirmal" : staff.firm === "Techno Electrical Trading Engineers" ? "Techno" : "Both"}
              </span>
              <span className="text-xs text-muted-foreground">Joined {new Date(staff.joined_date).toLocaleDateString("en-IN")} · {monthsSince(staff.joined_date)} months</span>
            </div>
          </div>
          <button onClick={deactivate} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider border border-red-500/40 text-red-400 hover:bg-red-500/10">
            <Trash2 size={12} /> Deactivate
          </button>
        </div>
      </div>

      {/* Attendance */}
      <div className="border hairline-strong bg-surface p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="font-display text-lg font-bold uppercase tracking-wide">Attendance</div>
          <div className="flex items-center gap-2">
            <button onClick={() => setOpenDay(todayISO())} className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider bg-primary text-primary-foreground hover:bg-primary/90">
              Mark today
            </button>
            <button onClick={() => setMonthCursor((c) => ({ y: c.m === 0 ? c.y - 1 : c.y, m: c.m === 0 ? 11 : c.m - 1 }))} className="px-2 py-1 border hairline-strong text-xs">‹</button>
            <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground min-w-[130px] text-center">
              {new Date(monthCursor.y, monthCursor.m, 1).toLocaleString("en-IN", { month: "long", year: "numeric" })}
            </div>
            <button onClick={() => setMonthCursor((c) => ({ y: c.m === 11 ? c.y + 1 : c.y, m: c.m === 11 ? 0 : c.m + 1 }))} className="px-2 py-1 border hairline-strong text-xs">›</button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((d) => {
            const day = Number(d.slice(8));
            return (
              <button
                key={d}
                onClick={() => setOpenDay(d)}
                className="border hairline p-1.5 min-h-[52px] text-left hover:border-primary transition-colors"
              >
                <div className="text-[10px] font-mono text-muted-foreground">{day}</div>
                <div className="mt-1 flex gap-1">
                  {staffFirms.map((f) => {
                    const s = attByKey.get(`${d}|${f}`) ?? null;
                    return (
                      <span key={f} className={`inline-flex items-center justify-center w-5 h-5 text-[9px] font-bold text-white ${statusColor(s)}`} title={`${f}: ${s ?? "Not marked"}`}>
                        {f[0]}
                      </span>
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>

        {openDay && (
          <div className="mt-4 border hairline-strong bg-background p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="font-semibold text-sm">Mark attendance — {new Date(openDay).toLocaleDateString("en-IN")}</div>
              <button onClick={() => setOpenDay(null)} className="text-muted-foreground hover:text-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-2">
              {staffFirms.map((f) => {
                const s = attByKey.get(`${openDay}|${f}`) ?? null;
                return (
                  <div key={f} className="flex items-center gap-2">
                    <div className="w-20 text-xs font-mono uppercase tracking-widest text-muted-foreground">{f}</div>
                    {ATT_STATUSES.map((opt) => (
                      <button
                        key={opt}
                        onClick={() => upsertAttendance(openDay, f, opt)}
                        className={`px-3 py-1 text-xs border ${
                          s === opt ? "bg-primary text-primary-foreground border-primary" : "hairline-strong hover:border-primary"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="border hairline p-2"><div className="text-muted-foreground uppercase tracking-widest text-[10px]">Present</div><div className="font-semibold text-emerald-400">{monthlyStats.present}</div></div>
          <div className="border hairline p-2"><div className="text-muted-foreground uppercase tracking-widest text-[10px]">Half Day</div><div className="font-semibold text-amber-400">{monthlyStats.half}</div></div>
          <div className="border hairline p-2"><div className="text-muted-foreground uppercase tracking-widest text-[10px]">Absent</div><div className="font-semibold text-red-400">{monthlyStats.absent}</div></div>
          <div className="border hairline p-2"><div className="text-muted-foreground uppercase tracking-widest text-[10px]">Rate</div><div className="font-semibold">{monthlyStats.pct}%</div></div>
        </div>
      </div>

      {/* Transactions */}
      <TransactionsSection staff={staff} txns={txns} totals={totals} reload={loadAll} />

      {/* Misdemeanors */}
      <MisdemeanorsSection staff={staff} mis={mis} reload={loadAll} />
    </div>
  );
}

function TransactionsSection({
  staff, txns, totals, reload,
}: {
  staff: Staff;
  txns: Txn[];
  totals: { salary: number; adv: number; outstanding: number; bonus: number; deduct: number };
  reload: () => void;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [type, setType] = useState<TxnType>("Salary");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const add = async () => {
    if (!amount) return toast.error("Amount required");
    const { error } = await supabase.from("staff_transactions" as never).insert({
      staff_id: staff.id, date, type, amount: Number(amount), note: note || null,
    } as never);
    if (error) { console.error(error); return toast.error("Failed"); }
    setShowAdd(false); setAmount(""); setNote(""); reload();
  };
  const del = async (id: string) => {
    if (!confirm("Delete transaction?")) return;
    const { error } = await supabase.from("staff_transactions" as never).delete().eq("id", id);
    if (error) { console.error(error); return toast.error("Failed"); }
    reload();
  };

  const badgeColor = (t: TxnType) => {
    switch (t) {
      case "Salary": return "bg-blue-500/15 text-blue-300 border-blue-500/40";
      case "Advance": return "bg-orange-500/15 text-orange-300 border-orange-500/40";
      case "Loan": return "bg-red-500/15 text-red-300 border-red-500/40";
      case "Loan Repayment": return "bg-emerald-500/15 text-emerald-300 border-emerald-500/40";
      case "Deduction": return "bg-red-500/15 text-red-400 border-red-500/40";
      case "Bonus": return "bg-yellow-500/15 text-yellow-300 border-yellow-500/40";
    }
  };

  return (
    <div className="border hairline-strong bg-surface p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="font-display text-lg font-bold uppercase tracking-wide">Transactions</div>
        <button onClick={() => setShowAdd((v) => !v)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus size={12} /> Add
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4 text-xs">
        <div className="border hairline p-2"><div className="text-muted-foreground uppercase tracking-widest text-[10px]">Salary Paid</div><div className="font-semibold">{formatINR(totals.salary)}</div></div>
        <div className="border hairline p-2"><div className="text-muted-foreground uppercase tracking-widest text-[10px]">Advances</div><div className="font-semibold">{formatINR(totals.adv)}</div></div>
        <div className="border hairline p-2"><div className="text-muted-foreground uppercase tracking-widest text-[10px]">Outstanding Loan</div><div className={`font-semibold ${totals.outstanding > 0 ? "text-red-400" : "text-emerald-400"}`}>{formatINR(totals.outstanding)}</div></div>
        <div className="border hairline p-2"><div className="text-muted-foreground uppercase tracking-widest text-[10px]">Bonuses</div><div className="font-semibold text-yellow-300">{formatINR(totals.bonus)}</div></div>
      </div>

      {showAdd && (
        <div className="border hairline-strong bg-background p-3 mb-3 grid gap-2 md:grid-cols-5">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-surface border hairline-strong px-2 py-1.5 text-xs" />
          <select value={type} onChange={(e) => setType(e.target.value as TxnType)} className="bg-surface border hairline-strong px-2 py-1.5 text-xs">
            {TXN_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <input type="number" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} className="bg-surface border hairline-strong px-2 py-1.5 text-xs" />
          <input placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} className="bg-surface border hairline-strong px-2 py-1.5 text-xs md:col-span-1" />
          <button onClick={add} className="bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold uppercase">Save</button>
        </div>
      )}

      <div className="border hairline-strong">
        {txns.length === 0 && <div className="p-4 text-xs text-muted-foreground text-center">No transactions</div>}
        {txns.map((t) => (
          <div key={t.id} className="grid grid-cols-[100px_130px_120px_1fr_auto] items-center gap-2 px-3 py-2 border-b hairline text-sm">
            <div className="text-xs font-mono text-muted-foreground">{new Date(t.date).toLocaleDateString("en-IN")}</div>
            <span className={`inline-block text-[10px] uppercase tracking-widest px-2 py-0.5 border w-fit ${badgeColor(t.type)}`}>{t.type}</span>
            <div className="font-semibold">{formatINR(Number(t.amount))}</div>
            <div className="text-xs text-muted-foreground truncate">{t.note ?? ""}</div>
            <button onClick={() => del(t.id)} className="text-muted-foreground hover:text-red-400"><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function MisdemeanorsSection({ staff, mis, reload }: { staff: Staff; mis: Mis[]; reload: () => void }) {
  const [showAdd, setShowAdd] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [desc, setDesc] = useState("");

  const add = async () => {
    if (!desc.trim()) return toast.error("Description required");
    const { error } = await supabase.from("staff_misdemeanors" as never).insert({
      staff_id: staff.id, date, description: desc.trim(),
    } as never);
    if (error) { console.error(error); return toast.error("Failed"); }
    setShowAdd(false); setDesc(""); reload();
  };
  const del = async (id: string) => {
    if (!confirm("Delete record?")) return;
    const { error } = await supabase.from("staff_misdemeanors" as never).delete().eq("id", id);
    if (error) { console.error(error); return toast.error("Failed"); }
    reload();
  };

  return (
    <div className="border hairline-strong bg-surface p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <AlertTriangle size={16} className="text-amber-400" />
          <div className="font-display text-lg font-bold uppercase tracking-wide">Misdemeanor Record</div>
          <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 bg-amber-500/15 text-amber-300 border border-amber-500/40">
            {mis.length}
          </span>
        </div>
        <button onClick={() => setShowAdd((v) => !v)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus size={12} /> Add
        </button>
      </div>

      {showAdd && (
        <div className="border hairline-strong bg-background p-3 mb-3 grid gap-2 md:grid-cols-[140px_1fr_auto]">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-surface border hairline-strong px-2 py-1.5 text-xs" />
          <input placeholder="Description" value={desc} onChange={(e) => setDesc(e.target.value)} className="bg-surface border hairline-strong px-2 py-1.5 text-xs" />
          <button onClick={add} className="bg-primary text-primary-foreground px-3 py-1.5 text-xs font-semibold uppercase">Save</button>
        </div>
      )}

      <div className="border hairline-strong">
        {mis.length === 0 && <div className="p-4 text-xs text-muted-foreground text-center">No records</div>}
        {mis.map((r) => (
          <div key={r.id} className="grid grid-cols-[110px_1fr_auto] items-center gap-2 px-3 py-2 border-b hairline text-sm">
            <div className="text-xs font-mono text-muted-foreground">{new Date(r.date).toLocaleDateString("en-IN")}</div>
            <div className="text-sm">{r.description}</div>
            <button onClick={() => del(r.id)} className="text-muted-foreground hover:text-red-400"><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
