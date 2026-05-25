
-- Drop all policies on the listed tables, then disable RLS

-- quote_history
DROP POLICY IF EXISTS "qh_select_auth" ON public.quote_history;
DROP POLICY IF EXISTS "qh_insert_any" ON public.quote_history;
DROP POLICY IF EXISTS "qh_update_auth" ON public.quote_history;
DROP POLICY IF EXISTS "qh_delete_auth" ON public.quote_history;
ALTER TABLE public.quote_history DISABLE ROW LEVEL SECURITY;

-- site_settings
DROP POLICY IF EXISTS "ss_select_all" ON public.site_settings;
DROP POLICY IF EXISTS "ss_insert_auth" ON public.site_settings;
DROP POLICY IF EXISTS "ss_update_auth" ON public.site_settings;
DROP POLICY IF EXISTS "ss_delete_auth" ON public.site_settings;
ALTER TABLE public.site_settings DISABLE ROW LEVEL SECURITY;

-- taparia_products
DROP POLICY IF EXISTS "tp_select_all" ON public.taparia_products;
DROP POLICY IF EXISTS "tp_insert_auth" ON public.taparia_products;
DROP POLICY IF EXISTS "tp_update_auth" ON public.taparia_products;
DROP POLICY IF EXISTS "tp_delete_auth" ON public.taparia_products;
ALTER TABLE public.taparia_products DISABLE ROW LEVEL SECURITY;

-- stanley_products
DROP POLICY IF EXISTS "sp_select_all" ON public.stanley_products;
DROP POLICY IF EXISTS "sp_insert_auth" ON public.stanley_products;
DROP POLICY IF EXISTS "sp_update_auth" ON public.stanley_products;
DROP POLICY IF EXISTS "sp_delete_auth" ON public.stanley_products;
ALTER TABLE public.stanley_products DISABLE ROW LEVEL SECURITY;

-- bosch_products
DROP POLICY IF EXISTS "bp_select_all" ON public.bosch_products;
DROP POLICY IF EXISTS "bp_insert_auth" ON public.bosch_products;
DROP POLICY IF EXISTS "bp_update_auth" ON public.bosch_products;
DROP POLICY IF EXISTS "bp_delete_auth" ON public.bosch_products;
ALTER TABLE public.bosch_products DISABLE ROW LEVEL SECURITY;

-- kristeel_products
DROP POLICY IF EXISTS "kp_select_all" ON public.kristeel_products;
DROP POLICY IF EXISTS "kp_insert_auth" ON public.kristeel_products;
DROP POLICY IF EXISTS "kp_update_auth" ON public.kristeel_products;
DROP POLICY IF EXISTS "kp_delete_auth" ON public.kristeel_products;
ALTER TABLE public.kristeel_products DISABLE ROW LEVEL SECURITY;
