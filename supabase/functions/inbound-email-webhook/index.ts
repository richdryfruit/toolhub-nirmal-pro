// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function parseReceivedAt(raw: unknown): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  try {
    const payload: any = await req.json().catch(() => ({}));
    const recipient_email = String(payload.recipient_email || "").trim().toLowerCase();
    const sender_email = String(payload.sender || payload.sender_email || "").trim();
    const client_company_name = String(payload.client_company_name || "").trim();
    const subject = String(payload.subject || "").trim();
    const body = String(payload.body || "").trim();
    const email_received_at = parseReceivedAt(payload.email_received_at);

    if (!recipient_email) return json(400, { error: "recipient_email required" });

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

    const { data, error } = await supabase
      .from("rfq_inbox")
      .insert({
        recipient_email,
        sender_email: sender_email || null,
        client_company_name: client_company_name || null,
        subject: subject || null,
        body: body || null,
        status: "pending",
        email_received_at,
      })
      .select("id")
      .single();

    if (error) {
      console.error("insert rfq_inbox failed", error);
      return json(500, { error: error.message });
    }

    return json(200, { ok: true, stored: true, id: data?.id });
  } catch (e) {
    console.error("inbound-email-webhook error", e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
