import { useEffect, useState } from "react";
import { useDebounced } from "@/hooks/useDebounced";
import { formatINR } from "@/lib/taparia";
import { searchAllProducts, type UnifiedProduct } from "@/lib/products";
import { brandBadgeClass } from "@/lib/brand";
import { useT } from "@/lib/i18n";

interface Props {
  query: string;
}

/**
 * Live price search results across Taparia + Stanley for the homepage hero search bar.
 */
export function TapariaPriceResults({ query }: Props) {
  const t = useT();
  const debounced = useDebounced(query, 400);
  const [rows, setRows] = useState<UnifiedProduct[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const q = debounced.trim();
    if (q.length < 2) {
      setRows([]);
      return;
    }
    setLoading(true);
    searchAllProducts(q, 20).then((res) => {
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
          {t("live_taparia")}
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          {loading ? t("live_searching") : `${rows.length} match${rows.length === 1 ? "" : "es"}`}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-background/40">
            <tr className="text-left font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              <th className="px-4 py-2.5">Brand</th>
              <th className="px-4 py-2.5">{t("th_modelNo")}</th>
              <th className="px-4 py-2.5">{t("th_description")}</th>
              <th className="px-4 py-2.5">{t("th_category")}</th>
              <th className="px-4 py-2.5 text-right">{t("th_price")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const phased = r.is_phased_out === true;
              const subBrand = r.sub_brand && r.sub_brand !== r.brand ? r.sub_brand : null;
              return (
                <tr
                  key={r.id}
                  className={`border-t hairline hover:bg-background/40 transition-colors ${phased ? "opacity-70" : ""}`}
                >
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`font-mono text-[9px] uppercase tracking-[0.2em] px-1.5 py-0.5 ${brandBadgeClass(r.brand)}`}>{r.brand}</span>
                      {subBrand && (
                        <span className="font-mono text-[9px] uppercase tracking-[0.15em] px-1.5 py-0.5 bg-foreground/10 text-foreground/80 border hairline">
                          {subBrand}
                        </span>
                      )}
                      {phased && (
                        <span className="font-mono text-[9px] uppercase tracking-[0.15em] px-1.5 py-0.5 bg-red-600 text-white">
                          Phased Out
                        </span>
                      )}
                    </div>
                  </td>
                  <td className={`px-4 py-2.5 font-mono text-xs ${phased ? "line-through text-muted-foreground" : ""}`}>{r.model_no}</td>
                  <td className="px-4 py-2.5">{r.description}</td>
                  <td className="px-4 py-2.5 text-muted-foreground text-xs">
                    {r.category ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                    {formatINR(r.price)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
