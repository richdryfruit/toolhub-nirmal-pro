## /status Page — Quotation Tracking Dashboard

### 1. Database migration (supabase/migrations)
Extend `quote_history`:
- `status text NOT NULL DEFAULT 'Quoted'` with CHECK ('Quoted','Follow-up Due','Converted','Lost')
- `status_updated_at timestamptz DEFAULT now()`
- `follow_up_due_at timestamptz` (default `created_at + interval '3 days'` via trigger on insert)
- `quotation_snapshot jsonb`
- `notes text`
- `status_manually_set boolean DEFAULT false` (so auto-rules know to stop)
- `grand_total numeric` (denormalized for fast stats)
- Add RLS UPDATE policy: `Anyone can update quote history` (staff gate is client-side; matches existing public insert/select policy on this table)
- Trigger to set `follow_up_due_at` on insert and bump `status_updated_at` on status change

### 2. Snapshot on download
In `QuotationModal.tsx`, when PDF or Excel downloads, insert the full snapshot (firm, company, line items with model_no/brand/description/hsn/qty/unit_price/discount/gst/lineTotal, grand_total, savings) into `quote_history` along with existing fields. Replace the current minimal insert.

### 3. Auto-status rules (client-side on page load)
On `/status` mount, run two UPDATE statements:
- `Quoted` + `created_at < now() - 3d` + `NOT status_manually_set` → `Follow-up Due`
- `Follow-up Due` + `status_updated_at < now() - 7d` + `NOT status_manually_set` → `Lost`

(No edge function / cron — spec says "or check on page load"; simpler and matches existing architecture.)

### 4. New route `src/routes/status.tsx`
- `beforeLoad`: read `getStaffMode()`; if false `throw redirect({ to: '/' })`. Also subscribe to staff toggle and redirect if turned off while viewing.
- Sections:
  - **Rules panel** — 2 amber info cards, dark bg, always visible
  - **Stats row** — 4 cards (Quoted this month ₹, Converted this month ₹, Conversion %, Follow-ups due today count)
  - **Filters bar** — status pills (All/Quoted/Follow-up Due/Converted/Lost), search by company, date range (two `<input type=date>` for simplicity matching the existing minimal style)
  - **Table** — columns as specified; row hover reveals Edit + Notes input; status dropdown updates inline; expandable accordion row with full snapshot rendering
  - **"Open in Quotation Modal"** button — calls a new `openQuoteModal` variant that accepts a prefill payload; extend `src/lib/quoteModal.ts` to carry prefill state and wire `QuotationModal` to consume it on open.
  - Mobile: `md:hidden` card layout fallback.

### 5. Styling
Reuse existing dark/amber tokens (`bg-surface`, `hairline-strong`, `text-primary`, `font-mono` micro-caps, `font-display`). Badge colors via Tailwind utility classes (blue/amber/green/red with `bg-*/10` + `text-*` + border). Follow-up Due row: `border-l-2 border-amber-500/60` with subtle `animate-pulse` on the badge dot only. Converted row: `opacity-60`.

### 6. Files
- new: `supabase/migrations/<ts>_quote_history_status.sql` (via migration tool)
- new: `src/routes/status.tsx`
- edit: `src/lib/quoteModal.ts` (add prefill payload)
- edit: `src/components/QuotationModal.tsx` (consume prefill on open; expand quote_history insert with snapshot)
- edit: `src/components/SiteHeader.tsx` (add Status nav link, staff-only)

### Notes
- Skipping edge function / pg_cron since spec allows page-load checks and that keeps complexity down.
- Staff mode is client-side only; `quote_history` table is already public read/insert. Adding a permissive UPDATE policy is consistent with the existing model. I'll flag this as the current security posture, not introduce a new auth system.
