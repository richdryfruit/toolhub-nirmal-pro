ALTER TABLE public.quote_history
  ADD COLUMN IF NOT EXISTS tally_synced boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tally_synced_at timestamptz;