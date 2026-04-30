import { useMemo, useState } from "react";
import { catalogues, CATEGORIES, type Catalogue } from "@/data/catalogues";
import { FileText, Download, ArrowUpRight, Search } from "lucide-react";

interface Props {
  initialQuery?: string;
  showSearch?: boolean;
}

export function CatalogueGrid({ initialQuery = "", showSearch = true }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");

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
  }, [query, category]);

  return (
    <div>
      {showSearch && (
        <div className="relative mb-6">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter price lists by brand, category, or keyword…"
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
          {filtered.length} / {catalogues.length} results
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border hairline py-20 text-center text-muted-foreground">
          <FileText className="mx-auto mb-3 opacity-40" />
          <div className="text-sm">No price lists match your filters.</div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <CatalogueCard key={c.id} item={c} />
          ))}
        </div>
      )}
    </div>
  );
}

function CatalogueCard({ item }: { item: Catalogue }) {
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
        <a
          href={item.pdf}
          target="_blank"
          rel="noopener"
          className="flex-1 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-3 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors hover:bg-primary/90"
        >
          View Price List
          <ArrowUpRight size={14} />
        </a>
        <a
          href={item.pdf}
          download
          className="inline-flex items-center justify-center border hairline-strong p-2.5 text-muted-foreground transition-colors hover:text-foreground hover:border-foreground"
          aria-label="Download PDF"
        >
          <Download size={14} />
        </a>
      </div>
    </div>
  );
}
