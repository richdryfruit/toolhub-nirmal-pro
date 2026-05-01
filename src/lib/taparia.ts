import { supabase } from "@/integrations/supabase/client";

export interface TapariaProduct {
  id: string;
  model_no: string;
  description: string;
  category: string | null;
  price: number | null;
  sheet: string;
}

/**
 * Search taparia_products by partial match on model_no OR description.
 * Returns up to `limit` rows. Empty query returns [].
 */
export async function searchTapariaProducts(
  query: string,
  limit = 20,
): Promise<TapariaProduct[]> {
  const q = query.trim();
  if (!q) return [];
  // Escape % and , for PostgREST or-filter
  const safe = q.replace(/[,%()]/g, " ").trim();
  if (!safe) return [];
  const pattern = `%${safe}%`;
  const { data, error } = await supabase
    .from("taparia_products")
    .select("id, model_no, description, category, price, sheet")
    .or(`model_no.ilike.${pattern},description.ilike.${pattern}`)
    .order("model_no", { ascending: true })
    .limit(limit);
  if (error) {
    console.error("[taparia] search error", error);
    return [];
  }
  return (data ?? []) as TapariaProduct[];
}

export function formatINR(n: number | null | undefined): string {
  if (n == null || isNaN(Number(n))) return "—";
  return `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
