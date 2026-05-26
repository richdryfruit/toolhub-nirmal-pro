CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Remove any existing schedule with the same name (idempotent)
DO $$
BEGIN
  PERFORM cron.unschedule('send-followup-reminder-daily');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'send-followup-reminder-daily',
  '0 6 * * *',
  $$
  SELECT net.http_post(
    url := 'https://wmlgbzcugbyoiwwpiiot.supabase.co/functions/v1/send-followup-reminder',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndtbGdiemN1Z2J5b2l3d3BpaW90Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc1MDA3NDAsImV4cCI6MjA5MzA3Njc0MH0.l_upKv2LdvRZzeN-vPl8nrx4PCW8sm0tqceb_tk1FDs'
    ),
    body := '{}'::jsonb
  );
  $$
);