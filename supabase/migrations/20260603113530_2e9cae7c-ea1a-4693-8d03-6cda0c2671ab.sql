
CREATE TABLE public.multitec_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_no text NOT NULL,
  description text NOT NULL DEFAULT '',
  hsn_code text,
  price numeric,
  brand text NOT NULL DEFAULT 'Multitec',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.multitec_products TO anon, authenticated;
GRANT ALL ON public.multitec_products TO service_role;
ALTER TABLE public.multitec_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read multitec" ON public.multitec_products FOR SELECT USING (true);

CREATE TABLE public.de_neers_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_no text NOT NULL,
  description text NOT NULL DEFAULT '',
  hsn_code text,
  price numeric,
  brand text NOT NULL DEFAULT 'De Neers',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.de_neers_products TO anon, authenticated;
GRANT ALL ON public.de_neers_products TO service_role;
ALTER TABLE public.de_neers_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read de_neers" ON public.de_neers_products FOR SELECT USING (true);

CREATE TABLE public.jhalani_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_no text NOT NULL,
  description text NOT NULL DEFAULT '',
  hsn_code text,
  price numeric,
  brand text NOT NULL DEFAULT 'Jhalani',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.jhalani_products TO anon, authenticated;
GRANT ALL ON public.jhalani_products TO service_role;
ALTER TABLE public.jhalani_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read jhalani" ON public.jhalani_products FOR SELECT USING (true);

CREATE TABLE public.meco_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_no text NOT NULL,
  description text NOT NULL DEFAULT '',
  hsn_code text,
  price numeric,
  brand text NOT NULL DEFAULT 'Meco',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.meco_products TO anon, authenticated;
GRANT ALL ON public.meco_products TO service_role;
ALTER TABLE public.meco_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read meco" ON public.meco_products FOR SELECT USING (true);
