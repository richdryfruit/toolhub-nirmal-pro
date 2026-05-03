import { useEffect, useState } from "react";
import { useDebounced } from "@/hooks/useDebounced";
import {
  searchTapariaProducts,
  formatINR,
  type TapariaProduct,
} from "@/lib/taparia";
import { useT } from "@/lib/i18n";

interface Props {
  query: string;
}

/**
 * Live Taparia price search results for the homepage hero search bar.
 * - 300ms debounce
 * - Max 20 rows
 * - Renders nothing when query is empty or no results.
 */
export function TapariaPriceResults({ query }: Props) {
  const t = useT();
  const debounced = useDebounced(query, 300);
  const [rows, setRows] = useState<TapariaProduct[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const q = debounced.trim();
    if (q.length < 2) {
      setRows([]);
      return;
    }
    setLoading(true);
    searchTapariaProducts(q, 20).then((res) => {
      if (cancelled) return;
      setRows(res);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  if (debounced.trim().length < 2) return null;
  if (!loading && rows.length === 0) return null;

  return (
    <div className="mt-6 border hairline-strong bg-surface">
      <div className="flex items-center justify-between border-b hairline px-4 py-3">
        <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
          Taparia Price List · Live Results
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          {loading ? "Searching…" : `${rows.length} match${rows.length === 1 ? "" : "es"}`}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-background/40">
            <tr className="text-left font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              <th className="px-4 py-2.5">Model No</th>
              <th className="px-4 py-2.5">Description</th>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5 text-right">Price</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                className="border-t hairline hover:bg-background/40 transition-colors"
              >
                <td className="px-4 py-2.5 font-mono text-xs">{r.model_no}</td>
                <td className="px-4 py-2.5">{r.description}</td>
                <td className="px-4 py-2.5 text-muted-foreground text-xs">
                  {r.category ?? (r.sheet === "non_sparking" ? "Non-Sparking" : "—")}
                </td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                  {formatINR(r.price)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
