import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { SeoLanding } from "@/components/SeoLanding";

const URL = "https://nirmalenterprises.net/tools-distributor-pune";

export const Route = createFileRoute("/tools-distributor-pune")({
  head: () => ({
    meta: [
      { title: "Tools Distributor Pune | Bosch Stanley Taparia Kristeel | Nirmal Enterprises" },
      {
        name: "description",
        content:
          "Nirmal Enterprises — Pune's most trusted tools distributor. Authorised dealer for Bosch, Stanley, Taparia, and Kristeel. Wholesale prices, instant online quotation, GST invoice. Serving all of Pune and MIDC.",
      },
      { property: "og:title", content: "Tools Distributor in Pune — Nirmal Enterprises" },
      { property: "og:description", content: "Authorised distributor of Bosch, Stanley, Taparia and Kristeel. Instant online quotation, GST invoices, pan-Maharashtra delivery." },
      { property: "og:url", content: URL },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  component: ToolsDistributorPage,
});

const li = "text-sm font-medium text-foreground hover:text-primary transition-colors inline-flex items-center gap-1.5";

function ToolsDistributorPage() {
  return (
    <SeoLanding
      eyebrow="Pune's Trusted Tools Distributor"
      h1="Tools Distributor in Pune — Nirmal Enterprises"
      intro={
        <>
          Nirmal Enterprises has supplied professional tools across Pune since 1989 — over thirty-five years of distributing genuine, warranty-backed products to the city's contractors, factories, fabricators, hardware retailers and procurement teams. We operate from two locations: our city headquarters in Raviwar Peth and a dedicated branch in Bhosari MIDC serving the industrial belt.
        </>
      }
      sections={[
        {
          heading: "The Brands We Distribute",
          body: (
            <>
              <p>
                <strong className="text-foreground">Bosch</strong> — Authorised distributor for the full Bosch Professional power-tool range: cordless drills and impact drivers, angle grinders, rotary hammers, jigsaws, circular saws and the matching accessory line. Full details on the <Link to="/bosch-tools-pune" className="text-primary hover:underline">Bosch distributor page</Link>.
              </p>
              <p>
                <strong className="text-foreground">Stanley Black &amp; Decker</strong> — Authorised distributor and a Category Champion for hand tools. Complete Stanley hand-tool catalogue, FatMax line, insulated VDE electrical range, storage and measuring. See the <Link to="/stanley-tools-pune" className="text-primary hover:underline">Stanley distributor page</Link>.
              </p>
              <p>
                <strong className="text-foreground">Taparia</strong> — The complete Taparia catalogue with the live April 2026 price list applied to our online search. The default Indian industrial hand-tool brand. More on the <Link to="/taparia-tools-pune" className="text-primary hover:underline">Taparia distributor page</Link>.
              </p>
              <p>
                <strong className="text-foreground">Kristeel</strong> — The Indian precision-measuring standard: steel rules, try squares, combination squares, calipers, micrometers, protractors. Essential for fabrication, instrumentation and quality-control work.
              </p>
              <p>
                Alongside these four we carry over fifty additional brands including DeWalt, HiKOKI, Jhalani, Multitec, Meco, Jainson and Rabro — visible across our catalogues and searchable through the tool above.
              </p>
            </>
          ),
        },
        {
          heading: "What Sets Nirmal Enterprises Apart",
          body: (
            <>
              <p>
                <strong className="text-foreground">Authorised supply.</strong> Every product ships from official Indian supply chains with full manufacturer warranty, traceable serial numbers, and GST invoices that carry the correct HSN code for clean Input Tax Credit.
              </p>
              <p>
                <strong className="text-foreground">Instant online quotation tool.</strong> This is genuinely unique among Pune tool distributors. Search any product across any brand we carry, add to a single quotation, submit, and receive formal GST pricing back the same business day. No login, no PDF downloads, no waiting for a salesperson to call back.
              </p>
              <p>
                <strong className="text-foreground">Live price list.</strong> The Taparia and Bosch pricing you see in our search reflects the current authorised rate, not last year's PDF. When manufacturers issue revisions, we update.
              </p>
              <p>
                <strong className="text-foreground">GST-ready invoices.</strong> Correct HSN per line item, GST split out, GSTIN handled correctly for both interstate and intrastate buyers.
              </p>
              <p>
                <strong className="text-foreground">Marathi language support.</strong> Our trade desk responds in Marathi, Hindi or English depending on the customer's preference — important for working-trade buyers across Pune district.
              </p>
            </>
          ),
        },
        {
          heading: "Who We Serve",
          body: (
            <p>
              Electrical contractors wiring residential and commercial projects, construction companies running RCC and finishing work, MIDC factory maintenance teams across Bhosari, Chakan, Ranjangaon and Talegaon, hardware-shop resellers across Pune and the surrounding districts, plumbers, carpenters and interior fit-out teams, instrumentation and fabrication firms, and procurement managers running multi-site operations. Roughly half our volume is repeat trade — many accounts have been with us for over two decades.
            </p>
          ),
        },
        {
          heading: "Coverage Area",
          body: (
            <p>
              Pune city, Pimpri Chinchwad, Bhosari, Chakan, Talegaon, Ranjangaon MIDC, Hinjewadi, Wagholi and the surrounding industrial pockets — same-day from Bhosari, next-day within Pune district. Pan-Maharashtra dispatch via standard transport for Mumbai, Nashik, Aurangabad, Kolhapur, Nagpur and the rest of the state, with all logistics documentation handled at our end.
            </p>
          ),
        },
        {
          heading: "How Our Quotation System Works",
          body: (
            <>
              <p>
                <strong className="text-foreground">Step 1.</strong> Use the search bar at the top of this page (or any page on the site). Type any model number, brand, or description — Bosch GSR 12V, Taparia 1620-7, Stanley FatMax tape — and the live database returns matches with current pricing.
              </p>
              <p>
                <strong className="text-foreground">Step 2.</strong> Add the products you need to your quotation. You can mix brands freely on a single quotation.
              </p>
              <p>
                <strong className="text-foreground">Step 3.</strong> Submit your contact details and the system generates a formal GST quotation. Our trade desk reviews it, confirms availability, and sends the final document — usually within a few hours during business days.
              </p>
              <p>
                <strong className="text-foreground">Step 4.</strong> Accept, raise a PO, and we dispatch. For established accounts we run on credit terms; for new accounts the first order is typically against payment.
              </p>
            </>
          ),
        },
        {
          heading: "What Customers Say",
          body: (
            <p className="italic text-muted-foreground">
              "Have been buying Taparia and Bosch from Nirmal for 15+ years — quotations come through fast and the pricing is always honest." — Add your testimonial here. (Reach out via the contact form below or directly to our trade desk and we'll add real customer quotes to this section.)
            </p>
          ),
        },
      ]}
      related={
        <>
          <li><Link to="/bosch-tools-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Bosch Tools Distributor Pune</Link></li>
          <li><Link to="/stanley-tools-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Stanley Tools Distributor Pune</Link></li>
          <li><Link to="/taparia-tools-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Taparia Tools Distributor Pune</Link></li>
          <li><Link to="/hand-tools-supplier-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Hand Tools Supplier Pune</Link></li>
          <li><Link to="/power-tools-distributor-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Power Tools Distributor Pune</Link></li>
        </>
      }
      searchPlaceholder="Search any tool — Bosch, Stanley, Taparia, Kristeel..."
    />
  );
}
