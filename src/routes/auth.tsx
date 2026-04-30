import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, ArrowRight } from "lucide-react";
import { z } from "zod";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [{ title: "Admin Sign In — Nirmal Enterprises" }],
  }),
  component: AuthPage,
});

const schema = z.object({
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(6, "Min 6 characters").max(72),
});

function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/admin" });
  }, [user, loading, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setInfo(null);
    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) {
      setErr(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setErr(error.message);
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/admin` },
      });
      if (error) setErr(error.message);
      else setInfo("Account created. You can sign in now. (An admin must grant you the admin role to upload catalogues.)");
    }
    setBusy(false);
  };

  return (
    <section className="ne-container py-20 max-w-md">
      <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3">
        Admin Access
      </div>
      <h1 className="font-display text-3xl md:text-4xl font-bold uppercase leading-tight mb-2">
        {mode === "signin" ? "Sign In" : "Create Account"}
      </h1>
      <p className="text-sm text-muted-foreground mb-8">
        Internal area for catalogue management. Only users with the admin role can upload PDFs.
      </p>

      <form onSubmit={submit} className="space-y-4 border hairline-strong bg-surface p-6">
        <div>
          <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-1.5">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-background border hairline-strong px-3 py-2.5 text-sm focus:outline-none focus:border-primary"
            required
          />
        </div>
        <div>
          <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-1.5">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-background border hairline-strong px-3 py-2.5 text-sm focus:outline-none focus:border-primary"
            required
          />
        </div>

        {err && <div className="text-xs text-destructive">{err}</div>}
        {info && <div className="text-xs text-primary">{info}</div>}

        <button
          type="submit"
          disabled={busy}
          className="w-full inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <ArrowRight size={14} />}
          {mode === "signin" ? "Sign In" : "Create Account"}
        </button>

        <button
          type="button"
          onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setErr(null); setInfo(null); }}
          className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {mode === "signin" ? "Need an account? Sign up" : "Have an account? Sign in"}
        </button>
      </form>

      <Link to="/" className="mt-6 inline-block text-xs text-muted-foreground hover:text-foreground">
        ← Back to site
      </Link>
    </section>
  );
}
