
-- ============ RLS policy reset ============

-- quote_history
DROP POLICY IF EXISTS "Staff can view quote history" ON public.quote_history;
DROP POLICY IF EXISTS "Anyone can insert quote history" ON public.quote_history;
DROP POLICY IF EXISTS "Staff can update quote history" ON public.quote_history;
DROP POLICY IF EXISTS "Staff can delete quote history" ON public.quote_history;

CREATE POLICY "qh_select_auth" ON public.quote_history FOR SELECT TO authenticated USING (true);
CREATE POLICY "qh_insert_any" ON public.quote_history FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "qh_update_auth" ON public.quote_history FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "qh_delete_auth" ON public.quote_history FOR DELETE TO authenticated USING (true);

-- site_settings
DROP POLICY IF EXISTS "Site settings viewable by everyone" ON public.site_settings;
DROP POLICY IF EXISTS "Staff can insert site settings" ON public.site_settings;
DROP POLICY IF EXISTS "Staff can update site settings" ON public.site_settings;
DROP POLICY IF EXISTS "Staff can delete site settings" ON public.site_settings;

CREATE POLICY "ss_select_all" ON public.site_settings FOR SELECT USING (true);
CREATE POLICY "ss_insert_auth" ON public.site_settings FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "ss_update_auth" ON public.site_settings FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "ss_delete_auth" ON public.site_settings FOR DELETE TO authenticated USING (true);

-- taparia_products
DROP POLICY IF EXISTS "Taparia products viewable by everyone" ON public.taparia_products;
DROP POLICY IF EXISTS "Staff can insert into taparia_products" ON public.taparia_products;
DROP POLICY IF EXISTS "Staff can update taparia_products" ON public.taparia_products;
DROP POLICY IF EXISTS "Staff can delete from taparia_products" ON public.taparia_products;
CREATE POLICY "tp_select_all" ON public.taparia_products FOR SELECT USING (true);
CREATE POLICY "tp_insert_auth" ON public.taparia_products FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "tp_update_auth" ON public.taparia_products FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "tp_delete_auth" ON public.taparia_products FOR DELETE TO authenticated USING (true);

-- stanley_products
DROP POLICY IF EXISTS "Stanley products viewable by everyone" ON public.stanley_products;
DROP POLICY IF EXISTS "Staff can insert into stanley_products" ON public.stanley_products;
DROP POLICY IF EXISTS "Staff can update stanley_products" ON public.stanley_products;
DROP POLICY IF EXISTS "Staff can delete from stanley_products" ON public.stanley_products;
CREATE POLICY "sp_select_all" ON public.stanley_products FOR SELECT USING (true);
CREATE POLICY "sp_insert_auth" ON public.stanley_products FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "sp_update_auth" ON public.stanley_products FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "sp_delete_auth" ON public.stanley_products FOR DELETE TO authenticated USING (true);

-- bosch_products
DROP POLICY IF EXISTS "Bosch products viewable by everyone" ON public.bosch_products;
DROP POLICY IF EXISTS "Staff can insert into bosch_products" ON public.bosch_products;
DROP POLICY IF EXISTS "Staff can update bosch_products" ON public.bosch_products;
DROP POLICY IF EXISTS "Staff can delete from bosch_products" ON public.bosch_products;
CREATE POLICY "bp_select_all" ON public.bosch_products FOR SELECT USING (true);
CREATE POLICY "bp_insert_auth" ON public.bosch_products FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "bp_update_auth" ON public.bosch_products FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "bp_delete_auth" ON public.bosch_products FOR DELETE TO authenticated USING (true);

-- kristeel_products
DROP POLICY IF EXISTS "Kristeel products viewable by everyone" ON public.kristeel_products;
DROP POLICY IF EXISTS "Staff can insert into kristeel_products" ON public.kristeel_products;
DROP POLICY IF EXISTS "Staff can update kristeel_products" ON public.kristeel_products;
DROP POLICY IF EXISTS "Staff can delete from kristeel_products" ON public.kristeel_products;
CREATE POLICY "kp_select_all" ON public.kristeel_products FOR SELECT USING (true);
CREATE POLICY "kp_insert_auth" ON public.kristeel_products FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "kp_update_auth" ON public.kristeel_products FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "kp_delete_auth" ON public.kristeel_products FOR DELETE TO authenticated USING (true);

-- ============ Create staff auth user (idempotent) ============
DO $$
DECLARE
  uid uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'nirmal.ent@gmail.com') THEN
    uid := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
      'nirmal.ent@gmail.com',
      crypt(encode(gen_random_bytes(24), 'hex'), gen_salt('bf')),
      now(), now(), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
      '', '', '', ''
    );
    INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    VALUES (gen_random_uuid(), uid, jsonb_build_object('sub', uid::text, 'email', 'nirmal.ent@gmail.com', 'email_verified', true), 'email', uid::text, now(), now(), now());
  END IF;
END $$;
