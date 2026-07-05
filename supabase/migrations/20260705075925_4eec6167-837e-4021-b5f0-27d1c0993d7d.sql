
ALTER TABLE public.quote_history
  ADD COLUMN IF NOT EXISTS tracking_token text UNIQUE,
  ADD COLUMN IF NOT EXISTS recipient_email text,
  ADD COLUMN IF NOT EXISTS recipient_phone text,
  ADD COLUMN IF NOT EXISTS tracking_notes text,
  ADD COLUMN IF NOT EXISTS dispatch_status text;

ALTER TABLE public.quote_history
  DROP CONSTRAINT IF EXISTS quote_history_dispatch_status_check;
ALTER TABLE public.quote_history
  ADD CONSTRAINT quote_history_dispatch_status_check
  CHECK (dispatch_status IS NULL OR dispatch_status IN ('Dispatched','In Transit','Delivered'));

CREATE INDEX IF NOT EXISTS quote_history_tracking_token_idx ON public.quote_history(tracking_token);

-- Public tracking lookup: returns only non-financial fields
CREATE OR REPLACE FUNCTION public.get_order_tracking(p_token text)
RETURNS TABLE (
  company_name text,
  firm text,
  created_at timestamptz,
  dispatched_at timestamptz,
  dispatch_status text,
  tracking_notes text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    company_name,
    firm,
    created_at,
    dispatched_at,
    COALESCE(dispatch_status, 'Dispatched') AS dispatch_status,
    tracking_notes
  FROM public.quote_history
  WHERE tracking_token = p_token
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_order_tracking(text) TO anon, authenticated;
