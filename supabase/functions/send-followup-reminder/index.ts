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
function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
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

async function sendToAll(chatIds: string[], text: string) {
  const results: { chatId: string; ok: boolean; error?: string }[] = [];
  for (const chatId of chatIds) {
    try {
      await sendTelegram(chatId, text);
      console.log(`Sent to ${chatId}`);
      results.push({ chatId, ok: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`Failed to send to ${chatId}:`, msg);
      results.push({ chatId, ok: false, error: msg });
    }
  }
  return results;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Step 1: Auto-mark as Lost any Follow-up Due where followup_sent_at is older than 7 days
    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    const { error: autoLostErr } = await supabase
      .from("quote_history")
      .update({ status: "Lost", status_manually_set: true })
      .eq("status", "Follow-up Due")
      .not("followup_sent_at", "is", null)
      .lt("followup_sent_at", sevenDaysAgo);
    if (autoLostErr) console.error("Auto-Lost update failed:", autoLostErr);

    // Step 2: Fetch all Follow-up Due
    const { data, error } = await supabase
      .from("quote_history")
      .select("company_name, grand_total, created_at, followup_sent_at")
      .eq("status", "Follow-up Due")
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Supabase query failed:", error);
      return new Response(JSON.stringify({ ok: false, error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const allRows = data ?? [];
    // Pending (no followup sent yet) — these go in the daily list
    const pending = allRows.filter((r) => !r.followup_sent_at);
    // Urgent — followup sent 6-7 days ago, will auto-lost in 24h
    const urgent = allRows.filter((r) => {
      if (!r.followup_sent_at) return false;
      const d = daysSince(r.followup_sent_at);
      return d >= 6 && d < 7;
    });

    const chatIds = [
      Deno.env.get("TELEGRAM_CHAT_ID_1"),
      Deno.env.get("TELEGRAM_CHAT_ID_2"),
    ].filter((v): v is string => !!v && v.length > 0);

    // Daily summary
    let summary: string;
    if (pending.length === 0) {
      summary = "✅ Good morning! No follow-ups pending today. Keep it up!";
    } else {
      const lines = pending
        .map((r) => `• ${r.company_name} — ${fmtINR(Number(r.grand_total ?? 0))} — quoted on ${fmtDate(r.created_at)}`)
        .join("\n");
      summary = `🔔 Good morning from Nirmal Enterprises!\n\nYou have ${pending.length} follow-ups pending:\n\n${lines}\n\nLog in to review: ${WEBSITE_URL}\n\nHave a productive day! 💪`;
    }
    const summaryResults = await sendToAll(chatIds, summary);

    // Urgent alert (separate message)
    let urgentResults: { chatId: string; ok: boolean; error?: string }[] = [];
    if (urgent.length > 0) {
      const lines = urgent
        .map((r) => {
          const d = daysSince(r.followup_sent_at!);
          return `• ${r.company_name} — ${fmtINR(Number(r.grand_total ?? 0))} — follow-up sent ${d} days ago`;
        })
        .join("\n");
      const urgentMsg =
        `⚠️ URGENT — Act before tomorrow!\n\n` +
        `These companies will be automatically marked as Lost in 24 hours:\n\n` +
        `${lines}\n\n` +
        `Reply 'converted [name]' or 'lost [name]' to update their status now.`;
      urgentResults = await sendToAll(chatIds, urgentMsg);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        pending: pending.length,
        urgent: urgent.length,
        summary_results: summaryResults,
        urgent_results: urgentResults,
      }),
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
