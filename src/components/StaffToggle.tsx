import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useStaffMode, setStaffMode } from "@/lib/staffMode";

const STAFF_EMAIL = "nirmal.ent@gmail.com";

export function StaffToggle() {
  const on = useStaffMode();
  const [prompting, setPrompting] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const toastTimer = useRef<number | null>(null);
  const cdTimer = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    if (cdTimer.current) window.clearInterval(cdTimer.current);
  }, []);

  const startCooldown = () => {
    setCooldown(30);
    if (cdTimer.current) window.clearInterval(cdTimer.current);
    cdTimer.current = window.setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) {
          if (cdTimer.current) window.clearInterval(cdTimer.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000) as unknown as number;
  };

  const sendOtp = async () => {
    setSending(true);
    setErr(null);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: STAFF_EMAIL,
        options: { shouldCreateUser: true },
      });
      if (error) throw error;
      startCooldown();
    } catch (e) {
      console.error(e);
      setErr("Failed to send code. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const handleClick = async () => {
    if (on) {
      await setStaffMode(false);
      showToast("Staff mode disabled");
      return;
    }
    // Check for existing session silently
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      // Session exists — staff mode will activate via auth state listener
      showToast("Staff mode enabled");
      return;
    }
    setCode("");
    setErr(null);
    setPrompting(true);
    await sendOtp();
  };

  const handleCancel = () => {
    setPrompting(false);
    setCode("");
    setErr(null);
    setCooldown(0);
    if (cdTimer.current) window.clearInterval(cdTimer.current);
  };

  const handleVerify = async (e: React.FormEvent) => {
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
      setErr("Invalid or expired code. Please try again.");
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
            onSubmit={handleVerify}
            className="w-full max-w-sm bg-background border hairline-strong shadow-card p-5"
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary mb-1">
              Restricted
            </div>
            <div className="font-display text-lg font-bold uppercase tracking-wide mb-2">
              Staff Verification
            </div>
            <div className="text-xs text-muted-foreground mb-4">
              {sending
                ? `Sending verification code to ${STAFF_EMAIL}…`
                : `A verification code has been sent to ${STAFF_EMAIL}`}
            </div>
            <input
              autoFocus
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-digit code"
              className="w-full bg-surface border hairline-strong px-4 py-3 text-center text-lg tracking-[0.4em] font-mono focus:outline-none focus:border-primary"
            />
            {err && (
              <div className="mt-2 text-xs text-destructive">{err}</div>
            )}
            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={sendOtp}
                disabled={sending || cooldown > 0}
                className="text-xs font-mono uppercase tracking-[0.2em] text-primary disabled:text-muted-foreground disabled:cursor-not-allowed hover:underline"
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
