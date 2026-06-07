
CREATE TABLE public.rfq_inbox (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  recipient_email text NOT NULL,
  sender_email text,
  subject text,
  body text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.rfq_inbox TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rfq_inbox TO authenticated;
GRANT ALL ON public.rfq_inbox TO service_role;

ALTER TABLE public.rfq_inbox ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public insert rfq_inbox" ON public.rfq_inbox FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Public read rfq_inbox" ON public.rfq_inbox FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public update rfq_inbox" ON public.rfq_inbox FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE INDEX rfq_inbox_status_created_idx ON public.rfq_inbox (status, created_at DESC);
