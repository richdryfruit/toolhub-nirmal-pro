// Telegram webhook: lets staff update quote statuses by messaging the bot.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-telegram-bot-api-secret-token",
};

function fmtINR(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

// Levenshtein distance
function lev(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

type Quote = {
  id: string;
  company_name: string;
  status: string;
  grand_total: number | null;
  followup_sent_at: string | null;
};

// Fuzzy match — returns all candidate matches. Lower score = better.
function fuzzyMatch(query: string, quotes: Quote[]): { quote: Quote; score: number }[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: { quote: Quote; score: number }[] = [];
  for (const row of quotes) {
    const name = row.company_name.toLowerCase();
    let score = Infinity;
    if (name === q) score = 0;
    else if (name.startsWith(q)) score = 0.5;
    else if (name.includes(q)) score = 1;
    else {
      // word-prefix
      const words = name.split(/\s+/);
      const qWords = q.split(/\s+/);
      let wordHit = false;
      for (const w of words) {
        for (const qw of qWords) {
          if (w.startsWith(qw) && qw.length >= 3) {
            wordHit = true;
            score = Math.min(score, 1.5);
          }
        }
      }
      if (!wordHit) {
        // Levenshtein on first portion
        const slice = name.slice(0, Math.max(q.length, 4));
        const d = lev(slice, q);
        if (d <= 3) score = 2 + d;
        else {
          const dFull = lev(name, q);
          if (dFull <= 3) score = 2 + dFull;
        }
      }
    }
    if (score < Infinity) scored.push({ quote: row, score });
  }
  scored.sort((a, b) => a.score - b.score);
  // Keep all near-best matches
  if (scored.length === 0) return [];
  const best = scored[0].score;
  return scored.filter((s) => s.score <= best + 0.5);
}

async function sendTelegram(chatId: string | number, text: string) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY");
  if (!LOVABLE_API_KEY || !TELEGRAM_API_KEY) throw new Error("Telegram credentials missing");
  const res = await fetch(`${GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  if (!res.ok) {
    console.error("Telegram send failed", res.status, await res.text().catch(() => ""));
  }
}

type Intent = "followup_sent" | "converted" | "lost" | "status" | "unknown";

function parseIntent(raw: string): { intent: Intent; companyQuery: string } {
  const text = raw.toLowerCase().trim();

  // Status check
  if (/\b(status|check|how many|show)\b/.test(text) && !/(sent|followed|called|contacted|converted|won|closed|order|lost|no response|not interested|dropped|drop)/.test(text)) {
    return { intent: "status", companyQuery: "" };
  }

  // Followup sent
  const followupPatterns = [
    /\bsent\s+followup\b/, /\bfollowup\s+sent\b/, /\bfollowed\s+up\b/,
    /\bcalled\b/, /\bcontacted\b/, /\bfollow[-\s]?up(ed)?\b/,
  ];
  for (const p of followupPatterns) {
    if (p.test(text)) {
      const company = raw.replace(new RegExp(p.source + "|\\b(to|with)\\b", "gi"), " ").trim();
      return { intent: "followup_sent", companyQuery: cleanQuery(company) };
    }
  }

  // Converted
  const convPatterns = [
    /\bconverted\b/, /\border\s+received\b/, /\border\s+confirmed\b/,
    /\bclosed\b/, /\bwon\b/, /\bgot\s+order\s+from\b/, /\bgot\s+order\b/,
  ];
  for (const p of convPatterns) {
    if (p.test(text)) {
      const company = raw.replace(new RegExp(p.source + "|\\b(from|to|with)\\b", "gi"), " ").trim();
      return { intent: "converted", companyQuery: cleanQuery(company) };
    }
  }

  // Lost
  const lostPatterns = [
    /\blost\b/, /\bno\s+response\b/, /\bnot\s+interested\b/, /\bdropped\b/, /\bdrop\b/,
  ];
  for (const p of lostPatterns) {
    if (p.test(text)) {
      const company = raw.replace(new RegExp(p.source + "|\\b(from|to|with)\\b", "gi"), " ").trim();
      return { intent: "lost", companyQuery: cleanQuery(company) };
    }
  }

  return { intent: "unknown", companyQuery: "" };
}

function cleanQuery(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const update = await req.json().catch(() => ({}));
    const message = update.message ?? update.edited_message;
    const chatId = message?.chat?.id;
    const text: string = message?.text ?? "";

    if (!chatId || !text) {
      return new Response(JSON.stringify({ ok: true, ignored: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Authorized chat IDs only
    const allowed = [
      Deno.env.get("TELEGRAM_CHAT_ID_1"),
      Deno.env.get("TELEGRAM_CHAT_ID_2"),
    ].filter((v): v is string => !!v);
    if (!allowed.includes(String(chatId))) {
      console.warn("Unauthorized chat ID:", chatId);
      return new Response(JSON.stringify({ ok: true, ignored: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { intent, companyQuery } = parseIntent(text);

    if (intent === "unknown") {
      await sendTelegram(chatId,
        "I didn't understand that. You can tell me things like:\n" +
        "• 'sent followup to [company]'\n" +
        "• '[company] converted'\n" +
        "• '[company] lost'\n" +
        "• 'show status'"
      );
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (intent === "status") {
      const monthStart = new Date();
      monthStart.setUTCDate(1);
      monthStart.setUTCHours(0, 0, 0, 0);
      const monthIso = monthStart.toISOString();

      const [pending, converted, lost] = await Promise.all([
        supabase.from("quote_history").select("id", { count: "exact", head: true }).eq("status", "Follow-up Due"),
        supabase.from("quote_history").select("id", { count: "exact", head: true }).eq("status", "Converted").gte("status_updated_at", monthIso),
        supabase.from("quote_history").select("id", { count: "exact", head: true }).eq("status", "Lost").gte("status_updated_at", monthIso),
      ]);

      await sendTelegram(chatId,
        `📊 Current Status:\n\n` +
        `• Follow-ups Due: ${pending.count ?? 0}\n` +
        `• Converted this month: ${converted.count ?? 0}\n` +
        `• Lost this month: ${lost.count ?? 0}`
      );
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // intents that need company match
    if (!companyQuery) {
      await sendTelegram(chatId, "Please include a company name. Example: 'sent followup to sharma tools'");
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Scope: followup_sent only matches 'Follow-up Due'; converted/lost match any active (not already Converted/Lost)
    const statusFilter = intent === "followup_sent"
      ? ["Follow-up Due"]
      : ["Quoted", "Follow-up Due"];

    const { data: rows, error } = await supabase
      .from("quote_history")
      .select("id, company_name, status, grand_total, followup_sent_at")
      .in("status", statusFilter);

    if (error) {
      console.error("Query error:", error);
      await sendTelegram(chatId, "Database error. Please try again shortly.");
      return new Response(JSON.stringify({ ok: false }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const matches = fuzzyMatch(companyQuery, (rows ?? []) as Quote[]);

    if (matches.length === 0) {
      await sendTelegram(chatId, `Could not find a match for '${companyQuery}'. Please try again with more of the company name.`);
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (matches.length > 1) {
      const list = matches.slice(0, 10).map((m) => `• ${m.quote.company_name}`).join("\n");
      await sendTelegram(chatId,
        `I found ${matches.length} possible matches for '${companyQuery}'. Which one?\n\n${list}\n\nReply with more of the company name.`
      );
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const target = matches[0].quote;
    const now = new Date().toISOString();

    if (intent === "followup_sent") {
      const { error: upErr } = await supabase
        .from("quote_history")
        .update({ followup_sent_at: now, status_manually_set: true, status_updated_at: now })
        .eq("id", target.id);
      if (upErr) {
        console.error(upErr);
        await sendTelegram(chatId, "Failed to update. Try again.");
      } else {
        await sendTelegram(chatId, `✅ Got it! Follow-up marked as sent for ${target.company_name}. I'll alert you in 7 days if they haven't converted.`);
      }
    } else if (intent === "converted") {
      const { error: upErr } = await supabase
        .from("quote_history")
        .update({ status: "Converted", status_manually_set: true })
        .eq("id", target.id);
      if (upErr) {
        console.error(upErr);
        await sendTelegram(chatId, "Failed to update. Try again.");
      } else {
        await sendTelegram(chatId, `🎉 Excellent! ${target.company_name} marked as Converted. Great work!`);
      }
    } else if (intent === "lost") {
      const { error: upErr } = await supabase
        .from("quote_history")
        .update({ status: "Lost", status_manually_set: true })
        .eq("id", target.id);
      if (upErr) {
        console.error(upErr);
        await sendTelegram(chatId, "Failed to update. Try again.");
      } else {
        await sendTelegram(chatId, `📋 Noted. ${target.company_name} marked as Lost.`);
      }
    }

    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("Unhandled error:", msg);
    return new Response(JSON.stringify({ ok: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
