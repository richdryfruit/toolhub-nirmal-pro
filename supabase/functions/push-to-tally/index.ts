// Forwards quotation data to local TallyPrime bridge running on the office PC.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const BRIDGE_URL = Deno.env.get("TALLY_BRIDGE_URL") ?? "https://synthesis-putdown-cane.ngrok-free.dev";
const BRIDGE_SECRET = Deno.env.get("TALLY_BRIDGE_SECRET") ?? "";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function fetchWithTimeout(url: string, init: RequestInit, ms = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctl.signal });
  } finally {
    clearTimeout(t);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const action = (body as { action?: string }).action ?? "push";

    if (action === "health") {
      try {
        const res = await fetchWithTimeout(
          `${BRIDGE_URL.replace(/\/+$/, "")}/health`,
          { method: "GET", headers: { "X-Bridge-Secret": BRIDGE_SECRET } },
          4000,
        );
        const data = await res.json().catch(() => ({}));
        return json({ ok: res.ok, bridge: true, tally: !!data?.tally, raw: data });
      } catch (e) {
        return json({ ok: false, bridge: false, tally: false, error: String(e) });
      }
    }

    // push action
    const res = await fetchWithTimeout(
      `${BRIDGE_URL.replace(/\/+$/, "")}/push-to-tally`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Bridge-Secret": BRIDGE_SECRET,
        },
        body: JSON.stringify(body),
      },
      15000,
    );

    const text = await res.text();
    let parsed: unknown = null;
    try { parsed = JSON.parse(text); } catch { parsed = { message: text }; }

    if (!res.ok) {
      const msg = (parsed as { error?: string; message?: string })?.error
        ?? (parsed as { message?: string })?.message
        ?? `Bridge returned ${res.status}`;
      return json({ ok: false, error: msg, status: res.status, raw: parsed }, 200);
    }
    return json({ ok: true, data: parsed });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const friendly = /abort|timeout/i.test(msg)
      ? "Cannot connect to Tally bridge. Make sure the bridge script is running on the office PC and you're on the office network."
      : msg;
    return json({ ok: false, error: friendly }, 200);
  }
});
