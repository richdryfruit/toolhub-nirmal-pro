ALTER TABLE public.rfq_inbox
  ADD COLUMN IF NOT EXISTS extracted_items jsonb,
  ADD COLUMN IF NOT EXISTS email_received_at timestamp with time zone;