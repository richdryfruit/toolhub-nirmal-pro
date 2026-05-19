
-- quote_history: replace public SELECT/UPDATE with authenticated-only; keep public INSERT
DROP POLICY IF EXISTS "Quote history viewable by everyone" ON public.quote_history;
DROP POLICY IF EXISTS "Anyone can update quote history" ON public.quote_history;
DROP POLICY IF EXISTS "Anyone can insert quote history" ON public.quote_history;

CREATE POLICY "Staff can view quote history"
  ON public.quote_history FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Anyone can insert quote history"
  ON public.quote_history FOR INSERT TO public
  WITH CHECK (true);

CREATE POLICY "Staff can update quote history"
  ON public.quote_history FOR UPDATE TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Staff can delete quote history"
  ON public.quote_history FOR DELETE TO authenticated
  USING (true);

-- site_settings: public SELECT, authenticated for writes
DROP POLICY IF EXISTS "Anyone can update site settings" ON public.site_settings;
DROP POLICY IF EXISTS "Anyone can upsert site settings" ON public.site_settings;

CREATE POLICY "Staff can insert site settings"
  ON public.site_settings FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Staff can update site settings"
  ON public.site_settings FOR UPDATE TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Staff can delete site settings"
  ON public.site_settings FOR DELETE TO authenticated
  USING (true);

-- Product tables: replace admin-role checks with simple authenticated checks
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['bosch_products','stanley_products','kristeel_products','taparia_products']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Admins can delete %s products" ON public.%I', split_part(t,'_',1), t);
    EXECUTE format('DROP POLICY IF EXISTS "Admins can insert %s products" ON public.%I', split_part(t,'_',1), t);
    EXECUTE format('DROP POLICY IF EXISTS "Admins can update %s products" ON public.%I', split_part(t,'_',1), t);

    EXECUTE format('CREATE POLICY "Staff can insert into %I" ON public.%I FOR INSERT TO authenticated WITH CHECK (true)', t, t);
    EXECUTE format('CREATE POLICY "Staff can update %I" ON public.%I FOR UPDATE TO authenticated USING (true) WITH CHECK (true)', t, t);
    EXECUTE format('CREATE POLICY "Staff can delete from %I" ON public.%I FOR DELETE TO authenticated USING (true)', t, t);
  END LOOP;
END $$;
