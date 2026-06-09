
ALTER TABLE public.stanley_products
  ADD COLUMN IF NOT EXISTS brand_name text,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS base_price numeric,
  ADD COLUMN IF NOT EXISTS is_phased_out boolean NOT NULL DEFAULT false;

UPDATE public.stanley_products
  SET brand_name = COALESCE(brand_name, brand),
      base_price = COALESCE(base_price, price);

CREATE INDEX IF NOT EXISTS idx_stanley_products_brand_name ON public.stanley_products (brand_name);
CREATE INDEX IF NOT EXISTS idx_stanley_products_is_phased_out ON public.stanley_products (is_phased_out);

-- Keep legacy columns in sync so older code paths and quote_history references continue to work.
CREATE OR REPLACE FUNCTION public.stanley_products_sync_legacy()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.brand_name IS NULL THEN NEW.brand_name := NEW.brand; END IF;
  IF NEW.base_price IS NULL THEN NEW.base_price := NEW.price; END IF;
  IF NEW.price IS NULL THEN NEW.price := NEW.base_price; END IF;
  IF NEW.brand IS NULL OR NEW.brand = '' THEN NEW.brand := COALESCE(NEW.brand_name, 'Stanley'); END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stanley_products_sync_legacy ON public.stanley_products;
CREATE TRIGGER trg_stanley_products_sync_legacy
  BEFORE INSERT OR UPDATE ON public.stanley_products
  FOR EACH ROW EXECUTE FUNCTION public.stanley_products_sync_legacy();
