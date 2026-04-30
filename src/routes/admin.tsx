import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCatalogues } from "@/hooks/useCatalogues";
import { CATEGORIES } from "@/data/catalogues";
import { Loader2, Upload, Trash2, LogOut, Shield, AlertTriangle } from "lucide-react";
import { z } from "zod";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Admin — Nirmal Enterprises" }],
  }),
  component: AdminPage,
});

const uploadSchema = z.object({
  brand: z.string().trim().min(1, "Brand required").max(120),
  title: z.string().trim().min(1, "Title required").max(200),
  description: z.string().trim().max(500).optional().default(""),
  category: z.enum(["Hand Tools", "Power Tools", "Accessories", "Safety", "Measuring"]),
  year: z.string().trim().max(40).optional().default(""),
});

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);
}

function AdminPage() {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { catalogues, refresh } = useCatalogues();

  const [brand, setBrand] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<typeof CATEGORIES[number]>("Hand Tools");
  const [year, setYear] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [user, loading, navigate]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);

    const parsed = uploadSchema.safeParse({ brand, title, description, category, year });
    if (!parsed.success) {
      setMsg({ type: "err", text: parsed.error.issues[0].message });
      return;
    }
    if (!file) {
      setMsg({ type: "err", text: "Please choose a PDF file" });
      return;
    }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setMsg({ type: "err", text: "File must be a PDF" });
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setMsg({ type: "err", text: "File too large (max 50 MB)" });
      return;
    }

    setBusy(true);
    const path = `${slugify(parsed.data.brand)}-${slugify(parsed.data.title)}-${Date.now()}.pdf`;

    const { error: upErr } = await supabase.storage
      .from("catalogues")
      .upload(path, file, { contentType: "application/pdf", upsert: false });

    if (upErr) {
      setBusy(false);
      setMsg({ type: "err", text: `Upload failed: ${upErr.message}` });
      return;
    }

    const { error: insErr } = await supabase.from("catalogues").insert({
      brand: parsed.data.brand,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      year: parsed.data.year || null,
      pdf_path: path,
    });

    setBusy(false);
    if (insErr) {
      setMsg({ type: "err", text: `Database insert failed: ${insErr.message}` });
      return;
    }

    setMsg({ type: "ok", text: `Added "${parsed.data.title}"` });
    setBrand(""); setTitle(""); setDescription(""); setYear(""); setFile(null);
    (document.getElementById("pdf-input") as HTMLInputElement | null)?.value && ((document.getElementById("pdf-input") as HTMLInputElement).value = "");
    refresh();
  };

  const handleDelete = async (id: string, path: string, title: string) => {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
    setBusy(true);
    await supabase.storage.from("catalogues").remove([path]);
    const { error } = await supabase.from("catalogues").delete().eq("id", id);
    setBusy(false);
    if (error) setMsg({ type: "err", text: error.message });
    else { setMsg({ type: "ok", text: `Deleted "${title}"` }); refresh(); }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  if (loading || !user) {
    return (
      <div className="ne-container py-20 text-center text-muted-foreground">
        <Loader2 className="mx-auto animate-spin" />
      </div>
    );
  }

  return (
    <section className="ne-container py-12 md:py-16">
      <div className="flex items-start justify-between gap-4 mb-10 flex-wrap">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3 flex items-center gap-2">
            <Shield size={12} /> Admin Console
          </div>
          <h1 className="font-display text-3xl md:text-5xl font-bold uppercase leading-tight">
            Catalogue Management
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Signed in as <span className="text-foreground">{user.email}</span>
            {isAdmin ? (
              <span className="ml-2 inline-block bg-primary/15 text-primary px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider">Admin</span>
            ) : (
              <span className="ml-2 inline-block bg-muted text-muted-foreground px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider">Read-only</span>
            )}
          </p>
        </div>
        <button
          onClick={signOut}
          className="inline-flex items-center gap-2 border hairline-strong px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
        >
          <LogOut size={14} /> Sign out
        </button>
      </div>

      {!isAdmin && (
        <div className="mb-8 border hairline-strong border-l-2 border-l-primary bg-surface p-4 flex gap-3">
          <AlertTriangle className="text-primary shrink-0" size={18} />
          <div className="text-sm">
            <div className="font-semibold mb-1">No admin role assigned</div>
            <div className="text-muted-foreground">
              Your account exists but doesn't have the admin role yet. Ask an existing admin to grant it, or open the backend dashboard to add yourself to <code className="font-mono text-foreground">user_roles</code> with role <code className="font-mono text-foreground">admin</code>.
            </div>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Upload form */}
        <div className="border hairline-strong bg-surface p-6">
          <h2 className="font-display text-xl font-bold uppercase mb-4 flex items-center gap-2">
            <Upload size={18} /> Add Catalogue
          </h2>
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Brand" value={brand} onChange={setBrand} disabled={!isAdmin} required />
              <Field label="Year (optional)" value={year} onChange={setYear} disabled={!isAdmin} />
            </div>
            <Field label="Title" value={title} onChange={setTitle} disabled={!isAdmin} required />
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-1.5">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={!isAdmin}
                rows={3}
                className="w-full bg-background border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as typeof CATEGORIES[number])}
                disabled={!isAdmin}
                className="w-full bg-background border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary disabled:opacity-50"
              >
                {CATEGORIES.filter(c => c !== "All").map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-1.5">PDF File (max 50 MB)</label>
              <input
                id="pdf-input"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                disabled={!isAdmin}
                className="w-full text-sm file:mr-3 file:border-0 file:bg-primary file:text-primary-foreground file:px-3 file:py-2 file:font-mono file:text-[10px] file:uppercase file:tracking-wider file:cursor-pointer disabled:opacity-50"
              />
            </div>

            {msg && (
              <div className={`text-xs ${msg.type === "ok" ? "text-primary" : "text-destructive"}`}>
                {msg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !isAdmin}
              className="w-full inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              Upload Catalogue
            </button>
          </form>
        </div>

        {/* List */}
        <div>
          <h2 className="font-display text-xl font-bold uppercase mb-4">
            Existing Catalogues ({catalogues.length})
          </h2>
          <div className="border hairline-strong bg-surface divide-y divide-border max-h-[600px] overflow-y-auto">
            {catalogues.map((c) => (
              <div key={c.id} className="p-4 flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center border hairline-strong bg-background font-display text-xs font-bold shrink-0">
                  {c.brand.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate">{c.title}</div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground mt-0.5">
                    {c.brand} · {c.category}{c.year ? ` · ${c.year}` : ""}
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(c.id, c.pdfPath, c.title)}
                  disabled={busy || !isAdmin}
                  className="text-muted-foreground hover:text-destructive transition-colors p-1 disabled:opacity-30"
                  aria-label="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <Link to="/catalogues" className="mt-4 inline-block text-xs text-muted-foreground hover:text-foreground">
            View public catalogue page →
          </Link>
        </div>
      </div>
    </section>
  );
}

function Field({
  label, value, onChange, disabled, required,
}: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean; required?: boolean }) {
  return (
    <div>
      <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-1.5">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        required={required}
        className="w-full bg-background border hairline-strong px-3 py-2 text-sm focus:outline-none focus:border-primary disabled:opacity-50"
      />
    </div>
  );
}
