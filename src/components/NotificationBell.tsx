import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { openQuoteModal } from "@/lib/quoteModal";
import { toast } from "sonner";

import type { ExtractedRfqItem } from "@/lib/quoteModal";

const EXPIRATION_DAYS = 15;

interface RfqRow {
  id: string;
  recipient_email: string;
  sender_email: string | null;
  client_company_name: string | null;
  subject: string | null;
  body: string | null;
  status: string;
  created_at: string;
  email_received_at: string | null;
  extracted_items: ExtractedRfqItem[] | null;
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

/** Friendly relative timestamp: "Today at 10:30 AM", "Yesterday, 4:15 PM", or short date. */
function friendlyTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();
  const timeStr = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
  if (sameDay) return `Today at ${timeStr}`;
  if (isYesterday) return `Yesterday, ${timeStr}`;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function NotificationBell() {
  const [rows, setRows] = useState<RfqRow[]>([]);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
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
      .select(
        "id, recipient_email, sender_email, client_company_name, subject, body, status, created_at, email_received_at, extracted_items",
      )
      .eq("status", "pending")
      .order("email_received_at", { ascending: false })
      .limit(50);
    if (!error && data) {
      const cutoff = Date.now() - EXPIRATION_DAYS * 24 * 60 * 60 * 1000;
      const fresh = data.filter((r) => {
        const ts = r.email_received_at ?? r.created_at;
        if (!ts) return true;
        const t = new Date(ts).getTime();
        return isNaN(t) ? true : t >= cutoff;
      });
      setRows(fresh);
    }
  };


  useEffect(() => {
    load();
    const t = setInterval(load, 20_000);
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

  const markStatus = async (id: string, status: "processed" | "dismissed") => {
    setDismissed((s) => {
      const next = new Set(s);
      next.add(id);
      return next;
    });
    try {
      await sb.from("rfq_inbox").update({ status }).eq("id", id);
    } catch (e) {
      console.error("update rfq status failed", e);
      toast.error("Couldn't update RFQ");
    }
    // Optimistically remove from list after a beat so the strikethrough shows briefly.
    setTimeout(() => {
      setRows((rs) => rs.filter((r) => r.id !== id));
    }, 400);
  };

  const handleCreateQuote = async (row: RfqRow) => {
    setOpen(false);
    const recipient = (row.recipient_email || "").toLowerCase();
    const firm: "nirmal" | "techno" = recipient === TETE_EMAIL ? "techno" : "nirmal";

    const hasExtracted = Array.isArray(row.extracted_items) && row.extracted_items.length > 0;
    openQuoteModal({
      firm,
      rfqId: row.id,
      clientCompanyName: row.client_company_name || undefined,
      // If the AI agent already extracted structured items, hand them off directly
      // and skip pasting the raw body. Otherwise fall back to the raw text handoff.
      extractedItems: hasExtracted ? (row.extracted_items as ExtractedRfqItem[]) : undefined,
      smartPasteText: hasExtracted ? undefined : row.body || "",
    });

    // Auto-check (Zone A) — mark this RFQ processed.
    markStatus(row.id, "processed");
  };


  const visibleCount = rows.filter((r) => !dismissed.has(r.id)).length;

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
        {visibleCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold leading-[18px] text-center">
            {visibleCount > 99 ? "99+" : visibleCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[400px] max-h-[520px] overflow-y-auto border hairline-strong bg-background shadow-xl z-50">
          <div className="px-3 py-2 border-b hairline flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider">Inbound RFQs</span>
            <span className="text-[10px] font-mono text-muted-foreground">{visibleCount} pending</span>
          </div>
          {rows.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">
              No pending RFQs.
            </div>
          ) : (
            <ul className="divide-y hairline">
              {rows.map((r) => {
                const b = inboxBadge(r.recipient_email);
                const isDismissed = dismissed.has(r.id);
                return (
                  <li
                    key={r.id}
                    className={`flex items-stretch ${isDismissed ? "opacity-50" : ""}`}
                  >
                    {/* Zone A — checkbox */}
                    <label className="flex items-start pl-3 pr-2 pt-3 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isDismissed}
                        onChange={(e) => {
                          e.stopPropagation();
                          if (!isDismissed) markStatus(r.id, "processed");
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="h-4 w-4 accent-primary cursor-pointer"
                        aria-label="Mark as processed"
                      />
                    </label>

                    {/* Zone B — clickable body */}
                    <button
                      type="button"
                      disabled={isDismissed}
                      onClick={() => handleCreateQuote(r)}
                      className={`flex-1 text-left pr-3 py-2.5 hover:bg-muted/50 transition-colors ${
                        isDismissed ? "line-through cursor-not-allowed" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 ${b.className}`}>
                          [{b.label}]
                        </span>
                        <span className="text-xs font-medium truncate flex-1">
                          {r.client_company_name || r.sender_email || "(unknown sender)"}
                        </span>
                      </div>
                      {r.subject && (
                        <div className="text-xs text-muted-foreground truncate mb-0.5">
                          {r.subject}
                        </div>
                      )}
                      <div className="text-[10px] font-mono text-muted-foreground">
                        {friendlyTime(r.email_received_at ?? r.created_at)}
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
