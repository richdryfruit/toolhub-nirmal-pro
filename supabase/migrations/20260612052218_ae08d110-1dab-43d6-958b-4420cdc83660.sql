
-- Disable RLS on product tables and drop their policies
DO $$
DECLARE
  t text;
  pol record;
  dyn record;
  all_tables text[];
BEGIN
  all_tables := ARRAY['taparia_products','stanley_products','bosch_products','kristeel_products','multitec_products','de_neers_products','jhalani_products','meco_products'];

  -- Include dynamic registered tables
  FOR dyn IN SELECT table_name FROM public.registered_brand_tables LOOP
    all_tables := array_append(all_tables, dyn.table_name);
  END LOOP;

  FOREACH t IN ARRAY all_tables LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename=t) THEN
      FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, t);
      END LOOP;
      EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated', t);
      EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    END IF;
  END LOOP;
END $$;

-- Update create_brand_table RPC: no RLS, public full access
CREATE OR REPLACE FUNCTION public.create_brand_table(p_table_name text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Admin role required';
  END IF;
  PERFORM public._validate_brand_table_name(p_table_name);

  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS public.%I (
       id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
       model_no text,
       description text,
       price numeric,
       hsn_code text,
       category text,
       brand text,
       created_at timestamptz NOT NULL DEFAULT now()
     )', p_table_name);

  EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated', p_table_name);
  EXECUTE format('GRANT ALL ON public.%I TO service_role', p_table_name);
  EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', p_table_name);
END;
$function$;
