import { supabase } from "@/integrations/supabase/client";
import { searchTapariaProducts, type TapariaProduct } from "@/lib/taparia";

export type BrandName = "Taparia" | "Stanley" | "Bosch" | "Kristeel";

export interface UnifiedProduct {
  id: string;
  brand: BrandName;
  model_no: string;
  description: string;
  category: string | null;
  price: number | null;
  hsn_code: string | null;
}

interface StanleyRow {
  id: string;
  model_no: string;
  description: string;
  price: number | null;
  hsn_code: string | null;
}

async function searchBrandProducts(
  table: "stanley_products" | "bosch_products" | "kristeel_products",
  query: string,
  limit = 20,
): Promise<StanleyRow[]> {
  const q = query.trim();
  if (!q) return [];
  const safe = q.replace(/[,%()]/g, " ").trim();
  if (!safe) return [];
  const pattern = `%${safe}%`;
  const { data, error } = await supabase
    .from(table)
    .select("id, model_no, description, price, hsn_code")
    .or(`model_no.ilike.${pattern},description.ilike.${pattern}`)
    .order("model_no", { ascending: true })
    .limit(limit);
  if (error) {
    console.error(`[${table}] search error`, error);
    return [];
  }
  return (data ?? []) as StanleyRow[];
}

/** Search Taparia + Stanley + Bosch + Kristeel in parallel. Up to `limit` per brand. */
export async function searchAllProducts(
  query: string,
  limit = 20,
): Promise<UnifiedProduct[]> {
  const [taparia, stanley, bosch, kristeel] = await Promise.all([
    searchTapariaProducts(query, limit),
    searchBrandProducts("stanley_products", query, limit),
    searchBrandProducts("bosch_products", query, limit),
    searchBrandProducts("kristeel_products", query, limit),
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
  const s: UnifiedProduct[] = stanley.map((r) => ({
    id: `s-${r.id}`,
    brand: "Stanley",
    model_no: r.model_no,
    description: r.description,
    category: null,
    price: r.price == null ? null : Number(r.price),
    hsn_code: r.hsn_code ?? null,
  }));
  const b: UnifiedProduct[] = bosch.map((r) => ({
    id: `b-${r.id}`,
    brand: "Bosch",
    model_no: r.model_no,
    description: r.description,
    category: null,
    price: r.price == null ? null : Number(r.price),
    hsn_code: r.hsn_code ?? null,
  }));
  const k: UnifiedProduct[] = kristeel.map((r) => ({
    id: `k-${r.id}`,
    brand: "Kristeel",
    model_no: r.model_no,
    description: r.description,
    category: null,
    price: r.price == null ? null : Number(r.price),
    hsn_code: r.hsn_code ?? null,
  }));
  return [...t, ...s, ...b, ...k];
}
