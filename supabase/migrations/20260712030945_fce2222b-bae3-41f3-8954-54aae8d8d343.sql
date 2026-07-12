
-- 1. Drop old Price List Manager tables
DROP TABLE IF EXISTS public.price_list_history CASCADE;
DROP TABLE IF EXISTS public.registered_brand_tables CASCADE;

-- 2. Recreate registered_brand_tables (RLS disabled to match product tables)
CREATE TABLE public.registered_brand_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  table_name text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.registered_brand_tables TO anon, authenticated;
GRANT ALL ON public.registered_brand_tables TO service_role;
ALTER TABLE public.registered_brand_tables DISABLE ROW LEVEL SECURITY;

-- 3. Enforce max 50 active brand tables
CREATE OR REPLACE FUNCTION public.enforce_brand_table_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (SELECT count(*) FROM public.registered_brand_tables WHERE is_active = true) >= 50 THEN
    RAISE EXCEPTION 'Maximum 50 brand tables reached';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_registered_brand_tables_limit ON public.registered_brand_tables;
CREATE TRIGGER trg_registered_brand_tables_limit
BEFORE INSERT ON public.registered_brand_tables
FOR EACH ROW EXECUTE FUNCTION public.enforce_brand_table_limit();

-- 4. Update create_brand_table to include item_name column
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
       item_name text,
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
