import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { openQuoteModal } from "@/lib/quoteModal";
import { toast } from "sonner";

interface RfqRow {
  id: string;
  recipient_email: string;
  sender_email: string | null;
  subject: string | null;
  body: string | null;
  status: string;
  created_at: string;
}

const TETE_EMAIL = "tete.pimpri@gmail.com";
const NIRMAL_EMAIL = "nirmal.ent@gmail.com";

function inboxBadge(recipient: string) {
  const r = (recipient || "").toLowerCase();
  if (r === TETE_EMAIL) {
    return { label: "TECHNO", className: "bg-blue-500/15 text-blue-400 border border-blue-500/40" };
  }
  if (r === NIRMAL_EMAIL) {
    return { label: "NIRMAL", className: "bg-orange-500/15 text-orange-400 border border-orange-500/40" };
  }
  return { label: "OTHER", className: "bg-muted text-muted-foreground border hairline" };
}

export function NotificationBell() {
  const [rows, setRows] = useState<RfqRow[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const sb = supabase as unknown as {
    from: (t: string) => {
      select: (cols: string) => {
        eq: (c: string, v: string) => {
          order: (
            c: string,
            o: { ascending: boolean },
          ) => { limit: (n: number) => Promise<{ data: RfqRow[] | null; error: unknown }> };
        };
      };
      update: (vals: Record<string, unknown>) => {
        eq: (c: string, v: string) => Promise<{ error: unknown }>;
      };
    };
  };

  const load = async () => {
    const { data, error } = await sb
      .from("rfq_inbox")
      .select("id, recipient_email, sender_email, subject, body, status, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(50);
    if (!error && data) setRows(data);
  };


  useEffect(() => {
    load();
    const t = setInterval(load, 20_000);
    // Realtime subscription
    const channel = supabase
      .channel("rfq_inbox_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rfq_inbox" },
        () => load(),
      )
      .subscribe();
    return () => {
      clearInterval(t);
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const handlePick = async (row: RfqRow) => {
    setOpen(false);
    const recipient = (row.recipient_email || "").toLowerCase();
    const firm: "nirmal" | "techno" =
      recipient === TETE_EMAIL ? "techno" : "nirmal";
    // Mark processed first (optimistic)
    try {
      await supabase
        .from("rfq_inbox" as never)
        .update({ status: "processed" })
        .eq("id", row.id);
    } catch (e) {
      console.error("update rfq status failed", e);
      toast.error("Couldn't mark as processed");
    }
    setRows((rs) => rs.filter((r) => r.id !== row.id));
    openQuoteModal({
      firm,
      smartPasteText: [row.subject ? `Subject: ${row.subject}` : "", row.body || ""]
        .filter(Boolean)
        .join("\n\n"),
      autoParse: true,
    });
  };

  const count = rows.length;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Inbound RFQs"
        title="Inbound RFQs"
        className="relative inline-flex items-center justify-center h-9 w-9 border hairline-strong text-muted-foreground hover:text-foreground hover:border-primary transition-colors"
      >
        <Bell size={16} />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold leading-[18px] text-center">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[360px] max-h-[480px] overflow-y-auto border hairline-strong bg-background shadow-xl z-50">
          <div className="px-3 py-2 border-b hairline flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider">Inbound RFQs</span>
            <span className="text-[10px] font-mono text-muted-foreground">{count} pending</span>
          </div>
          {count === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">
              No pending RFQs.
            </div>
          ) : (
            <ul className="divide-y hairline">
              {rows.map((r) => {
                const b = inboxBadge(r.recipient_email);
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => handlePick(r)}
                      className="w-full text-left px-3 py-2.5 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 ${b.className}`}>
                          [{b.label}]
                        </span>
                        <span className="text-xs font-medium truncate flex-1">
                          {r.sender_email || "(unknown sender)"}
                        </span>
                      </div>
                      {r.subject && (
                        <div className="text-xs text-muted-foreground truncate mb-0.5">
                          {r.subject}
                        </div>
                      )}
                      <div className="text-[10px] font-mono text-muted-foreground">
                        {new Date(r.created_at).toLocaleString("en-IN", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
