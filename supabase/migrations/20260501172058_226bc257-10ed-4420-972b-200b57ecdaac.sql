CREATE TABLE public.taparia_products (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_no text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text,
  price numeric,
  sheet text NOT NULL CHECK (sheet IN ('standard','non_sparking')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.taparia_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Taparia products viewable by everyone"
  ON public.taparia_products FOR SELECT
  USING (true);

CREATE POLICY "Admins can insert taparia products"
  ON public.taparia_products FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update taparia products"
  ON public.taparia_products FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete taparia products"
  ON public.taparia_products FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX taparia_products_model_no_trgm_idx
  ON public.taparia_products USING gin (model_no gin_trgm_ops);
CREATE INDEX taparia_products_description_trgm_idx
  ON public.taparia_products USING gin (description gin_trgm_ops);
