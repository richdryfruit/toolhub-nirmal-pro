import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";
import { invalidateRegisteredBrandsCache } from "@/lib/products";

// ---------- Constants ----------

export const STANDARD_TABLES: Record<string, string> = {
  Taparia: "taparia_products",
  Stanley: "stanley_products",
  Bosch: "bosch_products",
  Kristeel: "kristeel_products",
  Multitec: "multitec_products",
  "De Neers": "de_neers_products",
  Jhalani: "jhalani_products",
  Meco: "meco_products",
};

const SKIP_SHEET_NAMES = new Set([
  "cover",
  "instructions",
  "notes",
  "index",
  "summary",
  "read me",
  "readme",
  "phased-out skus",
  "phased out skus",
  "spare parts",
  "spares",
]);

const GENERIC_SHEET_RE = /^sheet\d+$/i;

const NIL_UUID = "00000000-0000-0000-0000-000000000000";

// ---------- Types ----------

export type FieldKey =
  | "model_no"
  | "item_name"
  | "description"
  | "price"
  | "hsn_code"
  | "category"
  | "brand";

export interface SheetMapping {
  model_no: number | null;
  item_name: number | null;
  description: number | null;
  price: number | null;
  hsn_code: number | null;
  category: number | null;
  brand: number | null;
}

export const EMPTY_MAPPING: SheetMapping = {
  model_no: null,
  item_name: null,
  description: null,
  price: null,
  hsn_code: null,
  category: null,
  brand: null,
};

export interface ParsedSheet {
  name: string;
  headers: string[];
  rows: (string | number | null)[][];
  totalRows: number;
  autoSkipped: boolean;
  skipReason?: string;
}

export interface BrandMatch {
  company_name: string;
  table_name: string;
  is_standard: boolean;
  exact: boolean;
  product_count: number;
}

export interface SheetImportPlan {
  sheet: ParsedSheet;
  mapping: SheetMapping;
}

export interface ImportResult {
  perSheet: Array<{ sheet: string; inserted: number; error?: string }>;
  totalInserted: number;
  tableName: string;
  companyName: string;
  action: "overwrite" | "create";
}

// ---------- Fuzzy matching ----------

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const prev = new Array(n + 1).fill(0);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    let curr = i;
    for (let j = 1; j <= n; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      const next = Math.min(curr + 1, prev[j] + 1, prev[j - 1] + cost);
      prev[j - 1] = curr;
      curr = next;
    }
    prev[n] = curr;
  }
  return prev[n];
}

type AnyRow = Record<string, unknown>;
const sb = supabase as unknown as {
  from: (t: string) => {
    select: (
      s: string,
      opts?: { count?: "exact"; head?: boolean },
    ) => {
      eq?: (c: string, v: unknown) => unknown;
    };
    insert: (rows: AnyRow[]) => Promise<{ error: unknown }>;
    update: (patch: AnyRow) => {
      eq: (c: string, v: unknown) => Promise<{ error: unknown }>;
    };
    delete: () => {
      eq: (c: string, v: unknown) => Promise<{ error: unknown }>;
      neq: (c: string, v: unknown) => Promise<{ error: unknown }>;
    };
  };
  rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
};

async function countRows(tableName: string): Promise<number> {
  const { data } = await sb.rpc("count_table_rows", { p_table_name: tableName });
  return typeof data === "number" ? data : Number(data ?? 0);
}

export async function findMatchingBrand(input: string): Promise<BrandMatch | null> {
  const q = input.trim().toLowerCase();
  if (q.length < 2) return null;

  const candidates: Array<Omit<BrandMatch, "product_count" | "exact">> = Object.entries(
    STANDARD_TABLES,
  ).map(([company_name, table_name]) => ({
    company_name,
    table_name,
    is_standard: true,
  }));

  const { data } = (await (sb.from("registered_brand_tables").select(
    "company_name, table_name",
  ) as unknown as {
    eq: (
      c: string,
      v: boolean,
    ) => Promise<{ data: Array<{ company_name: string; table_name: string }> | null }>;
  }).eq("is_active", true)) as {
    data: Array<{ company_name: string; table_name: string }> | null;
  };
  for (const r of data ?? []) {
    candidates.push({
      company_name: r.company_name,
      table_name: r.table_name,
      is_standard: false,
    });
  }

  let best: (typeof candidates)[number] | null = null;
  let bestDist = Infinity;
  for (const c of candidates) {
    const dist = levenshtein(q, c.company_name.toLowerCase());
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  if (!best || bestDist > 3) return null;
  const product_count = await countRows(best.table_name).catch(() => 0);
  return { ...best, exact: bestDist === 0, product_count };
}

// ---------- Excel parsing ----------

export async function parseWorkbook(file: File): Promise<ParsedSheet[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  return wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const raw = XLSX.utils.sheet_to_json<(string | number | null)[]>(ws, {
      header: 1,
      defval: null,
      blankrows: false,
    });
    const headers = ((raw[0] as (string | number | null)[]) ?? []).map((h) =>
      String(h ?? "").trim(),
    );
    const rows = raw.slice(1) as (string | number | null)[][];
    const lower = name.toLowerCase().trim();
    let autoSkipped = false;
    let skipReason: string | undefined;
    if (SKIP_SHEET_NAMES.has(lower)) {
      autoSkipped = true;
      skipReason = "Skipped — does not appear to contain product data";
    } else if (headers.length < 2) {
      autoSkipped = true;
      skipReason = "Skipped — fewer than 2 columns";
    } else if (rows.length < 1) {
      autoSkipped = true;
      skipReason = "Skipped — no data rows";
    }
    return { name, headers, rows, totalRows: rows.length, autoSkipped, skipReason };
  });
}

// ---------- Column mapping ----------

export function autoMapHeaders(headers: string[]): SheetMapping {
  const m: SheetMapping = { ...EMPTY_MAPPING };
  headers.forEach((raw, i) => {
    const h = (raw || "").toLowerCase();
    if (!h) return;
    if (
      m.model_no == null &&
      /(model|item\s*code|part|sku|material\s*no|code)/.test(h) &&
      !/item\s*name|product\s*name/.test(h)
    )
      m.model_no = i;
    if (m.item_name == null && /(item\s*name|product\s*name|^name$)/.test(h)) m.item_name = i;
    if (m.description == null && /desc/.test(h)) m.description = i;
    if (m.price == null && /(price|mrp|dlp|gsv|rate|list\s*price|cost)/.test(h)) m.price = i;
    if (m.hsn_code == null && /hsn/.test(h)) m.hsn_code = i;
    if (m.category == null && /(group|categor|type|segment|sub)/.test(h)) m.category = i;
    if (m.brand == null && /brand/.test(h)) m.brand = i;
  });
  // If description missing but item_name mapped, fall back
  if (m.description == null && m.item_name != null) {
    m.description = m.item_name;
  }
  return m;
}

export function headersIdentical(sheets: ParsedSheet[]): boolean {
  if (sheets.length < 2) return true;
  const sig = (s: ParsedSheet) => s.headers.map((h) => h.trim().toLowerCase()).join("|");
  const first = sig(sheets[0]);
  return sheets.every((s) => sig(s) === first);
}

// ---------- Row normalisation ----------

function cleanPrice(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[₹,\s]/g, "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function normalizeRow(
  row: (string | number | null)[],
  m: SheetMapping,
  sheetName: string,
  companyName: string,
  targetHasItemName: boolean,
): AnyRow | null {
  const get = (i: number | null): unknown => (i == null ? null : row[i] ?? null);
  const str = (v: unknown) => (v == null ? "" : String(v).trim());
  const model = str(get(m.model_no));
  const itemName = str(get(m.item_name));
  const desc = str(get(m.description));
  const price = cleanPrice(get(m.price));
  if (!model && !desc && !itemName) return null;
  const hsn = str(get(m.hsn_code));
  const cat = str(get(m.category));
  const brandCell = str(get(m.brand));
  const category = cat || (GENERIC_SHEET_RE.test(sheetName) ? null : sheetName);
  const out: AnyRow = {
    model_no: model,
    description: desc || itemName,
    price,
    hsn_code: hsn || null,
    category,
    brand: brandCell || companyName,
  };
  if (targetHasItemName) out.item_name = itemName || null;
  return out;
}

// ---------- Table name builder ----------

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

export function slugifyCompany(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/^([0-9])/, "_$1");
}

export function newTableName(companyName: string, versioned: boolean): string {
  const slug = slugifyCompany(companyName);
  if (!versioned) return `${slug}_products`;
  const now = new Date();
  return `${slug}_products_${MONTHS[now.getMonth()]}_${now.getFullYear()}`;
}

// ---------- Supabase ops ----------

async function clearTableRows(tableName: string): Promise<{ error: unknown }> {
  const { error } = await sb.from(tableName).delete().neq("id", NIL_UUID);
  return { error };
}

// ---------- Import ----------

export interface ImportProgress {
  stage: "clearing" | "creating" | "inserting" | "registering" | "done";
  sheetIndex?: number;
  sheetCount?: number;
  sheetName?: string;
}

export async function importPriceList(opts: {
  companyName: string;
  overwriteOf?: BrandMatch | null;
  plans: SheetImportPlan[];
  onProgress?: (p: ImportProgress) => void;
}): Promise<ImportResult> {
  const { companyName, overwriteOf, plans, onProgress } = opts;

  let tableName: string;
  let action: "overwrite" | "create";
  let targetHasItemName: boolean;

  if (overwriteOf) {
    tableName = overwriteOf.table_name;
    action = "overwrite";
    // Standard tables don't have item_name; only dynamic ones do
    targetHasItemName = !overwriteOf.is_standard;
    onProgress?.({ stage: "clearing" });
    const { error: delErr } = await clearTableRows(tableName);
    if (delErr)
      throw new Error(
        `Failed to clear table: ${(delErr as { message?: string }).message ?? String(delErr)}`,
      );
  } else {
    // Enforce max 50
    const { data: countData } = (await (sb.from("registered_brand_tables").select(
      "id",
      { count: "exact", head: true },
    ) as unknown as {
      eq: (
        c: string,
        v: boolean,
      ) => Promise<{ count: number | null; error: unknown }>;
    }).eq("is_active", true)) as unknown as { count: number | null };
    void countData;
    tableName = newTableName(companyName, false);
    // Check if a same-slug table already registered; if so, use versioned name
    const { data: existing } = (await (sb.from("registered_brand_tables").select(
      "table_name",
    ) as unknown as {
      eq: (c: string, v: string) => Promise<{ data: Array<{ table_name: string }> | null }>;
    }).eq("table_name", tableName)) as { data: Array<{ table_name: string }> | null };
    if (existing && existing.length > 0) {
      tableName = newTableName(companyName, true);
    }
    action = "create";
    targetHasItemName = true;
    onProgress?.({ stage: "creating" });
    const { error: createErr } = await sb.rpc("create_brand_table", { p_table_name: tableName });
    if (createErr)
      throw new Error(
        `Failed to create table: ${(createErr as { message?: string }).message ?? String(createErr)}`,
      );
  }

  const perSheet: ImportResult["perSheet"] = [];
  let totalInserted = 0;

  for (let idx = 0; idx < plans.length; idx++) {
    const p = plans[idx];
    onProgress?.({
      stage: "inserting",
      sheetIndex: idx + 1,
      sheetCount: plans.length,
      sheetName: p.sheet.name,
    });
    const rows: AnyRow[] = [];
    try {
      for (const r of p.sheet.rows) {
        const norm = normalizeRow(r, p.mapping, p.sheet.name, companyName, targetHasItemName);
        if (norm) rows.push(norm);
      }
    } catch (e) {
      perSheet.push({ sheet: p.sheet.name, inserted: 0, error: (e as Error).message });
      continue;
    }
    if (rows.length === 0) {
      perSheet.push({ sheet: p.sheet.name, inserted: 0 });
      continue;
    }
    let inserted = 0;
    let errMsg: string | undefined;
    for (let i = 0; i < rows.length; i += 500) {
      const chunk = rows.slice(i, i + 500);
      const { error } = await sb.from(tableName).insert(chunk);
      if (error) {
        errMsg =
          (error as { message?: string }).message ?? String(error);
        console.error(`[import ${p.sheet.name}]`, error);
        break;
      }
      inserted += chunk.length;
    }
    perSheet.push({ sheet: p.sheet.name, inserted, error: errMsg });
    totalInserted += inserted;
  }

  if (action === "create") {
    onProgress?.({ stage: "registering" });
    const { error: regErr } = await sb
      .from("registered_brand_tables")
      .insert([{ company_name: companyName, table_name: tableName, is_active: true }]);
    if (regErr) console.error("[register brand table]", regErr);
  } else if (overwriteOf && !overwriteOf.is_standard) {
    // Touch created_at on overwrite
    await sb
      .from("registered_brand_tables")
      .update({ created_at: new Date().toISOString() })
      .eq("table_name", tableName);
  }

  invalidateRegisteredBrandsCache();
  onProgress?.({ stage: "done" });
  return { perSheet, totalInserted, tableName, companyName, action };
}
