import { createFileRoute, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Package, Truck, Home, MessageCircle, Mail } from "lucide-react";

type PublicDispatchStatus = "Dispatched" | "In Transit" | "Delivered";

interface TrackingRow {
  company_name: string;
  firm: string;
  created_at: string;
  dispatched_at: string | null;
  dispatch_status: PublicDispatchStatus;
  tracking_notes: string | null;
}

export const Route = createFileRoute("/track/$token")({
  head: () => ({
    meta: [
      { title: "Order Tracking · Nirmal Enterprises" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: TrackPage,
});

function fmtDate(s: string | null) {
  if (!s) return "—";
  const d = new Date(s);
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
}

const STEPS: { key: PublicDispatchStatus; label: string; Icon: typeof Package }[] = [
  { key: "Dispatched", label: "Dispatched", Icon: Package },
  { key: "In Transit", label: "In Transit", Icon: Truck },
  { key: "Delivered", label: "Delivered", Icon: Home },
];

function TrackPage() {
  const { token } = useParams({ from: "/track/$token" });
  const [row, setRow] = useState<TrackingRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).rpc("get_order_tracking", { p_token: token });
      if (!alive) return;
      if (error || !data || (Array.isArray(data) && data.length === 0)) {
        setNotFound(true);
      } else {
        const r = Array.isArray(data) ? data[0] : data;
        setRow(r as TrackingRow);
      }
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [token]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b hairline">
        <div className="ne-container py-4 flex items-center justify-between">
          <div>
            <div className="font-display text-lg font-bold tracking-tight">Nirmal Enterprises</div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary">Order Tracking</div>
          </div>
        </div>
      </header>

      <main className="flex-1 ne-container py-10 max-w-2xl">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="animate-spin mr-2" size={18} /> Loading your order…
          </div>
        ) : notFound || !row ? (
          <div className="border hairline-strong bg-surface/40 p-8 text-center">
            <div className="font-display text-2xl font-bold mb-2">Tracking link not found</div>
            <p className="text-sm text-muted-foreground">
              This tracking link is invalid or has expired. Please contact Nirmal Enterprises for assistance.
            </p>
            <div className="flex items-center justify-center gap-3 mt-6">
              <ContactButtons />
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="border hairline-strong bg-surface/40 p-6">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Client</div>
              <div className="font-display text-2xl font-bold mt-1">{row.company_name}</div>
              <div className="grid grid-cols-2 gap-4 mt-4 text-sm">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Order Date</div>
                  <div className="font-mono">{fmtDate(row.created_at)}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Dispatch Date</div>
                  <div className="font-mono">{fmtDate(row.dispatched_at)}</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Firm</div>
                  <div className="font-mono uppercase">{row.firm}</div>
                </div>
              </div>
            </div>

            <StatusTracker current={row.dispatch_status} />

            {row.tracking_notes && (
              <div className="border border-primary/40 bg-primary/5 p-4 text-sm">
                <div className="text-[11px] uppercase tracking-wider text-primary mb-1">Message from Nirmal Enterprises</div>
                <div>{row.tracking_notes}</div>
              </div>
            )}

            <div className="border hairline-strong bg-surface/40 p-4">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-3">Need help?</div>
              <ContactButtons />
            </div>
          </div>
        )}
      </main>

      <footer className="border-t hairline py-4">
        <div className="ne-container text-center text-[11px] text-muted-foreground">
          © Nirmal Enterprises · Authorised Distributor of Engineering Tools
        </div>
      </footer>
    </div>
  );
}

function StatusTracker({ current }: { current: PublicDispatchStatus }) {
  const currentIdx = STEPS.findIndex((s) => s.key === current);
  return (
    <div className="border hairline-strong bg-surface/40 p-6">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-4">Status</div>
      <div className="flex items-center">
        {STEPS.map((s, i) => {
          const state = i < currentIdx ? "done" : i === currentIdx ? "current" : "upcoming";
          const color =
            state === "current" ? "bg-[#E8820C] text-black border-[#E8820C]" :
            state === "done" ? "bg-emerald-500 text-black border-emerald-500" :
            "bg-transparent text-muted-foreground border-border";
          const line =
            i < currentIdx ? "bg-emerald-500" :
            i === currentIdx ? "bg-gradient-to-r from-emerald-500 to-border" :
            "bg-border";
          return (
            <div key={s.key} className="flex-1 flex items-center last:flex-none">
              <div className="flex flex-col items-center flex-shrink-0">
                <div className={`w-10 h-10 rounded-full border-2 flex items-center justify-center ${color}`}>
                  <s.Icon size={18} />
                </div>
                <div className={`mt-2 text-[10px] font-semibold uppercase tracking-wider ${state === "current" ? "text-[#E8820C]" : state === "done" ? "text-emerald-400" : "text-muted-foreground"}`}>
                  {s.label}
                </div>
              </div>
              {i < STEPS.length - 1 && <div className={`flex-1 h-0.5 mx-2 mb-6 ${line}`} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ContactButtons() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href="https://wa.me/919373333331"
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 text-xs font-semibold uppercase tracking-wider"
      >
        <MessageCircle size={14} /> WhatsApp
      </a>
      <a
        href="mailto:nirmal.ent@gmail.com"
        className="inline-flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 text-xs font-semibold uppercase tracking-wider"
      >
        <Mail size={14} /> Email
      </a>
    </div>
  );
}
