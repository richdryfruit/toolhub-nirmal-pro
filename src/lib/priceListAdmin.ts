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
  KPT: "kpt_products",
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
  mrp: number | null;
  hsn_code: number | null;
  category: number | null;
  brand: number | null;
}

export const EMPTY_MAPPING: SheetMapping = {
  model_no: null,
  item_name: null,
  description: null,
  price: null,
  mrp: null,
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

export interface BrandTableOption {
  companyName: string;
  tableName: string;
  isStandard: boolean;
}

export interface UpdatePlan {
  companyName: string;
  tableName: string;
  fileName: string;
  sheets: SheetImportPlan[];
  columns: string[];
}

export interface ProductUpdate {
  id: string;
  model_no: string;
  description: string;
  patch: AnyRow;
  before: AnyRow;
  source: NormalizedProduct;
}

export interface NormalizedProduct {
  model_no: string;
  key: string;
  description: string;
  item_name?: string;
  price: number | null;
  mrp?: number | null;
  hsn_code?: string;
  category?: string;
  brandCell?: string;
  sheetName: string;
}

export interface DiffResult {
  updates: ProductUpdate[];
  newItems: NormalizedProduct[];
  changedModels: number;
  unchangedCount: number;
  notInNewListCount: number;
  preview: Array<{
    model_no: string;
    oldPrice: number | null;
    newPrice: number | null;
    priceChanged: boolean;
    percentChange: number | null;
    isNew: boolean;
  }>;
}

export interface PriceListHistoryEntry {
  id: string;
  company_name: string;
  table_name: string;
  file_name: string;
  performed_at: string;
  rows_before: AnyRow[];
  inserted_ids: string[];
  summary: { updated?: number; added?: number; unchanged?: number };
  undone_at: string | null;
}

const STANDARD_TABLE_COLUMNS: Record<string, string[]> = {
  taparia_products: ["id", "model_no", "description", "category", "price", "sheet"],
  stanley_products: [
    "id", "model_no", "hsn_code", "description", "price", "brand", "brand_name",
    "category", "base_price", "is_phased_out",
  ],
  bosch_products: ["id", "model_no", "description", "hsn_code", "price", "brand"],
  kristeel_products: ["id", "model_no", "description", "hsn_code", "price", "brand"],
  multitec_products: ["id", "model_no", "description", "hsn_code", "price", "brand"],
  de_neers_products: ["id", "model_no", "description", "hsn_code", "price", "brand"],
  jhalani_products: ["id", "model_no", "description", "hsn_code", "price", "brand"],
  meco_products: ["id", "model_no", "description", "hsn_code", "price", "brand"],
  kpt_products: [
    "id", "model_no", "item_name", "description", "price", "mrp", "hsn_code", "category", "brand",
  ],
};

const DYNAMIC_TABLE_COLUMNS = [
  "id", "model_no", "item_name", "description", "price", "hsn_code", "category", "brand",
];

const adminClient = supabase as unknown as {
  from: (table: string) => any;
  rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
};

export function normalizeModelKey(value: string): string {
  return value.trim().toUpperCase().replace(/[\s\-/\.]+/g, "");
}

export function cleanPrice(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[₹,\s]/g, "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export async function listPriceListBrands(): Promise<BrandTableOption[]> {
  const standard = Object.entries(STANDARD_TABLES).map(([companyName, tableName]) => ({
    companyName,
    tableName,
    isStandard: true,
  }));
  const { data, error } = await adminClient
    .from("registered_brand_tables")
    .select("company_name, table_name")
    .eq("is_active", true)
    .order("company_name", { ascending: true });
  if (error) throw new Error(error.message ?? "Could not load brand list.");
  const registered = (data ?? []).map((row: { company_name: string; table_name: string }) => ({
    companyName: row.company_name,
    tableName: row.table_name,
    isStandard: false,
  }));
  const byTable = new Map<string, BrandTableOption>();
  [...standard, ...registered].forEach((brand) => byTable.set(brand.tableName, brand));
  return [...byTable.values()].sort((a, b) => a.companyName.localeCompare(b.companyName));
}

export function getProductTableColumns(tableName: string, isStandard: boolean): string[] {
  if (!/^[a-z][a-z0-9_]*$/.test(tableName)) throw new Error("This brand table name is not valid.");
  const known = STANDARD_TABLE_COLUMNS[tableName];
  if (known) return known;
  if (isStandard) throw new Error("The selected standard brand table is not supported.");
  return DYNAMIC_TABLE_COLUMNS;
}

export async function detectPriceListBrand(
  fileName: string,
  sheets: ParsedSheet[],
): Promise<{ brand: BrandTableOption | null; confidence: number; source: string }> {
  const brands = await listPriceListBrands();
  const candidates: Array<{ value: string; source: string }> = [
    { value: fileName.replace(/\.(xlsx|xls|csv)$/i, "").replace(/[_-]+/g, " "), source: "file name" },
  ];
  for (const sheet of sheets.filter((item) => !item.autoSkipped)) {
    const mapping = autoMapHeaders(sheet.headers);
    if (mapping.brand != null) {
      const uniqueValues = new Set(
        sheet.rows.map((row) => String(row[mapping.brand ?? -1] ?? "").trim()).filter(Boolean),
      );
      for (const value of uniqueValues) candidates.push({ value, source: "brand column" });
    }
  }
  for (const sheet of sheets.filter((item) => !item.autoSkipped)) {
    candidates.push({ value: sheet.name.replace(/[_-]+/g, " "), source: "sheet name" });
  }

  const score = (candidate: string, brandName: string): number => {
    const a = candidate.toLowerCase().replace(/[^a-z0-9]/g, "");
    const b = brandName.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!a || !b) return 0;
    if (a === b) return 100;
    if (a.includes(b)) return Math.max(75, Math.round((b.length / a.length) * 100));
    const distance = levenshtein(a, b);
    return Math.max(0, Math.round((1 - distance / Math.max(a.length, b.length)) * 100));
  };

  for (const candidate of candidates) {
    const ranked = brands
      .map((brand) => ({ brand, confidence: score(candidate.value, brand.companyName) }))
      .sort((a, b) => b.confidence - a.confidence);
    const best = ranked[0];
    if (best && best.confidence >= 60) {
      return { brand: best.brand, confidence: best.confidence, source: candidate.source };
    }
  }
  return { brand: null, confidence: 0, source: "" };
}

function valueAt(row: (string | number | null)[], index: number | null): unknown {
  return index == null ? null : row[index] ?? null;
}

function nonEmpty(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function normalizeUpdateSheetRow(
  row: (string | number | null)[],
  sheet: ParsedSheet,
  mapping: SheetMapping,
): NormalizedProduct | null {
  const model_no = nonEmpty(valueAt(row, mapping.model_no));
  const key = normalizeModelKey(model_no);
  if (!key) return null;
  const itemName = nonEmpty(valueAt(row, mapping.item_name));
  const description = nonEmpty(valueAt(row, mapping.description)) || itemName;
  const priceValue = valueAt(row, mapping.price);
  const price = cleanPrice(priceValue);
  const mrp = cleanPrice(valueAt(row, mapping.mrp ?? null));
  const categoryCell = nonEmpty(valueAt(row, mapping.category));
  const category = categoryCell || (/^sheet\d+$/i.test(sheet.name) ? "" : sheet.name);
  return {
    model_no,
    key,
    description,
    ...(itemName ? { item_name: itemName } : {}),
    price,
    ...(mrp !== null ? { mrp } : {}),
    ...(nonEmpty(valueAt(row, mapping.hsn_code))
      ? { hsn_code: nonEmpty(valueAt(row, mapping.hsn_code)) }
      : {}),
    ...(category ? { category } : {}),
    ...(nonEmpty(valueAt(row, mapping.brand))
      ? { brandCell: nonEmpty(valueAt(row, mapping.brand)) }
      : {}),
    sheetName: sheet.name,
  };
}

function comparable(column: string, value: unknown): string | number | null {
  if (value == null || value === "") return null;
  if (["price", "base_price", "mrp"].includes(column)) {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  return String(value).trim();
}

export function computeDiff(plan: UpdatePlan, existingRows: AnyRow[]): DiffResult {
  const incomingByKey = new Map<string, NormalizedProduct>();
  for (const sheetPlan of plan.sheets) {
    for (const row of sheetPlan.sheet.rows) {
      const normalized = normalizeUpdateSheetRow(row, sheetPlan.sheet, sheetPlan.mapping);
      if (normalized) incomingByKey.set(normalized.key, normalized);
    }
  }

  const existingByKey = new Map<string, AnyRow[]>();
  for (const row of existingRows) {
    const key = normalizeModelKey(String(row.model_no ?? ""));
    if (!key) continue;
    const rows = existingByKey.get(key) ?? [];
    rows.push(row);
    existingByKey.set(key, rows);
  }

  const updates: ProductUpdate[] = [];
  const newItems: NormalizedProduct[] = [];
  const preview: DiffResult["preview"] = [];
  let unchangedCount = 0;
  let changedModels = 0;
  const productColumns = new Set(plan.columns);

  for (const incoming of incomingByKey.values()) {
    const matched = existingByKey.get(incoming.key) ?? [];
    if (!matched.length) {
      newItems.push(incoming);
      preview.push({
        model_no: incoming.model_no,
        oldPrice: null,
        newPrice: incoming.price,
        priceChanged: true,
        percentChange: null,
        isNew: true,
      });
      continue;
    }

    let modelChanged = false;
    let firstOldPrice: number | null = null;
    let priceChanged = false;
    for (const existing of matched) {
      const patch: AnyRow = {
        id: existing.id,
        model_no: existing.model_no,
        description: existing.description ?? "",
      };
      const before: AnyRow = {
        id: existing.id,
        model_no: existing.model_no,
        description: existing.description ?? "",
      };
      const fields: Array<[keyof NormalizedProduct, string]> = [
        ["description", "description"],
        ["item_name", "item_name"],
        ["price", "price"],
        ["mrp", "mrp"],
        ["hsn_code", "hsn_code"],
        ["category", "category"],
      ];
      for (const [sourceKey, column] of fields) {
        if (!productColumns.has(column)) continue;
        const value = incoming[sourceKey];
        if (value == null || (typeof value === "string" && value.trim() === "")) continue;
        if (comparable(column, existing[column]) === comparable(column, value)) continue;
        patch[column] = value;
        before[column] = existing[column] ?? null;
      if (column === "price" && productColumns.has("base_price")) {
          if (comparable("base_price", existing.base_price) !== comparable("base_price", value)) {
            patch.base_price = value;
            before.base_price = existing.base_price ?? null;
          }
        }
        modelChanged = true;
        if (column === "price") {
          priceChanged = true;
          if (firstOldPrice == null) firstOldPrice = cleanPrice(existing.price);
        }
      }
      if (Object.keys(patch).length > 3) {
        updates.push({
          id: String(existing.id),
          model_no: String(existing.model_no),
          description: String(existing.description ?? ""),
          patch,
          before,
          source: incoming,
        });
      }
    }
    if (modelChanged) {
      changedModels += 1;
      if (priceChanged) {
        const change = firstOldPrice == null || incoming.price == null
          ? null
          : firstOldPrice === 0
            ? (incoming.price === 0 ? 0 : null)
            : ((incoming.price - firstOldPrice) / Math.abs(firstOldPrice)) * 100;
        preview.push({
          model_no: incoming.model_no,
          oldPrice: firstOldPrice,
          newPrice: incoming.price,
          priceChanged: true,
          percentChange: change,
          isNew: false,
        });
      }
    } else {
      unchangedCount += 1;
    }
  }

  const notInNewListCount = [...existingByKey.keys()].filter((key) => !incomingByKey.has(key)).length;
  return { updates, newItems, changedModels, unchangedCount, notInNewListCount, preview };
}

function buildInsertRow(
  product: NormalizedProduct,
  plan: UpdatePlan,
  id: string,
): AnyRow {
  const columns = new Set(plan.columns);
  const row: AnyRow = {
    id,
    model_no: product.model_no,
    description: product.description,
  };
  if (columns.has("price")) row.price = product.price;
  if (columns.has("mrp") && product.mrp != null) row.mrp = product.mrp;
  if (columns.has("item_name") && product.item_name) row.item_name = product.item_name;
  if (columns.has("hsn_code") && product.hsn_code) row.hsn_code = product.hsn_code;
  if (columns.has("category") && product.category) row.category = product.category;
  if (columns.has("brand")) row.brand = product.brandCell || plan.companyName;
  if (columns.has("brand_name")) row.brand_name = product.brandCell || plan.companyName;
  if (columns.has("base_price")) row.base_price = product.price;
  if (columns.has("sheet")) row.sheet = product.sheetName;
  return row;
}

export async function fetchAllProductRows(tableName: string, columns: string[]): Promise<AnyRow[]> {
  const result: AnyRow[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await adminClient
      .from(tableName)
      .select(columns.join(","))
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message ?? `Could not read ${tableName}.`);
    const page = (data ?? []) as AnyRow[];
    result.push(...page);
    if (page.length < pageSize) return result;
  }
}

export async function previewPriceListUpdate(plan: UpdatePlan): Promise<DiffResult> {
  if (!plan.tableName || plan.tableName === newTableName(plan.companyName, false)) {
    return computeDiff(plan, []);
  }
  const existingRows = await fetchAllProductRows(plan.tableName, plan.columns);
  return computeDiff(plan, existingRows);
}

export interface UpdateProgress {
  stage: "snapshot" | "updating" | "inserting" | "registering" | "done";
  completed: number;
  total: number;
}

export interface ApplyUpdateResult {
  historyId: string;
  updated: number;
  added: number;
  unchanged: number;
}

export async function applyPriceListUpdate(
  plan: UpdatePlan,
  diff: DiffResult,
  onProgress?: (progress: UpdateProgress) => void,
): Promise<ApplyUpdateResult> {
  const isNewBrand = !STANDARD_TABLES[plan.companyName] &&
    plan.tableName === newTableName(plan.companyName, false);
  let tableName = plan.tableName;
  let columns = plan.columns;

  if (isNewBrand) {
    onProgress?.({ stage: "registering", completed: 0, total: diff.newItems.length });
    const { error: createError } = await adminClient.rpc("create_brand_table", { p_table_name: tableName });
    if (createError) throw new Error(createError.message ?? "Could not create the new brand table.");
    const { error: registerError } = await adminClient.from("registered_brand_tables").insert({
      company_name: plan.companyName,
      table_name: tableName,
      is_active: true,
    });
    if (registerError) throw new Error(registerError.message ?? "Could not register the new brand.");
    columns = getProductTableColumns(tableName, false);
    plan = { ...plan, tableName, columns };
  }

  const idsForNewRows = diff.newItems.map(() => crypto.randomUUID());
  const rowsBefore = diff.updates.map((update) => update.before);
  const insertedIds = idsForNewRows;
  onProgress?.({ stage: "snapshot", completed: 0, total: diff.updates.length + diff.newItems.length });
  const { data: history, error: historyError } = await adminClient
    .from("price_list_history")
    .insert({
      company_name: plan.companyName,
      table_name: tableName,
      file_name: plan.fileName,
      rows_before: rowsBefore,
      inserted_ids: insertedIds,
      summary: { updated: diff.changedModels, added: diff.newItems.length, unchanged: diff.unchangedCount },
    })
    .select("id")
    .single();
  if (historyError || !history?.id) {
    throw new Error(historyError?.message ?? "Could not save an undo point; no products were changed.");
  }

  let applied = 0;
  const total = diff.updates.length + diff.newItems.length;
  const updateGroups = groupByColumnSet(diff.updates.map((update) => update.patch));
  for (const group of updateGroups) {
    for (let i = 0; i < group.length; i += 500) {
      const chunk = group.slice(i, i + 500);
      onProgress?.({ stage: "updating", completed: applied, total });
      const { error } = await adminClient.from(tableName).upsert(chunk, { onConflict: "id" });
      if (error) {
        throw new PriceListUpdateError(
          `Stopped after ${applied} rows were applied. ${error.message ?? String(error)}. Undo is available.`,
          String(history.id),
          applied,
        );
      }
      applied += chunk.length;
      onProgress?.({ stage: "updating", completed: applied, total });
    }
  }

  const insertRows = diff.newItems.map((product, index) =>
    buildInsertRow(product, plan, idsForNewRows[index] ?? crypto.randomUUID()),
  );
  for (let i = 0; i < insertRows.length; i += 500) {
    const chunk = insertRows.slice(i, i + 500);
    onProgress?.({ stage: "inserting", completed: applied, total });
    const { error } = await adminClient.from(tableName).insert(chunk);
    if (error) {
      throw new PriceListUpdateError(
        `Stopped after ${applied} rows were applied. ${error.message ?? String(error)}. Undo is available.`,
        String(history.id),
        applied,
      );
    }
    applied += chunk.length;
    onProgress?.({ stage: "inserting", completed: applied, total });
  }

  invalidateRegisteredBrandsCache();
  onProgress?.({ stage: "done", completed: total, total });
  return {
    historyId: String(history.id),
    updated: diff.changedModels,
    added: diff.newItems.length,
    unchanged: diff.unchangedCount,
  };
}

export async function listPriceListHistory(limit = 20): Promise<PriceListHistoryEntry[]> {
  const { data, error } = await adminClient
    .from("price_list_history")
    .select("id, company_name, table_name, file_name, performed_at, rows_before, inserted_ids, summary, undone_at")
    .order("performed_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message ?? "Could not load update history.");
  return (data ?? []) as PriceListHistoryEntry[];
}

export async function undoPriceListUpdate(historyId: string): Promise<{ restored: number; removed: number }> {
  const { data: history, error } = await adminClient
    .from("price_list_history")
    .select("id, table_name, rows_before, inserted_ids, undone_at")
    .eq("id", historyId)
    .single();
  if (error || !history) throw new Error(error?.message ?? "Could not find that update to undo.");
  if (history.undone_at) throw new Error("This update has already been undone.");
  const rowsBefore = (history.rows_before ?? []) as AnyRow[];
  const insertedIds = (history.inserted_ids ?? []) as string[];
  let restored = 0;
  for (const group of groupByColumnSet(rowsBefore)) {
    for (let i = 0; i < group.length; i += 500) {
      const chunk = group.slice(i, i + 500);
      const { error: restoreError } = await adminClient
        .from(history.table_name)
        .upsert(chunk, { onConflict: "id" });
      if (restoreError) {
        throw new Error(`Undo stopped after restoring ${restored} rows. ${restoreError.message ?? String(restoreError)}`);
      }
      restored += chunk.length;
    }
  }
  let removed = 0;
  for (let i = 0; i < insertedIds.length; i += 500) {
    const chunk = insertedIds.slice(i, i + 500);
    if (!chunk.length) continue;
    const { data, error: deleteError } = await adminClient
      .from(history.table_name)
      .delete()
      .in("id", chunk)
      .select("id");
    if (deleteError) {
      throw new Error(`Undo restored ${restored} rows but stopped while removing new rows. ${deleteError.message ?? String(deleteError)}`);
    }
    removed += (data ?? []).length;
  }
  const { error: markError } = await adminClient
    .from("price_list_history")
    .update({ undone_at: new Date().toISOString() })
    .eq("id", historyId);
  if (markError) throw new Error(`Rows were restored, but the history record could not be marked undone: ${markError.message ?? String(markError)}`);
  invalidateRegisteredBrandsCache();
  return { restored, removed };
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
    if (m.mrp == null && /mrp/.test(h)) m.mrp = i;
    if (m.price == null && /(price|dlp|gsv|rate|list\s*price|cost)/.test(h)) m.price = i;
    if (m.hsn_code == null && /hsn/.test(h)) m.hsn_code = i;
    if (m.category == null && /(group|categor|type|segment|sub)/.test(h)) m.category = i;
    if (m.brand == null && /brand/.test(h)) m.brand = i;
  });
  // If description missing but item_name mapped, fall back
  if (m.description == null && m.item_name != null) {
    m.description = m.item_name;
  }
  if (m.price == null && m.mrp != null) m.price = m.mrp;
  return m;
}

export class PriceListUpdateError extends Error {
  constructor(
    message: string,
    readonly historyId: string,
    readonly applied: number,
  ) {
    super(message);
    this.name = "PriceListUpdateError";
  }
}

function groupByColumnSet(rows: AnyRow[]): AnyRow[][] {
  const groups = new Map<string, AnyRow[]>();
  for (const row of rows) {
    const key = Object.keys(row).sort().join("|");
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function headersIdentical(sheets: ParsedSheet[]): boolean {
  if (sheets.length < 2) return true;
  const sig = (s: ParsedSheet) => s.headers.map((h) => h.trim().toLowerCase()).join("|");
  const first = sig(sheets[0]);
  return sheets.every((s) => sig(s) === first);
}

// ---------- Row normalisation ----------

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
