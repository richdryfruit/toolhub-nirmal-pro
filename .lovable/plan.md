## Price List Manager — Implementation Plan

A staff-only homepage panel for managing brand product catalogs, with multi-tab Excel import, fuzzy company matching, undo, history, and dynamic brand registration that auto-wires into search & quotation.

---

### 1. Database (one migration)

**New tables:**
- `registered_brand_tables` — `id, company_name, table_name (unique), created_at, is_active boolean default true`
- `price_list_history` — `id, company_name, table_name, action text, rows_before jsonb, rows_after jsonb, performed_at timestamptz default now()`

Both tables: RLS on, full GRANT to `authenticated` + `service_role`. Policies: only users with `has_role(auth.uid(), 'admin')` can read/write (staff-only).

**Dynamic table creation via RPC** (SECURITY DEFINER):
- `create_brand_table(p_table_name text)` — creates `public.<table>` with schema `(id uuid pk, model_no text, description text, price numeric, hsn_code text, category text, brand text, created_at timestamptz)`, grants to authenticated/service_role, enables RLS, adds a public read policy (so search works for anon visitors, matching existing brand tables).
- `drop_brand_table(p_table_name text)` — drops a dynamic table (guarded against standard table names).
- `delete_all_rows(p_table_name text)` — truncates any registered/standard brand table (guarded whitelist).

Identifier validation inside the function: regex `^[a-z][a-z0-9_]*_products(_[a-z0-9_]+)?$` to prevent SQL injection.

---

### 2. Frontend — `src/components/PriceListManager.tsx`

A `Sheet` (drawer) with 3 tabs: **Upload** | **History** | **Manage Brands**.

**Upload flow (4 steps, stepper UI):**

1. **Company name** — debounced fuzzy match (Levenshtein ≤3, case-insensitive) against standard tables + `registered_brand_tables`. On match: yellow warning + overwrite checkbox + red destructive warning.
2. **File + sheet selection** — parse xlsx with `xlsx` lib (already in deps). Auto-uncheck sheets named Cover/Instructions/Notes/Index/Summary/Read Me/Phased-Out SKUs/Spare Parts, or <3 cols, or <2 data rows (flag "Skipped"). Show first 2 rows preview per sheet.
3. **Column mapping** — detect if all selected sheets share identical headers; if yes show one shared mapper, else per-sheet. Auto-map by header keywords (model/item/part/sku → model_no; desc → description; price/mrp/dlp/gsv/rate → price; hsn → hsn_code). 5-row preview with mapping applied.
4. **Import** — normalize price (strip ₹, commas, spaces), skip blank rows, set `category = sheetName` (null for Sheet1/Sheet2/generic). Per-sheet success/failure reporting; partial sheet failures don't abort other sheets.

**Overwrite path:** snapshot all rows → `price_list_history.rows_before` → truncate via `delete_all_rows` RPC → insert new rows → log `rows_after`.

**New-company path:** call `create_brand_table` RPC with name `<company>_products_<month>_<year>` → insert rows → insert into `registered_brand_tables` → log to history.

**History tab:** read-only list of last 50 `price_list_history` rows, human-readable action text. "Undo Last Change" button at top with confirmation; supports overwrite (restore rows_before), new-table (drop + unregister), delete (restore rows). Single level only — disabled after one undo. Logs the undo itself with `action='undo'`.

**Manage Brands tab:** lists standard tables + active registered tables with product count and last-updated. Delete button → confirm → standard tables truncate-only; dynamic tables set `is_active=false` AND truncate. Logs to history.

---

### 3. Search & quotation wiring

Update `src/lib/products.ts`:
- New `getActiveBrandTables()` — fetches `registered_brand_tables` where `is_active=true`, cached for 30s.
- `searchAllProducts` keeps the 5 standard tables hardcoded, plus dynamically builds Promise.all entries for each active registered table.
- Auto-assign brand-tag color from cycle `[#1565C0, #6A1B9A, #00695C, #E65100, #4E342E, #37474F]` based on stable hash of brand name; expose via `getBrandColor(name)`.
- Update `QuotationModal` search dropdown and `TapariaPriceResults` brand badges to use `getBrandColor` for unknown brands (existing brands keep their current styling).

Same 20-result limit, 400ms debounce, 2-char minimum preserved.

---

### 4. Homepage entry point

In `src/routes/index.tsx`, when `useStaffMode()` is true, render a subtle amber-bordered "Manage Price Lists" button near the search area that opens `<PriceListManager />`. Completely hidden otherwise.

---

### Files touched

- `supabase/migrations/<new>.sql` — registered_brand_tables, price_list_history, 3 RPCs, policies
- `src/components/PriceListManager.tsx` — new (drawer with 3 tabs + upload wizard)
- `src/lib/priceListAdmin.ts` — new (fuzzy match, xlsx parsing, import/overwrite/undo helpers)
- `src/lib/brandColors.ts` — new (color cycle)
- `src/lib/products.ts` — extend with dynamic registered tables
- `src/components/QuotationModal.tsx` — color badge fallback (minimal change)
- `src/components/TapariaPriceResults.tsx` — color badge fallback (minimal change)
- `src/routes/index.tsx` — staff-only button + drawer mount

---

### Confirmations / assumptions

- Using existing `xlsx` npm package (already used for the Multitec import workflow).
- Dynamic brand tables get a **public SELECT** policy so anonymous visitors can search them (matches existing `taparia_products` etc.). Writes are admin-only.
- Standard tables = `taparia_products, stanley_products, bosch_products, kristeel_products, multitec_products` (never dropped, truncate-only).
- Staff mode is the existing client-side `useStaffMode` (sessionStorage). Backend admin RPCs additionally require an `admin` role via `has_role` — so if staff mode is spoofed client-side, the RPCs still reject.

Shall I proceed with this plan?
