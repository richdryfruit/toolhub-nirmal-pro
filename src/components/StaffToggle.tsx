import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useStaffMode, setStaffMode } from "@/lib/staffMode";

const STAFF_EMAIL = "nirmal.ent@gmail.com";
const RESEND_COOLDOWN = 30;

export function StaffToggle() {
  const on = useStaffMode();
  const [prompting, setPrompting] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  useEffect(() => {
    if (prompting) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [prompting]);

  const sendOtp = async () => {
    if (sending || cooldown > 0) return;
    setSending(true);
    setErr(null);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: STAFF_EMAIL,
        options: { shouldCreateUser: false },
      });
      if (error) throw error;
      setInfo(`A 6-digit verification code has been sent to ${STAFF_EMAIL}`);
      setCooldown(RESEND_COOLDOWN);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to send code";
      setErr(msg);
    } finally {
      setSending(false);
    }
  };

  const handleClick = async () => {
    if (on) {
      setStaffMode(false);
      showToast("Staff mode disabled");
      return;
    }
    // Check if there's already a valid session.
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      // Listener in staffMode will flip state, but emit explicitly via toast.
      showToast("Staff mode enabled");
      return;
    }
    setCode("");
    setErr(null);
    setInfo(null);
    setPrompting(true);
    void sendOtp();
  };

  const handleCancel = () => {
    setPrompting(false);
    setCode("");
    setErr(null);
    setInfo(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || code.length !== 6) return;
    setBusy(true);
    setErr(null);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: STAFF_EMAIL,
        token: code,
        type: "email",
      });
      if (error) throw error;
      setPrompting(false);
      setCode("");
      showToast("Staff mode enabled");
    } catch {
      setErr("Invalid or expired code");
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
              Staff Verification
            </div>
            {info && (
              <div className="mb-3 text-xs text-muted-foreground">{info}</div>
            )}
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-digit code"
              className="w-full bg-surface border hairline-strong px-4 py-3 text-base tracking-[0.4em] font-mono text-center focus:outline-none focus:border-primary"
            />
            {err && (
              <div className="mt-2 text-xs text-destructive">{err}</div>
            )}
            <div className="mt-3 flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={sendOtp}
                disabled={sending || cooldown > 0}
                className="font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : sending ? "Sending…" : "Resend Code"}
              </button>
            </div>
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
                disabled={busy || code.length !== 6}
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
