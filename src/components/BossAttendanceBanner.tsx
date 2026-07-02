import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useStaffRole } from "@/lib/staffMode";

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Small banner shown site-wide in boss mode when today's attendance
// is unmarked for one or more active staff members.
export function BossAttendanceBanner() {
  const role = useStaffRole();
  const [pending, setPending] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (role !== "boss") return;
    let cancelled = false;
    (async () => {
      const today = todayISO();
      const [{ data: members }, { data: att }] = await Promise.all([
        supabase.from("staff_members" as never).select("id, firm").eq("is_active", true),
        supabase.from("staff_attendance" as never).select("staff_id, firm").eq("date", today),
      ]);
      if (cancelled) return;
      const marked = new Set<string>();
      ((att ?? []) as Array<{ staff_id: string; firm: string }>).forEach((a) => marked.add(`${a.staff_id}|${a.firm}`));
      let unmarkedStaff = 0;
      ((members ?? []) as Array<{ id: string; firm: string }>).forEach((m) => {
        const firms = m.firm === "Both" ? ["Nirmal", "Techno"] : m.firm === "Nirmal Enterprises" ? ["Nirmal"] : ["Techno"];
        const anyMissing = firms.some((f) => !marked.has(`${m.id}|${f}`));
        if (anyMissing) unmarkedStaff++;
      });
      setPending(unmarkedStaff);
    })();
    return () => { cancelled = true; };
  }, [role]);

  if (role !== "boss" || pending === 0 || dismissed) return null;

  return (
    <div className="flex items-center justify-between gap-3 border-b border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm text-amber-100/95">
      <div className="flex items-center gap-2">
        <AlertTriangle size={16} className="text-amber-400" />
        <span>
          <strong>{pending}</strong> staff member{pending === 1 ? "" : "s"} have no attendance marked today
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Link to="/staff-portal" className="px-3 py-1 text-[11px] font-semibold uppercase tracking-widest bg-amber-500 text-black hover:bg-amber-400">
          Mark Now
        </Link>
        <button onClick={() => setDismissed(true)} className="px-2 text-amber-100/70 hover:text-amber-100 text-xs">Dismiss</button>
      </div>
    </div>
  );
}
