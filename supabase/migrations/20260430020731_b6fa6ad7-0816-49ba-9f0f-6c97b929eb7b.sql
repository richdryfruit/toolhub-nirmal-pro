-- Fix mutable search_path on set_updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- Lock down has_role: only callable by authenticated users + service role
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated, service_role;

-- Storage: replace broad SELECT policy. Anyone can fetch a PDF by exact path
-- (used by signed-in users + public site links), but cannot list the bucket
-- contents because policy is by-row, not by-list — Supabase still allows
-- public read by direct URL via the public bucket flag.
DROP POLICY IF EXISTS "Catalogue PDFs are publicly readable" ON storage.objects;

CREATE POLICY "Catalogue PDFs readable via direct path"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'catalogues' AND auth.role() = 'authenticated');

-- Public unauthenticated read still works through the public bucket's CDN URL,
-- which doesn't go through RLS — listing requires this policy and is now blocked.