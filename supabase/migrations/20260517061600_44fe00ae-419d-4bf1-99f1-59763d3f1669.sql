
ALTER TABLE public.quote_history
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Quoted',
  ADD COLUMN IF NOT EXISTS status_updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS follow_up_due_at timestamptz,
  ADD COLUMN IF NOT EXISTS quotation_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS notes text,
  ADD COLUMN IF NOT EXISTS status_manually_set boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS grand_total numeric;

ALTER TABLE public.quote_history
  DROP CONSTRAINT IF EXISTS quote_history_status_check;
ALTER TABLE public.quote_history
  ADD CONSTRAINT quote_history_status_check
  CHECK (status IN ('Quoted','Follow-up Due','Converted','Lost'));

-- Trigger: set follow_up_due_at on insert; bump status_updated_at on status change
CREATE OR REPLACE FUNCTION public.quote_history_set_meta()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    IF NEW.follow_up_due_at IS NULL THEN
      NEW.follow_up_due_at := COALESCE(NEW.created_at, now()) + interval '3 days';
    END IF;
    IF NEW.status_updated_at IS NULL THEN
      NEW.status_updated_at := now();
    END IF;
  ELSIF (TG_OP = 'UPDATE') THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      NEW.status_updated_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS quote_history_meta_trg ON public.quote_history;
CREATE TRIGGER quote_history_meta_trg
BEFORE INSERT OR UPDATE ON public.quote_history
FOR EACH ROW EXECUTE FUNCTION public.quote_history_set_meta();

-- Allow updates from the public anon role (staff gate is client-side, matches existing posture)
DROP POLICY IF EXISTS "Anyone can update quote history" ON public.quote_history;
CREATE POLICY "Anyone can update quote history"
ON public.quote_history
FOR UPDATE
USING (true)
WITH CHECK (true);

-- Backfill follow_up_due_at for existing rows
UPDATE public.quote_history
SET follow_up_due_at = created_at + interval '3 days'
WHERE follow_up_due_at IS NULL;
