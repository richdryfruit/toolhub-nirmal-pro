// Sends an order email via Resend with the quotation PDF attached.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface OrderItem {
  brand?: string;
  modelNo: string;
  description: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  gstRate?: number;
  gstAmount?: number;
  totalInclGst?: number;
}

interface Payload {
  customerEmail: string;
  companyName: string;
  selectedFirm: string;
  orderItems: OrderItem[];
  grandTotal: number;
  discountedTotal?: number;
  totalGst?: number;
  grandTotalIncl?: number;
  pdfBase64: string;
}

const FIRM_RECIPIENTS: Record<string, string> = {
  "Nirmal Enterprises": "nirmal.ent@gmail.com",
  "Techno Electrical Trading Engineers": "tete.pimpri@gmail.com",
};

function fmtINR(n: number) {
  return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function safeName(s: string) {
  return (
    (s || "customer")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "customer"
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const apiKey = Deno.env.get("RESEND_API_KEY");
    if (!apiKey) throw new Error("RESEND_API_KEY not configured");

    const body = (await req.json()) as Payload;
    const {
      customerEmail,
      companyName,
      selectedFirm,
      orderItems,
      grandTotal,
      discountedTotal,
      totalGst,
      grandTotalIncl,
      pdfBase64,
    } = body;

    const recipient = FIRM_RECIPIENTS[selectedFirm];
    if (!recipient) throw new Error(`Unknown firm: ${selectedFirm}`);

    const itemLines = orderItems
      .map((i) => {
        const gstStr =
          i.gstRate != null && i.gstAmount != null
            ? ` | GST ${i.gstRate}% (${fmtINR(i.gstAmount)}) | Total incl. GST ${fmtINR(i.totalInclGst ?? i.lineTotal + i.gstAmount)}`
            : "";
        return `  [${i.brand ?? "-"}] ${i.modelNo} | ${i.description} | Qty ${i.qty} | ${fmtINR(i.unitPrice)} | ${fmtINR(i.lineTotal)}${gstStr}`;
      })
      .join("\n");

    // GST breakdown
    let sub5 = 0,
      gst5 = 0,
      sub18 = 0,
      gst18 = 0;
    for (const i of orderItems) {
      if (i.gstRate === 5) {
        sub5 += i.lineTotal;
        gst5 += i.gstAmount ?? 0;
      } else if (i.gstRate === 18) {
        sub18 += i.lineTotal;
        gst18 += i.gstAmount ?? 0;
      }
    }
    const breakdownLines: string[] = [];
    if (sub5 > 0 && sub18 > 0) {
      breakdownLines.push(`  5% GST on ${fmtINR(sub5)}: ${fmtINR(gst5)}`);
      breakdownLines.push(`  18% GST on ${fmtINR(sub18)}: ${fmtINR(gst18)}`);
    }

    const totalLines: string[] = [];
    totalLines.push(`Subtotal (before GST): ${fmtINR(grandTotal)}`);
    if (discountedTotal != null && discountedTotal !== grandTotal) {
      totalLines.push(`After discount: ${fmtINR(discountedTotal)}`);
    }
    if (breakdownLines.length) totalLines.push(...breakdownLines);
    if (totalGst != null) totalLines.push(`Total GST: ${fmtINR(totalGst)}`);
    if (grandTotalIncl != null)
      totalLines.push(`Grand Total (incl. GST): ${fmtINR(grandTotalIncl)}`);
    else totalLines.push(`Grand Total: ${fmtINR(grandTotal)}`);
    const totalLine = totalLines.join("\n");

    const text = `Dear ${selectedFirm} Team,

You have received a new order request from ${companyName}.

Customer email: ${customerEmail}

Order Summary:
${itemLines}

${totalLine}

Please find the quotation attached.

This order was placed via the Nirmal Enterprises website.`;

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const filename = `quotation_${safeName(companyName)}_${dd}-${mm}-${yyyy}.pdf`;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Nirmal Enterprises <onboarding@resend.dev>",
        to: [recipient],
        reply_to: customerEmail,
        subject: `New Order Request — ${companyName}`,
        text,
        attachments: [{ filename, content: pdfBase64 }],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Resend error:", errText);
      throw new Error(`Resend send failed: ${res.status} ${errText}`);
    }

    const data = await res.json();
    return new Response(JSON.stringify({ success: true, id: data.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("send-order-email error:", err);
    return new Response(
      JSON.stringify({ success: false, error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
