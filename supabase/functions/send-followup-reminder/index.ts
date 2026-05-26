// Daily 11:30 AM IST follow-up reminder via Telegram (through Lovable connector gateway).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";
const WEBSITE_URL = "https://nirmalenterprises.lovable.app";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function fmtINR(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}
function fmtDate(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getUTCFullYear()}`;
}

async function sendTelegram(chatId: string, text: string) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY");
  if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");
  if (!TELEGRAM_API_KEY) throw new Error("TELEGRAM_API_KEY not configured");

  const res = await fetch(`${GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Telegram send failed [${res.status}]: ${JSON.stringify(data)}`);
  }
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data, error } = await supabase
      .from("quote_history")
      .select("company_name, grand_total, created_at")
      .eq("status", "Follow-up Due")
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Supabase query failed:", error);
      return new Response(JSON.stringify({ ok: false, error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rows = data ?? [];
    let message: string;
    if (rows.length === 0) {
      message = "✅ Good morning! No follow-ups pending today. Keep it up!";
    } else {
      const lines = rows
        .map(
          (r) =>
            `• ${r.company_name} — ${fmtINR(Number(r.grand_total ?? 0))} — quoted on ${fmtDate(r.created_at)}`,
        )
        .join("\n");
      message = `🔔 Good morning from Nirmal Enterprises!\n\nYou have ${rows.length} follow-ups pending:\n\n${lines}\n\nLog in to review: ${WEBSITE_URL}\n\nHave a productive day! 💪`;
    }

    const chatIds = [
      Deno.env.get("TELEGRAM_CHAT_ID_1"),
      Deno.env.get("TELEGRAM_CHAT_ID_2"),
    ].filter((v): v is string => !!v && v.length > 0);

    const results: { chatId: string; ok: boolean; error?: string }[] = [];
    for (const chatId of chatIds) {
      try {
        await sendTelegram(chatId, message);
        console.log(`Sent reminder to ${chatId}`);
        results.push({ chatId, ok: true });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error(`Failed to send to ${chatId}:`, msg);
        results.push({ chatId, ok: false, error: msg });
      }
    }

    return new Response(
      JSON.stringify({ ok: true, follow_ups: rows.length, results }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("Unhandled error:", msg);
    return new Response(JSON.stringify({ ok: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
