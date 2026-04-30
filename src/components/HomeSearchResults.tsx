import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { catalogues, type Catalogue } from "@/data/catalogues";
import { ArrowUpRight, FileText, Loader2 } from "lucide-react";

interface PriceRow {
  id: string;
  brand: string;
  model_no: string;
  standard_qty: string | null;
  price: string | null;
}

interface Props {
  query: string;
}

// Debounce hook
function useDebounced<T>(value: T, delay = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export function HomeSearchResults({ query }: Props) {
  const debounced = useDebounced(query.trim(), 300);
  const [prices, setPrices] = useState<PriceRow[]>([]);
  const [loading, setLoading] = useState(false);

  // Filter catalogues client-side (existing behaviour)
  const filteredCatalogues: Catalogue[] = useMemo(() => {
    const q = debounced.toLowerCase();
    if (!q) return [];
    return catalogues.filter(
      (c) =>
        c.brand.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q),
    );
  }, [debounced]);

  // Fetch price rows from Supabase
  useEffect(() => {
    if (!debounced || debounced.length < 2) {
      setPrices([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const escaped = debounced.replace(/[%_,]/g, (m) => `\\${m}`);
    const pattern = `%${escaped}%`;
    (supabase
      .from("price_list")
      .select("id,brand,model_no,standard_qty,price")
      .or(`brand.ilike.${pattern},model_no.ilike.${pattern},company.ilike.${pattern}`)
      .limit(50) as unknown as Promise<{ data: PriceRow[] | null; error: unknown }>)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.error("Price search error", error);
          setPrices([]);
        } else {
          setPrices((data ?? []) as PriceRow[]);
        }
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  if (!debounced || debounced.length < 2) return null;

  return (
    <div className="mt-10 space-y-10">
      {/* PRICE RESULTS */}
      {(loading || prices.length > 0) && (
        <div>
          <div className="flex items-baseline justify-between mb-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary">
              Price Results
              {!loading && (
                <span className="ml-2 text-muted-foreground">
                  · {prices.length}
                  {prices.length === 50 ? "+" : ""}
                </span>
              )}
            </div>
            {loading && (
              <Loader2 size={14} className="animate-spin text-muted-foreground" />
            )}
          </div>

          {prices.length > 0 && (
            <div className="border hairline-strong bg-surface overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b hairline-strong bg-background/40">
                      <th className="text-left font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground px-4 py-3">
                        Brand
                      </th>
                      <th className="text-left font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground px-4 py-3">
                        Model No
                      </th>
                      <th className="text-left font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground px-4 py-3">
                        Std Qty
                      </th>
                      <th className="text-right font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground px-4 py-3">
                        Price (₹)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {prices.map((row) => {
                      const isOnRequest =
                        !row.price ||
                        row.price.trim() === "-" ||
                        row.price.trim() === "";
                      return (
                        <tr
                          key={row.id}
                          className="border-b hairline last:border-b-0 transition-colors hover:bg-primary/10"
                        >
                          <td className="px-4 py-3 font-display font-semibold uppercase tracking-wide text-foreground">
                            {row.brand}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-foreground">
                            {row.model_no}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {row.standard_qty || "—"}
                          </td>
                          <td
                            className={
                              "px-4 py-3 text-right font-mono " +
                              (isOnRequest
                                ? "text-muted-foreground italic text-xs"
                                : "font-semibold text-foreground")
                            }
                          >
                            {isOnRequest ? "Price on Request" : row.price}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {prices.length === 50 && (
                <div className="px-4 py-3 border-t hairline text-xs text-muted-foreground font-mono uppercase tracking-wider bg-background/40">
                  Showing first 50 matches — refine your search for more specific
                  results.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* PRICE LIST RESULTS (catalogues) */}
      {filteredCatalogues.length > 0 && (
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-4">
            Price List Results
            <span className="ml-2 text-muted-foreground">
              · {filteredCatalogues.length}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCatalogues.map((c) => (
              <a
                key={c.id}
                href={c.pdf}
                target="_blank"
                rel="noopener"
                className="group border hairline-strong bg-surface p-4 flex items-start gap-3 transition-all hover:border-primary hover:-translate-y-0.5"
              >
                <FileText
                  className="text-primary shrink-0 mt-0.5"
                  size={18}
                  strokeWidth={1.5}
                />
                <div className="flex-1 min-w-0">
                  <div className="font-display text-sm font-semibold uppercase tracking-wide truncate">
                    {c.brand}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {c.title}
                  </div>
                </div>
                <ArrowUpRight
                  size={14}
                  className="text-muted-foreground group-hover:text-primary shrink-0"
                />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* No results at all */}
      {!loading &&
        prices.length === 0 &&
        filteredCatalogues.length === 0 && (
          <div className="border hairline py-10 text-center">
            <div className="text-sm text-muted-foreground">
              No matches for{" "}
              <span className="font-mono text-foreground">"{debounced}"</span>.
            </div>
            <Link
              to="/catalogues"
              className="inline-block mt-3 text-xs font-semibold uppercase tracking-wider text-primary"
            >
              Browse all price lists →
            </Link>
          </div>
        )}
    </div>
  );
}
