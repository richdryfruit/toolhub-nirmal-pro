// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const INTENT_PROMPT =
  "Determine if the user's email is asking for a quotation, price list, rate, or pricing for tools/hardware. Reply STRICTLY as JSON: {\"is_rfq\": true|false}. No prose, no markdown.";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function classifyIsRfq(subject: string, body: string): Promise<boolean> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) {
    // Fail-open: if no key, assume it's an RFQ rather than dropping mail.
    return true;
  }
  const userText = `Subject: ${subject || "(none)"}\n\n${body || ""}`.slice(0, 8000);
  try {
    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: INTENT_PROMPT },
          { role: "user", content: userText },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!r.ok) {
      console.error("intent ai error", r.status, await r.text().catch(() => ""));
      return true;
    }
    const d = await r.json();
    const content: string = d?.choices?.[0]?.message?.content ?? "";
    const cleaned = content.replace(/```json\s*|\s*```/g, "").trim();
    try {
      const parsed = JSON.parse(cleaned);
      return Boolean(parsed?.is_rfq);
    } catch {
      const m = cleaned.match(/\{[\s\S]*\}/);
      if (m) {
        try { return Boolean(JSON.parse(m[0])?.is_rfq); } catch { /* ignore */ }
      }
      return true;
    }
  } catch (e) {
    console.error("intent classify failed", e);
    return true;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  try {
    const payload: any = await req.json().catch(() => ({}));
    const recipient_email = String(payload.recipient_email || payload.to || "").trim().toLowerCase();
    const sender_email = String(payload.sender || payload.sender_email || payload.from || "").trim();
    const subject = String(payload.subject || "").trim();
    const body = String(payload.body || payload.text || "").trim();

    if (!recipient_email) return json(400, { error: "recipient_email required" });

    const is_rfq = await classifyIsRfq(subject, body);
    if (!is_rfq) {
      return json(200, { ok: true, is_rfq: false, stored: false });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

    const { data, error } = await supabase
      .from("rfq_inbox")
      .insert({
        recipient_email,
        sender_email: sender_email || null,
        subject: subject || null,
        body: body || null,
        status: "pending",
      })
      .select("id")
      .single();

    if (error) {
      console.error("insert rfq_inbox failed", error);
      return json(500, { error: error.message });
    }

    return json(200, { ok: true, is_rfq: true, stored: true, id: data?.id });
  } catch (e) {
    console.error("inbound-email-webhook error", e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
