CREATE TABLE public.bosch_products (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_no text NOT NULL,
  description text NOT NULL DEFAULT ''::text,
  hsn_code text,
  price numeric,
  brand text NOT NULL DEFAULT 'Bosch'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.bosch_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Bosch products viewable by everyone"
  ON public.bosch_products FOR SELECT
  USING (true);

CREATE POLICY "Admins can insert bosch products"
  ON public.bosch_products FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update bosch products"
  ON public.bosch_products FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete bosch products"
  ON public.bosch_products FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX bosch_products_model_no_idx ON public.bosch_products (model_no);
CREATE INDEX bosch_products_description_trgm_idx ON public.bosch_products USING gin (description gin_trgm_ops);