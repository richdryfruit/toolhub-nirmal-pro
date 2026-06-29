ALTER TABLE public.quote_history
  ADD COLUMN IF NOT EXISTS delivery_address text,
  ADD COLUMN IF NOT EXISTS packed_items jsonb,
  ADD COLUMN IF NOT EXISTS dispatched_at timestamptz;