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

const EXTRACT_PROMPT =
  "You are an expert hardware tool distributor. Extract the requested tools from the user's message. Return strictly a JSON array of objects with keys: `brand` (string or null), `model_or_desc` (string), and `qty` (number, default 1). Return ONLY the JSON array, no prose, no markdown fences.";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function extractJsonArray(text: string): any[] {
  if (!text) return [];
  const cleaned = text.replace(/```json\s*|\s*```/g, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.items)) return parsed.items;
  } catch { /* ignore */ }
  const m = cleaned.match(/\[[\s\S]*\]/);
  if (m) {
    try {
      const arr = JSON.parse(m[0]);
      if (Array.isArray(arr)) return arr;
    } catch { /* ignore */ }
  }
  return [];
}

async function callAi(messages: any[], expectJsonObject = false): Promise<string | null> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) return null;
  try {
    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages,
        ...(expectJsonObject ? { response_format: { type: "json_object" } } : {}),
      }),
    });
    if (!r.ok) {
      console.error("ai error", r.status, await r.text().catch(() => ""));
      return null;
    }
    const d = await r.json();
    return d?.choices?.[0]?.message?.content ?? "";
  } catch (e) {
    console.error("ai call failed", e);
    return null;
  }
}

async function classifyIsRfq(subject: string, body: string): Promise<boolean> {
  const userText = `Subject: ${subject || "(none)"}\n\n${body || ""}`.slice(0, 8000);
  const content = await callAi(
    [
      { role: "system", content: INTENT_PROMPT },
      { role: "user", content: userText },
    ],
    true,
  );
  if (content == null) return true; // fail-open
  const cleaned = content.replace(/```json\s*|\s*```/g, "").trim();
  try {
    return Boolean(JSON.parse(cleaned)?.is_rfq);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) {
      try { return Boolean(JSON.parse(m[0])?.is_rfq); } catch { /* ignore */ }
    }
    return true;
  }
}

async function extractItems(subject: string, body: string): Promise<any[]> {
  const userText = `Subject: ${subject || "(none)"}\n\n${body || ""}`.slice(0, 16000);
  const content = await callAi([
    { role: "system", content: EXTRACT_PROMPT },
    { role: "user", content: [{ type: "text", text: userText }] },
  ]);
  if (!content) return [];
  return extractJsonArray(content)
    .filter((x) => x && typeof x === "object")
    .map((x) => ({
      brand: typeof x.brand === "string" ? x.brand : null,
      model_or_desc: String(x.model_or_desc ?? x.model ?? x.description ?? "").trim(),
      qty: Number.isFinite(Number(x.qty)) && Number(x.qty) > 0 ? Math.floor(Number(x.qty)) : 1,
    }))
    .filter((x) => x.model_or_desc.length > 0);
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
    const recipient_email = String(payload.recipient_email || payload.to || "").trim().toLowerCase();
    const sender_email = String(payload.sender || payload.sender_email || payload.from || "").trim();
    const subject = String(payload.subject || "").trim();
    const body = String(payload.body || payload.text || "").trim();
    const email_received_at = parseReceivedAt(
      payload.email_received_at ?? payload.received_at ?? payload.date,
    );

    if (!recipient_email) return json(400, { error: "recipient_email required" });

    const is_rfq = await classifyIsRfq(subject, body);
    if (!is_rfq) {
      return json(200, { ok: true, is_rfq: false, stored: false });
    }

    const extracted_items = await extractItems(subject, body);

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
        extracted_items,
        email_received_at,
      })
      .select("id")
      .single();

    if (error) {
      console.error("insert rfq_inbox failed", error);
      return json(500, { error: error.message });
    }

    return json(200, {
      ok: true,
      is_rfq: true,
      stored: true,
      id: data?.id,
      extracted_count: extracted_items.length,
    });
  } catch (e) {
    console.error("inbound-email-webhook error", e);
    return json(500, { error: e instanceof Error ? e.message : "Unknown error" });
  }
});
