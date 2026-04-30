import { useEffect, useMemo, useState } from "react";
import { CATEGORIES, type Catalogue } from "@/data/catalogues";
import { useCatalogues } from "@/hooks/useCatalogues";
import { FileText, Download, Search, X, Loader2, ExternalLink } from "lucide-react";

interface Props {
  initialQuery?: string;
  showSearch?: boolean;
}

export function CatalogueGrid({ initialQuery = "", showSearch = true }: Props) {
  const { catalogues, loading, error } = useCatalogues();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [viewing, setViewing] = useState<Catalogue | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogues.filter((c) => {
      const matchesCat = category === "All" || c.category === category;
      const matchesQ =
        !q ||
        c.brand.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [query, category, catalogues]);

  return (
    <div>
      {showSearch && (
        <div className="relative mb-6">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter catalogues by brand, category, or keyword…"
            className="w-full bg-surface border hairline-strong pl-12 pr-4 py-3.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-8 border-b hairline pb-6">
        {CATEGORIES.map((c) => {
          const active = category === c;
          return (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={
                "px-4 py-1.5 text-xs font-semibold uppercase tracking-wider border transition-all " +
                (active
                  ? "bg-primary border-primary text-primary-foreground"
                  : "border-border-strong text-muted-foreground hover:text-foreground hover:border-foreground")
              }
            >
              {c}
            </button>
          );
        })}
        <div className="ml-auto self-center font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          {loading ? "Loading…" : `${filtered.length} / ${catalogues.length} results`}
        </div>
      </div>

      {error ? (
        <div className="border hairline py-20 text-center text-destructive">
          <div className="text-sm">Failed to load catalogues: {error}</div>
        </div>
      ) : loading ? (
        <div className="border hairline py-20 text-center text-muted-foreground">
          <Loader2 className="mx-auto mb-3 animate-spin" />
          <div className="text-sm">Loading catalogues…</div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="border hairline py-20 text-center text-muted-foreground">
          <FileText className="mx-auto mb-3 opacity-40" />
          <div className="text-sm">No catalogues match your filters.</div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <CatalogueCard key={c.id} item={c} onView={() => setViewing(c)} />
          ))}
        </div>
      )}

      {viewing && <PdfViewer catalogue={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}

function CatalogueCard({ item, onView }: { item: Catalogue; onView: () => void }) {
  return (
    <div className="group relative border hairline-strong bg-surface p-5 flex flex-col transition-all hover:border-primary hover:-translate-y-0.5 hover:shadow-card">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center border hairline-strong bg-background font-display font-bold text-base">
            {item.brand.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="font-display text-sm font-semibold uppercase tracking-wide leading-tight">
              {item.brand}
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              {item.category}
            </div>
          </div>
        </div>
        {item.year && (
          <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground border hairline px-2 py-0.5">
            {item.year}
          </span>
        )}
      </div>

      <h3 className="font-display text-lg font-semibold leading-tight mb-2">
        {item.title}
      </h3>
      <p className="text-sm text-muted-foreground leading-relaxed mb-6 flex-1">
        {item.description}
      </p>

      <div className="flex items-center gap-2 pt-4 border-t hairline">
        <button
          onClick={onView}
          className="flex-1 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-3 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors hover:bg-primary/90"
        >
          View Catalogue
          <ExternalLink size={14} />
        </button>
        <a
          href={item.pdf}
          download
          target="_blank"
          rel="noopener"
          className="inline-flex items-center justify-center border hairline-strong p-2.5 text-muted-foreground transition-colors hover:text-foreground hover:border-foreground"
          aria-label="Download PDF"
        >
          <Download size={14} />
        </a>
      </div>
    </div>
  );
}

function PdfViewer({ catalogue, onClose }: { catalogue: Catalogue; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-sm flex flex-col">
      <div className="flex items-center justify-between border-b hairline-strong bg-surface px-4 md:px-6 py-3 gap-4">
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
            {catalogue.brand} · {catalogue.category}
          </div>
          <div className="font-display text-sm md:text-base font-semibold uppercase tracking-wide truncate">
            {catalogue.title}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={catalogue.pdf}
            target="_blank"
            rel="noopener"
            className="hidden sm:inline-flex items-center gap-2 border hairline-strong px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
          >
            Open in tab <ExternalLink size={12} />
          </a>
          <a
            href={catalogue.pdf}
            download
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-3 py-2 text-[11px] font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors"
          >
            <Download size={12} /> Download
          </a>
          <button
            onClick={onClose}
            className="inline-flex items-center justify-center border hairline-strong p-2 text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
      </div>
      <div className="flex-1 bg-black/40">
        <iframe
          src={`${catalogue.pdf}#toolbar=1&navpanes=0&view=FitH`}
          title={catalogue.title}
          className="w-full h-full border-0"
        />
      </div>
    </div>
  );
}
