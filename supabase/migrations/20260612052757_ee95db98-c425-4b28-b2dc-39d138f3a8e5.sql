
-- Drop admin checks from RPCs
CREATE OR REPLACE FUNCTION public.delete_all_rows(p_table_name text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public._validate_brand_table_name(p_table_name);
  EXECUTE format('DELETE FROM public.%I', p_table_name);
END;
$function$;

CREATE OR REPLACE FUNCTION public.drop_brand_table(p_table_name text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public._validate_brand_table_name(p_table_name);
  IF p_table_name IN (
    'taparia_products','stanley_products','bosch_products',
    'kristeel_products','multitec_products','de_neers_products',
    'jhalani_products','meco_products'
  ) THEN
    RAISE EXCEPTION 'Cannot drop standard table %', p_table_name;
  END IF;
  EXECUTE format('DROP TABLE IF EXISTS public.%I', p_table_name);
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_brand_table(p_table_name text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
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

-- Disable RLS on registered_brand_tables and price_list_history
DO $$
DECLARE pol record;
BEGIN
  FOR pol IN SELECT policyname, tablename FROM pg_policies
             WHERE schemaname='public'
               AND tablename IN ('registered_brand_tables','price_list_history') LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);
  END LOOP;
END $$;

ALTER TABLE public.registered_brand_tables DISABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.registered_brand_tables TO anon, authenticated;

ALTER TABLE public.price_list_history DISABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_list_history TO anon, authenticated;
