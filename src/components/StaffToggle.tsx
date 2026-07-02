import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useStaffMode, setStaffMode, type StaffRole } from "@/lib/staffMode";

export function StaffToggle() {
  const on = useStaffMode();
  const [prompting, setPrompting] = useState(false);
  const [pwd, setPwd] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
  }, []);

  const handleClick = () => {
    if (on) {
      setStaffMode(false);
      return;
    }
    setPwd("");
    setErr(null);
    setPrompting(true);
  };

  const handleCancel = () => {
    setPrompting(false);
    setPwd("");
    setErr(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const { data, error } = await supabase.functions.invoke("check-staff-password", {
        body: { password: pwd },
      });
      if (error) throw error;
      const role = (data?.role ?? null) as StaffRole;
      if (data?.success && (role === "boss" || role === "staff")) {
        setStaffMode(role);
        setPrompting(false);
        setPwd("");
        showToast(role === "boss" ? "Boss mode enabled" : "Staff mode enabled");
      } else {
        setStaffMode(false);
        setErr("Incorrect password");
        showToast("Incorrect password");
      }
    } catch {
      setStaffMode(false);
      setErr("Verification failed. Try again.");
      showToast("Verification failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Toggle staff mode"
        title={on ? "Staff mode ON" : "Staff mode OFF"}
        onClick={handleClick}
        className="inline-flex items-center gap-2 select-none"
      >
        <span
          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
            on ? "bg-green-500" : "bg-red-500"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
              on ? "translate-x-[18px]" : "translate-x-0.5"
            }`}
          />
        </span>
        <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Staff
        </span>
      </button>

      {prompting && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCancel();
          }}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-sm bg-background border hairline-strong shadow-card p-5"
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary mb-1">
              Restricted
            </div>
            <div className="font-display text-lg font-bold uppercase tracking-wide mb-4">
              Enter Staff Password
            </div>
            <input
              autoFocus
              type="password"
              value={pwd}
              onChange={(e) => setPwd(e.target.value)}
              placeholder="Password"
              className="w-full bg-surface border hairline-strong px-4 py-3 text-sm focus:outline-none focus:border-primary"
            />
            {err && (
              <div className="mt-2 text-xs text-destructive">{err}</div>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !pwd}
                className="bg-primary text-primary-foreground px-5 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 disabled:opacity-50"
              >
                {busy ? "Verifying…" : "Verify"}
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] bg-foreground text-background px-4 py-2 text-xs font-semibold uppercase tracking-wider shadow-card">
          {toast}
        </div>
      )}
    </>
  );
}
