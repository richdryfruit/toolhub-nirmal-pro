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

    // Normalise AI-extracted items into a stable JSONB shape.
    let extracted_items: Array<{
      brand: string | null;
      item_name: string;
      model_no: string | null;
      hsn_code: string | null;
      qty: number;
    }> | null = null;
    const rawItems = payload.extracted_items ?? payload.items;
    if (Array.isArray(rawItems)) {
      extracted_items = rawItems
        .filter((x: any) => x && typeof x === "object")
        .map((x: any) => {
          const item_name = String(x.item_name ?? x.description ?? x.model_or_desc ?? "").trim();
          const model_no = x.model_no != null ? String(x.model_no).trim() : "";
          const hsn_code = x.hsn_code != null ? String(x.hsn_code).trim() : "";
          const brand = x.brand != null ? String(x.brand).trim() : "";
          const qtyNum = Number(x.qty);
          return {
            brand: brand || null,
            item_name,
            model_no: model_no || null,
            hsn_code: hsn_code || null,
            qty: Number.isFinite(qtyNum) && qtyNum > 0 ? Math.floor(qtyNum) : 1,
          };
        })
        .filter((x) => x.item_name.length > 0 || (x.model_no && x.model_no.length > 0));
      if (extracted_items.length === 0) extracted_items = null;
    }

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
        extracted_items,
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
