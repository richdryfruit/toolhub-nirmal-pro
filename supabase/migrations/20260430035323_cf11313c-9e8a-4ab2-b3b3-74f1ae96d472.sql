CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE public.price_list (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company text NOT NULL,
  brand text NOT NULL,
  model_no text NOT NULL,
  standard_qty text,
  price text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.price_list ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Price list viewable by everyone"
  ON public.price_list FOR SELECT USING (true);

CREATE POLICY "Admins can insert price list"
  ON public.price_list FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update price list"
  ON public.price_list FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete price list"
  ON public.price_list FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_price_list_brand ON public.price_list (lower(brand));
CREATE INDEX idx_price_list_model_trgm ON public.price_list USING gin (model_no gin_trgm_ops);
CREATE INDEX idx_price_list_brand_trgm ON public.price_list USING gin (brand gin_trgm_ops);