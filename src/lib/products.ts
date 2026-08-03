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
  | "Meco"
  | "KPT";

export interface UnifiedProduct {
  id: string;
  brand: BrandName;
  sub_brand?: string | null;
  model_no: string;
  description: string;
  category: string | null;
  price: number | null;
  hsn_code: string | null;
  is_phased_out?: boolean;
}

interface BrandRow {
  id: string;
  model_no: string;
  description: string;
  price: number | null;
  hsn_code: string | null;
}

interface StanleyRow extends BrandRow {
  brand_name: string | null;
  category: string | null;
  base_price: number | null;
  is_phased_out: boolean | null;
}

type BrandTable =
  | "bosch_products"
  | "kristeel_products"
  | "multitec_products"
  | "de_neers_products"
  | "jhalani_products"
  | "meco_products";

async function searchBrandProducts(
  table: BrandTable | string,
  query: string,
  limit = 20,
): Promise<BrandRow[]> {
  const q = query.trim();
  if (!q) return [];
  const safe = q.replace(/[,%()]/g, " ").trim();
  if (!safe) return [];
  const pattern = `%${safe}%`;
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

export async function searchStanleyProducts(
  query: string,
  limit = 20,
): Promise<StanleyRow[]> {
  const q = query.trim();
  if (!q) return [];
  const safe = q.replace(/[,%()]/g, " ").trim();
  if (!safe) return [];
  const pattern = `%${safe}%`;
  const { data, error } = await (supabase as unknown as {
    from: (t: string) => {
      select: (cols: string) => {
        or: (s: string) => {
          order: (
            col: string,
            opts: { ascending: boolean },
          ) => {
            order: (
              col: string,
              opts: { ascending: boolean },
            ) => { limit: (n: number) => Promise<{ data: StanleyRow[] | null; error: unknown }> };
          };
        };
      };
    };
  })
    .from("stanley_products")
    .select(
      "id, model_no, description, price, hsn_code, brand_name, category, base_price, is_phased_out",
    )
    .or(`model_no.ilike.${pattern},description.ilike.${pattern},brand_name.ilike.${pattern}`)
    .order("is_phased_out", { ascending: true })
    .order("model_no", { ascending: true })
    .limit(limit);
  if (error) {
    console.error("[stanley_products] search error", error);
    return [];
  }
  return (data ?? []) as StanleyRow[];
}

function toUnified(prefix: string, brand: BrandName, rows: BrandRow[]): UnifiedProduct[] {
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

function stanleyToUnified(rows: StanleyRow[]): UnifiedProduct[] {
  return rows.map((r) => ({
    id: `s-${r.id}`,
    brand: "Stanley",
    sub_brand: r.brand_name ?? "Stanley",
    model_no: r.model_no,
    description: r.description,
    category: r.category ?? null,
    price:
      r.base_price != null ? Number(r.base_price) : r.price == null ? null : Number(r.price),
    hsn_code: r.hsn_code ?? null,
    is_phased_out: !!r.is_phased_out,
  }));
}

// ----- Dynamic registered brand tables -----

interface RegisteredBrand {
  company_name: string;
  table_name: string;
}
let _registeredCache: { at: number; rows: RegisteredBrand[] } | null = null;
const REGISTERED_TTL_MS = 30_000;

export async function getActiveBrandTables(): Promise<RegisteredBrand[]> {
  const now = Date.now();
  if (_registeredCache && now - _registeredCache.at < REGISTERED_TTL_MS) {
    return _registeredCache.rows;
  }
  const { data, error } = await (supabase as unknown as {
    from: (t: string) => {
      select: (cols: string) => {
        eq: (
          c: string,
          v: boolean,
        ) => Promise<{ data: RegisteredBrand[] | null; error: unknown }>;
      };
    };
  })
    .from("registered_brand_tables")
    .select("company_name, table_name")
    .eq("is_active", true);
  if (error) {
    console.error("[registered_brand_tables] fetch error", error);
    return _registeredCache?.rows ?? [];
  }
  const rows = (data ?? []) as RegisteredBrand[];
  _registeredCache = { at: now, rows };
  return rows;
}

export function invalidateRegisteredBrandsCache(): void {
  _registeredCache = null;
}

/** Search all brand tables in parallel. */
export async function searchAllProducts(
  query: string,
  limit = 20,
): Promise<UnifiedProduct[]> {
  const registered = await getActiveBrandTables();
  const [taparia, stanley, bosch, kristeel, multitec, deNeers, jhalani, meco, ...dynamic] =
    await Promise.all([
      searchTapariaProducts(query, limit),
      searchStanleyProducts(query, limit),
      searchBrandProducts("bosch_products", query, limit),
      searchBrandProducts("kristeel_products", query, limit),
      searchBrandProducts("multitec_products", query, limit),
      searchBrandProducts("de_neers_products", query, limit),
      searchBrandProducts("jhalani_products", query, limit),
      searchBrandProducts("meco_products", query, limit),
      ...registered.map((b) => searchBrandProducts(b.table_name, query, limit)),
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
  const dynamicUnified: UnifiedProduct[] = registered.flatMap((b, i) =>
    (dynamic[i] ?? []).map((r) => ({
      id: `dyn-${b.table_name}-${r.id}`,
      brand: b.company_name as BrandName,
      model_no: r.model_no,
      description: r.description,
      category: null,
      price: r.price == null ? null : Number(r.price),
      hsn_code: r.hsn_code ?? null,
    })),
  );
  const all = [
    ...t,
    ...stanleyToUnified(stanley),
    ...toUnified("b", "Bosch", bosch),
    ...toUnified("k", "Kristeel", kristeel),
    ...toUnified("mt", "Multitec", multitec),
    ...toUnified("dn", "De Neers", deNeers),
    ...toUnified("jh", "Jhalani", jhalani),
    ...toUnified("me", "Meco", meco),
    ...dynamicUnified,
  ];
  const seen = new Set<string>();
  return all.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
}
