CREATE TABLE public.price_list_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  table_name text NOT NULL,
  file_name text NOT NULL,
  performed_at timestamptz NOT NULL DEFAULT now(),
  rows_before jsonb NOT NULL DEFAULT '[]'::jsonb,
  inserted_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  undone_at timestamptz
);
ALTER TABLE public.price_list_history DISABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_list_history TO anon, authenticated;
CREATE INDEX price_list_history_performed_at_idx ON public.price_list_history (performed_at DESC);