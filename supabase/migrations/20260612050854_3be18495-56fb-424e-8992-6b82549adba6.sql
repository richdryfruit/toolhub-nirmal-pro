
-- 1. registered_brand_tables
CREATE TABLE public.registered_brand_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  table_name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.registered_brand_tables TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.registered_brand_tables TO authenticated;
GRANT ALL ON public.registered_brand_tables TO service_role;
ALTER TABLE public.registered_brand_tables ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read registered brand tables"
  ON public.registered_brand_tables FOR SELECT
  USING (true);
CREATE POLICY "Admins can insert registered brand tables"
  ON public.registered_brand_tables FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update registered brand tables"
  ON public.registered_brand_tables FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete registered brand tables"
  ON public.registered_brand_tables FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 2. price_list_history
CREATE TABLE public.price_list_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  table_name text NOT NULL,
  action text NOT NULL,
  rows_before jsonb,
  rows_after jsonb,
  performed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_list_history TO authenticated;
GRANT ALL ON public.price_list_history TO service_role;
ALTER TABLE public.price_list_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can read history"
  ON public.price_list_history FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can write history"
  ON public.price_list_history FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete history"
  ON public.price_list_history FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX price_list_history_performed_at_idx
  ON public.price_list_history (performed_at DESC);

-- 3. Helper to validate brand table identifier
CREATE OR REPLACE FUNCTION public._validate_brand_table_name(p_name text)
RETURNS void
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
BEGIN
  IF p_name IS NULL OR p_name !~ '^[a-z][a-z0-9_]*_products(_[a-z0-9_]+)?$' THEN
    RAISE EXCEPTION 'Invalid brand table name: %', p_name;
  END IF;
  IF length(p_name) > 63 THEN
    RAISE EXCEPTION 'Brand table name too long: %', p_name;
  END IF;
END;
$$;

-- 4. create_brand_table
CREATE OR REPLACE FUNCTION public.create_brand_table(p_table_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  EXECUTE format('GRANT SELECT ON public.%I TO anon, authenticated', p_table_name);
  EXECUTE format('GRANT INSERT, UPDATE, DELETE ON public.%I TO authenticated', p_table_name);
  EXECUTE format('GRANT ALL ON public.%I TO service_role', p_table_name);
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', p_table_name);

  EXECUTE format(
    'CREATE POLICY %I ON public.%I FOR SELECT USING (true)',
    p_table_name || '_public_read', p_table_name);
  EXECUTE format(
    'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), ''admin''))',
    p_table_name || '_admin_insert', p_table_name);
  EXECUTE format(
    'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), ''admin'')) WITH CHECK (public.has_role(auth.uid(), ''admin''))',
    p_table_name || '_admin_update', p_table_name);
  EXECUTE format(
    'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (public.has_role(auth.uid(), ''admin''))',
    p_table_name || '_admin_delete', p_table_name);
END;
$$;

-- 5. drop_brand_table
CREATE OR REPLACE FUNCTION public.drop_brand_table(p_table_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Admin role required';
  END IF;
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
$$;

-- 6. delete_all_rows
CREATE OR REPLACE FUNCTION public.delete_all_rows(p_table_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Admin role required';
  END IF;
  PERFORM public._validate_brand_table_name(p_table_name);
  EXECUTE format('DELETE FROM public.%I', p_table_name);
END;
$$;

-- 7. count_table_rows
CREATE OR REPLACE FUNCTION public.count_table_rows(p_table_name text)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_count bigint;
BEGIN
  PERFORM public._validate_brand_table_name(p_table_name);
  EXECUTE format('SELECT count(*) FROM public.%I', p_table_name) INTO v_count;
  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_brand_table(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.drop_brand_table(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_all_rows(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.count_table_rows(text) TO anon, authenticated;
