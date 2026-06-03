import { supabase } from "@/integrations/supabase/client";
import { searchTapariaProducts, type TapariaProduct } from "@/lib/taparia";

export type BrandName =
  | "Taparia"
  | "Stanley"
  | "Bosch"
  | "Kristeel"
  | "Multitec"
  | "De Neers"
  | "Jhalani"
  | "Meco";

export interface UnifiedProduct {
  id: string;
  brand: BrandName;
  model_no: string;
  description: string;
  category: string | null;
  price: number | null;
  hsn_code: string | null;
}

interface BrandRow {
  id: string;
  model_no: string;
  description: string;
  price: number | null;
  hsn_code: string | null;
}

type BrandTable =
  | "stanley_products"
  | "bosch_products"
  | "kristeel_products"
  | "multitec_products"
  | "de_neers_products"
  | "jhalani_products"
  | "meco_products";

async function searchBrandProducts(
  table: BrandTable,
  query: string,
  limit = 20,
): Promise<BrandRow[]> {
  const q = query.trim();
  if (!q) return [];
  const safe = q.replace(/[,%()]/g, " ").trim();
  if (!safe) return [];
  const pattern = `%${safe}%`;
  // Use any-cast for tables not yet in generated types; runtime is fine.
  const { data, error } = await (supabase as unknown as {
    from: (t: string) => {
      select: (cols: string) => {
        or: (s: string) => {
          order: (
            col: string,
            opts: { ascending: boolean },
          ) => { limit: (n: number) => Promise<{ data: BrandRow[] | null; error: unknown }> };
        };
      };
    };
  })
    .from(table)
    .select("id, model_no, description, price, hsn_code")
    .or(`model_no.ilike.${pattern},description.ilike.${pattern}`)
    .order("model_no", { ascending: true })
    .limit(limit);
  if (error) {
    console.error(`[${table}] search error`, error);
    return [];
  }
  return (data ?? []) as BrandRow[];
}

function toUnified(
  prefix: string,
  brand: BrandName,
  rows: BrandRow[],
): UnifiedProduct[] {
  return rows.map((r) => ({
    id: `${prefix}-${r.id}`,
    brand,
    model_no: r.model_no,
    description: r.description,
    category: null,
    price: r.price == null ? null : Number(r.price),
    hsn_code: r.hsn_code ?? null,
  }));
}

/** Search all brand tables in parallel. Up to `limit` per brand. */
export async function searchAllProducts(
  query: string,
  limit = 20,
): Promise<UnifiedProduct[]> {
  const [taparia, stanley, bosch, kristeel, multitec, deNeers, jhalani, meco] =
    await Promise.all([
      searchTapariaProducts(query, limit),
      searchBrandProducts("stanley_products", query, limit),
      searchBrandProducts("bosch_products", query, limit),
      searchBrandProducts("kristeel_products", query, limit),
      searchBrandProducts("multitec_products", query, limit),
      searchBrandProducts("de_neers_products", query, limit),
      searchBrandProducts("jhalani_products", query, limit),
      searchBrandProducts("meco_products", query, limit),
    ]);
  const t: UnifiedProduct[] = taparia.map((r: TapariaProduct) => ({
    id: `t-${r.id}`,
    brand: "Taparia",
    model_no: r.model_no,
    description: r.description,
    category: r.category ?? (r.sheet === "non_sparking" ? "Non-Sparking" : null),
    price: r.price == null ? null : Number(r.price),
    hsn_code: null,
  }));
  const all = [
    ...t,
    ...toUnified("s", "Stanley", stanley),
    ...toUnified("b", "Bosch", bosch),
    ...toUnified("k", "Kristeel", kristeel),
    ...toUnified("mt", "Multitec", multitec),
    ...toUnified("dn", "De Neers", deNeers),
    ...toUnified("jh", "Jhalani", jhalani),
    ...toUnified("me", "Meco", meco),
  ];
  // Dedupe by id (prefix ensures cross-brand uniqueness; this also guards intra-brand dupes).
  const seen = new Set<string>();
  return all.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
}
