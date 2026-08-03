CREATE TABLE IF NOT EXISTS public.kpt_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_no text NOT NULL,
  item_name text,
  description text NOT NULL DEFAULT '',
  price numeric,
  mrp numeric,
  hsn_code text,
  category text,
  brand text NOT NULL DEFAULT 'KPT',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.kpt_products TO anon, authenticated;
GRANT ALL ON public.kpt_products TO service_role;

ALTER TABLE public.kpt_products DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS kpt_products_model_no_idx ON public.kpt_products (model_no);

INSERT INTO public.registered_brand_tables (company_name, table_name, is_active)
SELECT 'KPT', 'kpt_products', true
WHERE NOT EXISTS (
  SELECT 1 FROM public.registered_brand_tables WHERE table_name = 'kpt_products'
);