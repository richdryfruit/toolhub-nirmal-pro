// deno-lint-ignore-file no-explicit-any
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT =
  "You are an expert hardware tool distributor. Extract the requested tools from the user's message or image. Return strictly a JSON array of objects with keys: `brand` (string or null), `model_or_desc` (string), and `qty` (number, default 1). Return ONLY the JSON array, no prose, no markdown fences.";

function extractJsonArray(text: string): any[] {
  if (!text) return [];
  // Strip markdown fences if any
  const cleaned = text.replace(/```json\s*|\s*```/g, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.items)) return parsed.items;
  } catch { /* fallthrough */ }
  // Find first [ ... ]
  const m = cleaned.match(/\[[\s\S]*\]/);
  if (m) {
    try {
      const arr = JSON.parse(m[0]);
      if (Array.isArray(arr)) return arr;
    } catch { /* ignore */ }
  }
  return [];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const { text, image } = await req.json().catch(() => ({}));
    if (!text && !image) {
      return new Response(
        JSON.stringify({ error: "Provide `text` or `image`." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "LOVABLE_API_KEY not configured." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const userContent: any[] = [];
    if (text && typeof text === "string") {
      userContent.push({ type: "text", text });
    }
    if (image && typeof image === "string") {
      // Accept either a raw base64 or a data URL
      const dataUrl = image.startsWith("data:")
        ? image
        : `data:image/jpeg;base64,${image}`;
      userContent.push({ type: "image_url", image_url: { url: dataUrl } });
    }
    if (userContent.length === 0) {
      userContent.push({ type: "text", text: "(empty)" });
    }

    const aiRes = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userContent },
          ],
          response_format: { type: "json_object" },
        }),
      },
    );

    if (!aiRes.ok) {
      const errText = await aiRes.text().catch(() => "");
      console.error("AI gateway error:", aiRes.status, errText);
      if (aiRes.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Try again shortly." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (aiRes.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please top up in Lovable workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ error: "AI request failed.", detail: errText }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const data = await aiRes.json();
    const content: string = data?.choices?.[0]?.message?.content ?? "";
    const items = extractJsonArray(content)
      .filter((x) => x && typeof x === "object")
      .map((x) => ({
        brand: typeof x.brand === "string" ? x.brand : null,
        model_or_desc: String(x.model_or_desc ?? x.model ?? x.description ?? "").trim(),
        qty: Number.isFinite(Number(x.qty)) && Number(x.qty) > 0 ? Math.floor(Number(x.qty)) : 1,
      }))
      .filter((x) => x.model_or_desc.length > 0);

    return new Response(JSON.stringify({ items }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("parse-rfq error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
