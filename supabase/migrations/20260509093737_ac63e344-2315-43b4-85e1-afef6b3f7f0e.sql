CREATE TABLE public.kristeel_products (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_no TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  hsn_code TEXT,
  price NUMERIC,
  brand TEXT NOT NULL DEFAULT 'Kristeel',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.kristeel_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Kristeel products viewable by everyone" ON public.kristeel_products FOR SELECT USING (true);
CREATE POLICY "Admins can insert kristeel products" ON public.kristeel_products FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can update kristeel products" ON public.kristeel_products FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can delete kristeel products" ON public.kristeel_products FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE INDEX kristeel_products_model_no_idx ON public.kristeel_products (model_no);
CREATE INDEX kristeel_products_description_trgm_idx ON public.kristeel_products USING gin (description gin_trgm_ops);