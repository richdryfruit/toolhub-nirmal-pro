
CREATE TABLE public.stanley_products (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_no text NOT NULL,
  hsn_code text,
  description text NOT NULL DEFAULT '',
  price numeric,
  brand text NOT NULL DEFAULT 'Stanley',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.stanley_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Stanley products viewable by everyone"
  ON public.stanley_products FOR SELECT
  USING (true);

CREATE POLICY "Admins can insert stanley products"
  ON public.stanley_products FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update stanley products"
  ON public.stanley_products FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete stanley products"
  ON public.stanley_products FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_stanley_products_model_no_trgm ON public.stanley_products USING gin (model_no gin_trgm_ops);
CREATE INDEX idx_stanley_products_description_trgm ON public.stanley_products USING gin (description gin_trgm_ops);
