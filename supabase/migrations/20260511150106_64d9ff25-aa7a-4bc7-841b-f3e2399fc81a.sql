
-- quote_history table
CREATE TABLE public.quote_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  firm text NOT NULL,
  mode text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.quote_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Quote history viewable by everyone" ON public.quote_history FOR SELECT USING (true);
CREATE POLICY "Anyone can insert quote history" ON public.quote_history FOR INSERT WITH CHECK (true);
CREATE INDEX quote_history_created_at_idx ON public.quote_history (created_at DESC);

-- site_settings table (key/value)
CREATE TABLE public.site_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Site settings viewable by everyone" ON public.site_settings FOR SELECT USING (true);
CREATE POLICY "Anyone can upsert site settings" ON public.site_settings FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update site settings" ON public.site_settings FOR UPDATE USING (true);

-- banners storage bucket (public)
INSERT INTO storage.buckets (id, name, public) VALUES ('banners', 'banners', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Banner images publicly readable" ON storage.objects FOR SELECT
  USING (bucket_id = 'banners');
CREATE POLICY "Anyone can upload banner images" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'banners');
CREATE POLICY "Anyone can update banner images" ON storage.objects FOR UPDATE
  USING (bucket_id = 'banners');
