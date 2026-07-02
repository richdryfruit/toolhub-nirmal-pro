// Check staff/boss password edge function.
// Reads STAFF_PASSWORD and BOSS_PASSWORD from Supabase secrets.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const attempts = new Map<string, { count: number; reset: number }>();
const LIMIT = 5;
const WINDOW_MS = 60_000;

function checkRate(ip: string): boolean {
  const now = Date.now();
  const rec = attempts.get(ip);
  if (!rec || now > rec.reset) {
    attempts.set(ip, { count: 1, reset: now + WINDOW_MS });
    return true;
  }
  if (rec.count >= LIMIT) return false;
  rec.count++;
  return true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ success: false, error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("cf-connecting-ip") ||
    "unknown";

  if (!checkRate(ip)) {
    return new Response(
      JSON.stringify({ success: false, error: "Too many attempts. Try again in a minute." }),
      { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  let password = "";
  try {
    const body = await req.json();
    password = typeof body?.password === "string" ? body.password : "";
  } catch {
    /* ignore */
  }

  const boss = Deno.env.get("BOSS_PASSWORD") ?? "";
  const staff = Deno.env.get("STAFF_PASSWORD") ?? "";

  let role: "boss" | "staff" | null = null;
  if (boss.length > 0 && password === boss) role = "boss";
  else if (staff.length > 0 && password === staff) role = "staff";

  return new Response(
    JSON.stringify({ success: role !== null, role }),
    { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
