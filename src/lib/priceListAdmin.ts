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

export const STANDARD_TABLE_NAMES = new Set(Object.values(STANDARD_TABLES));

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
]);

const GENERIC_SHEET_RE = /^sheet\d+$/i;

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

export interface BrandMatch {
  company_name: string;
  table_name: string;
  is_standard: boolean;
  exact: boolean;
}

export async function findMatchingBrand(input: string): Promise<BrandMatch | null> {
  const q = input.trim().toLowerCase();
  if (!q) return null;
  // Standard tables
  const candidates: BrandMatch[] = Object.entries(STANDARD_TABLES).map(
    ([company_name, table_name]) => ({
      company_name,
      table_name,
      is_standard: true,
      exact: false,
    }),
  );
  // Dynamic registered tables
  const { data } = await (supabase as unknown as {
    from: (t: string) => {
      select: (
        s: string,
      ) => {
        eq: (
          c: string,
          v: boolean,
        ) => Promise<{ data: Array<{ company_name: string; table_name: string }> | null }>;
      };
    };
  })
    .from("registered_brand_tables")
    .select("company_name, table_name")
    .eq("is_active", true);
  for (const r of data ?? []) {
    candidates.push({
      company_name: r.company_name,
      table_name: r.table_name,
      is_standard: false,
      exact: false,
    });
  }
  let best: BrandMatch | null = null;
  let bestDist = Infinity;
  for (const c of candidates) {
    const name = c.company_name.toLowerCase();
    const dist = levenshtein(q, name);
    if (dist < bestDist) {
      bestDist = dist;
      best = { ...c, exact: dist === 0 };
    }
  }
  if (best && bestDist <= 3) return best;
  return null;
}

// ---------- Excel parsing ----------

export interface ParsedSheet {
  name: string;
  headers: string[];
  rows: (string | number | null)[][];
  totalRows: number;
  /** True if heuristic auto-skipped this sheet. */
  autoSkipped: boolean;
  skipReason?: string;
}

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
      skipReason = "Sheet name flagged as non-product";
    } else if (headers.length < 3) {
      autoSkipped = true;
      skipReason = "Fewer than 3 columns";
    } else if (rows.length < 2) {
      autoSkipped = true;
      skipReason = "Fewer than 2 data rows";
    }
    return { name, headers, rows, totalRows: rows.length, autoSkipped, skipReason };
  });
}

// ---------- Column mapping ----------

export type FieldKey = "model_no" | "description" | "price" | "hsn_code" | "category";

export interface SheetMapping {
  model_no: number | null;
  description: number | null;
  price: number | null;
  hsn_code: number | null;
  category: number | null;
}

export const EMPTY_MAPPING: SheetMapping = {
  model_no: null,
  description: null,
  price: null,
  hsn_code: null,
  category: null,
};

export function autoMapHeaders(headers: string[]): SheetMapping {
  const m: SheetMapping = { ...EMPTY_MAPPING };
  headers.forEach((raw, i) => {
    const h = (raw || "").toLowerCase();
    if (!h) return;
    if (m.model_no == null && /(model|item\s*code|item\s*no|part|sku|code)/.test(h))
      m.model_no = i;
    if (m.description == null && /desc|product|name/.test(h)) m.description = i;
    if (m.price == null && /price|mrp|dlp|gsv|rate|cost/.test(h)) m.price = i;
    if (m.hsn_code == null && /hsn/.test(h)) m.hsn_code = i;
    if (m.category == null && /categor|type|group/.test(h)) m.category = i;
  });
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
): Record<string, unknown> | null {
  const get = (i: number | null): unknown => (i == null ? null : row[i] ?? null);
  const model = get(m.model_no);
  const desc = get(m.description);
  const price = cleanPrice(get(m.price));
  const modelStr = model == null ? "" : String(model).trim();
  const descStr = desc == null ? "" : String(desc).trim();
  if (!modelStr && !descStr) return null;
  const hsn = get(m.hsn_code);
  const cat = get(m.category);
  const categoryValue =
    cat != null && String(cat).trim()
      ? String(cat).trim()
      : GENERIC_SHEET_RE.test(sheetName)
        ? null
        : sheetName;
  return {
    model_no: modelStr,
    description: descStr,
    price,
    hsn_code: hsn == null || String(hsn).trim() === "" ? null : String(hsn).trim(),
    category: categoryValue,
    brand: companyName,
  };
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

export function newTableName(companyName: string): string {
  const slug = slugifyCompany(companyName);
  const now = new Date();
  const month = MONTHS[now.getMonth()];
  const year = now.getFullYear();
  return `${slug}_products_${month}_${year}`;
}

// ---------- Supabase admin ops ----------

type AnyRow = Record<string, unknown>;
const sb = supabase as unknown as {
  from: (t: string) => {
    select: (s: string, opts?: { count?: "exact"; head?: boolean }) => {
      eq?: (c: string, v: unknown) => unknown;
      order?: (c: string, o: { ascending: boolean }) => unknown;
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

const NIL_UUID = "00000000-0000-0000-0000-000000000000";

async function clearTableRows(tableName: string): Promise<{ error: unknown }> {
  // Supabase JS blocks unfiltered DELETE. Use a filter that matches every real row.
  const { error } = await sb.from(tableName).delete().neq("id", NIL_UUID);
  return { error };
}

async function fetchAllRows(tableName: string): Promise<AnyRow[]> {
  const { data, error } = (await (
    sb.from(tableName).select("*") as unknown as Promise<{ data: AnyRow[] | null; error: unknown }>
  )) as { data: AnyRow[] | null; error: unknown };
  if (error) {
    console.error(`[fetchAllRows ${tableName}]`, error);
    return [];
  }
  return data ?? [];
}

async function logHistory(entry: {
  company_name: string;
  table_name: string;
  action: string;
  rows_before?: AnyRow[] | null;
  rows_after?: AnyRow[] | null;
}): Promise<void> {
  const { error } = await sb.from("price_list_history").insert([
    {
      company_name: entry.company_name,
      table_name: entry.table_name,
      action: entry.action,
      rows_before: entry.rows_before ?? null,
      rows_after: entry.rows_after ?? null,
    },
  ]);
  if (error) console.error("[history insert]", error);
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

export async function importPriceList(opts: {
  companyName: string;
  overwriteOf?: BrandMatch | null;
  plans: SheetImportPlan[];
}): Promise<ImportResult> {
  const { companyName, overwriteOf, plans } = opts;
  // Build rows per sheet
  const built = plans.map((p) => {
    const rows: AnyRow[] = [];
    let failed: string | undefined;
    try {
      for (const r of p.sheet.rows) {
        const norm = normalizeRow(r, p.mapping, p.sheet.name, companyName);
        if (norm) rows.push(norm);
      }
    } catch (e) {
      failed = (e as Error).message;
    }
    return { sheet: p.sheet.name, rows, failed };
  });

  let tableName: string;
  let action: "overwrite" | "create";
  let rowsBefore: AnyRow[] | null = null;

  if (overwriteOf) {
    tableName = overwriteOf.table_name;
    action = "overwrite";
    rowsBefore = await fetchAllRows(tableName);
    const { error: delErr } = await sb.rpc("delete_all_rows", { p_table_name: tableName });
    if (delErr) throw new Error(`Failed to clear table: ${(delErr as Error).message}`);
  } else {
    tableName = newTableName(companyName);
    action = "create";
    const { error: createErr } = await sb.rpc("create_brand_table", { p_table_name: tableName });
    if (createErr) throw new Error(`Failed to create table: ${(createErr as Error).message}`);
  }

  const perSheet: ImportResult["perSheet"] = [];
  let totalInserted = 0;
  const allInserted: AnyRow[] = [];
  for (const b of built) {
    if (b.failed) {
      perSheet.push({ sheet: b.sheet, inserted: 0, error: b.failed });
      continue;
    }
    if (b.rows.length === 0) {
      perSheet.push({ sheet: b.sheet, inserted: 0 });
      continue;
    }
    // Batch insert in chunks of 500
    let inserted = 0;
    let errMsg: string | undefined;
    for (let i = 0; i < b.rows.length; i += 500) {
      const chunk = b.rows.slice(i, i + 500);
      const { error } = await sb.from(tableName).insert(chunk);
      if (error) {
        errMsg = (error as Error).message ?? String(error);
        break;
      }
      inserted += chunk.length;
      allInserted.push(...chunk);
    }
    perSheet.push({ sheet: b.sheet, inserted, error: errMsg });
    totalInserted += inserted;
  }

  if (action === "create") {
    // Register the new dynamic table
    const { error: regErr } = await sb.from("registered_brand_tables").insert([
      { company_name: companyName, table_name: tableName, is_active: true },
    ]);
    if (regErr) console.error("[register table]", regErr);
  }

  await logHistory({
    company_name: companyName,
    table_name: tableName,
    action,
    rows_before: rowsBefore,
    rows_after: allInserted,
  });

  invalidateRegisteredBrandsCache();
  return { perSheet, totalInserted, tableName, companyName, action };
}

// ---------- History / undo / delete-brand ----------

export interface HistoryRow {
  id: string;
  company_name: string;
  table_name: string;
  action: string;
  rows_before: AnyRow[] | null;
  rows_after: AnyRow[] | null;
  performed_at: string;
}

export async function fetchHistory(limit = 50): Promise<HistoryRow[]> {
  const { data, error } = (await ((
    sb.from("price_list_history").select("*") as unknown as {
      order: (c: string, o: { ascending: boolean }) => {
        limit: (n: number) => Promise<{ data: HistoryRow[] | null; error: unknown }>;
      };
    }
  )
    .order("performed_at", { ascending: false })
    .limit(limit))) as { data: HistoryRow[] | null; error: unknown };
  if (error) {
    console.error("[fetchHistory]", error);
    return [];
  }
  return data ?? [];
}

/** Undo the most recent non-undo history entry. */
export async function undoLast(): Promise<{ ok: boolean; message: string }> {
  const history = await fetchHistory(5);
  const last = history.find((h) => h.action !== "undo");
  if (!last) return { ok: false, message: "Nothing to undo." };
  // Reject if a newer undo already happened for this entry
  const newerUndo = history.find(
    (h) => h.action === "undo" && new Date(h.performed_at) > new Date(last.performed_at),
  );
  if (newerUndo) return { ok: false, message: "Last change already undone." };

  if (last.action === "create") {
    // Drop the new table + unregister
    const { error: dropErr } = await sb.rpc("drop_brand_table", {
      p_table_name: last.table_name,
    });
    if (dropErr) return { ok: false, message: `Drop failed: ${(dropErr as Error).message}` };
    await sb.from("registered_brand_tables").delete().eq("table_name", last.table_name);
  } else if (last.action === "overwrite" || last.action === "delete") {
    // Restore rows_before
    const { error: clrErr } = await sb.rpc("delete_all_rows", {
      p_table_name: last.table_name,
    });
    if (clrErr) return { ok: false, message: `Clear failed: ${(clrErr as Error).message}` };
    const restore = (last.rows_before ?? []).map((r) => {
      // Drop id so DB regenerates; keep other fields
      const { id: _omit, created_at: _ca, ...rest } = r as AnyRow & {
        id?: string;
        created_at?: string;
      };
      return rest;
    });
    if (restore.length > 0) {
      for (let i = 0; i < restore.length; i += 500) {
        const chunk = restore.slice(i, i + 500);
        const { error } = await sb.from(last.table_name).insert(chunk);
        if (error) return { ok: false, message: `Restore failed: ${(error as Error).message}` };
      }
    }
    // If delete had also flipped is_active false, re-enable
    if (last.action === "delete") {
      await sb
        .from("registered_brand_tables")
        .update({ is_active: true })
        .eq("table_name", last.table_name);
    }
  } else {
    return { ok: false, message: `Action '${last.action}' is not undoable.` };
  }

  await logHistory({
    company_name: last.company_name,
    table_name: last.table_name,
    action: "undo",
    rows_before: null,
    rows_after: null,
  });
  invalidateRegisteredBrandsCache();
  return { ok: true, message: `Undid ${last.action} for ${last.company_name}.` };
}

export interface BrandSummary {
  company_name: string;
  table_name: string;
  is_standard: boolean;
  product_count: number;
  last_updated: string | null;
}

export async function listActiveBrands(): Promise<BrandSummary[]> {
  const summaries: BrandSummary[] = [];
  // Standard
  for (const [company_name, table_name] of Object.entries(STANDARD_TABLES)) {
    summaries.push({
      company_name,
      table_name,
      is_standard: true,
      product_count: 0,
      last_updated: null,
    });
  }
  // Dynamic
  const { data } = await (sb.from("registered_brand_tables").select(
    "company_name, table_name, created_at",
  ) as unknown as {
    eq: (
      c: string,
      v: boolean,
    ) => Promise<{
      data: Array<{ company_name: string; table_name: string; created_at: string }> | null;
    }>;
  }).eq("is_active", true);
  for (const r of data ?? []) {
    summaries.push({
      company_name: r.company_name,
      table_name: r.table_name,
      is_standard: false,
      product_count: 0,
      last_updated: r.created_at,
    });
  }
  // Counts
  await Promise.all(
    summaries.map(async (s) => {
      const { data: c } = await sb.rpc("count_table_rows", { p_table_name: s.table_name });
      s.product_count = typeof c === "number" ? c : Number(c ?? 0);
    }),
  );
  return summaries;
}

export async function deleteBrand(b: BrandSummary): Promise<{ ok: boolean; message: string }> {
  const rowsBefore = await fetchAllRows(b.table_name);
  const { error: delErr } = await sb.rpc("delete_all_rows", { p_table_name: b.table_name });
  if (delErr) return { ok: false, message: (delErr as Error).message };
  if (!b.is_standard) {
    await sb
      .from("registered_brand_tables")
      .update({ is_active: false })
      .eq("table_name", b.table_name);
  }
  await logHistory({
    company_name: b.company_name,
    table_name: b.table_name,
    action: "delete",
    rows_before: rowsBefore,
    rows_after: null,
  });
  invalidateRegisteredBrandsCache();
  return { ok: true, message: `Deleted ${rowsBefore.length} products for ${b.company_name}.` };
}
