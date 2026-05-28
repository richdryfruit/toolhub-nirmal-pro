import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { SeoLanding } from "@/components/SeoLanding";

const URL = "https://nirmalenterprises.net/hand-tools-supplier-pune";

export const Route = createFileRoute("/hand-tools-supplier-pune")({
  head: () => ({
    meta: [
      { title: "Hand Tools Supplier Pune | Taparia Stanley Kristeel | Wholesale & Industrial Supply" },
      {
        name: "description",
        content:
          "Nirmal Enterprises supplies the complete range of hand tools in Pune — spanners, pliers, screwdrivers, hammers from Taparia, Stanley, and Kristeel. Wholesale prices, GST invoice, instant quotation.",
      },
      { property: "og:title", content: "Hand Tools Supplier in Pune — All Brands, Best Prices" },
      { property: "og:description", content: "Multi-brand hand tools wholesale supply across Pune — Taparia, Stanley, Kristeel — with GST-ready quotations." },
      { property: "og:url", content: URL },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  component: HandToolsPage,
});

const li = "text-sm font-medium text-foreground hover:text-primary transition-colors inline-flex items-center gap-1.5";

function HandToolsPage() {
  return (
    <SeoLanding
      eyebrow="Hand Tools · Pune Supply"
      h1="Hand Tools Supplier in Pune — All Brands, Best Prices"
      intro={
        <>
          Nirmal Enterprises is a multi-brand hand-tools supplier in Pune carrying the complete catalogues of Taparia, Stanley Black &amp; Decker, and Kristeel — the three brands that cover essentially every requirement an Indian industrial or construction site can throw at you. We supply contractors, MIDC factories, hardware-shop resellers, and individual professionals from a single quotation tool.
        </>
      }
      sections={[
        {
          heading: "Choosing the Right Brand for the Right Application",
          body: (
            <>
              <p>
                There's a lot of nonsense online about which hand-tool brand is "best". The honest answer is that the three brands we distribute each occupy a clear position and the right choice depends on what you're doing.
              </p>
              <p>
                <strong className="text-foreground">Taparia</strong> is the default for Indian industrial use — MIDC factory toolkits, electrical contractor van stock, general construction. BIS-compliant metric sizing, chrome-vanadium steel, priced sensibly for kitting out a full team. Read more on the <Link to="/taparia-tools-pune" className="text-primary hover:underline">Taparia distributor page</Link>.
              </p>
              <p>
                <strong className="text-foreground">Stanley</strong> is the professional and export-quality choice — better ergonomics, lifetime warranty on hand tools, the FatMax line for heavy-duty use, and the brand recognition that corporate purchase departments don't question. Details on the <Link to="/stanley-tools-pune" className="text-primary hover:underline">Stanley distributor page</Link>.
              </p>
              <p>
                <strong className="text-foreground">Kristeel</strong> is the precision-measuring specialist — steel rules, try squares, combination squares, calipers, micrometers, protractors. When tolerance matters in fabrication, instrumentation or quality-control work, Kristeel is the Indian standard.
              </p>
            </>
          ),
        },
        {
          heading: "Hand Tool Categories We Cover",
          body: (
            <>
              <p>
                <strong className="text-foreground">Spanners and wrenches:</strong> Double-ended, ring, combination, tubular box, adjustable, pipe wrenches, socket sets. Metric and SAE.
              </p>
              <p>
                <strong className="text-foreground">Pliers and cutters:</strong> Combination, long-nose, side-cutting, diagonal, slip-joint, water-pump, locking, end-cutting nippers, electrician's insulated VDE-rated.
              </p>
              <p>
                <strong className="text-foreground">Screwdrivers and bits:</strong> Slotted, Phillips, Torx, hex, precision, stubby, insulated VDE 1000V, full screwdriver kits, magnetic bit holders, bit sets.
              </p>
              <p>
                <strong className="text-foreground">Hammers and mallets:</strong> Ball-pein, claw, cross-pein, sledge, club, rubber and soft-face mallets, dead-blow hammers.
              </p>
              <p>
                <strong className="text-foreground">Measuring and marking:</strong> Steel measuring tapes (3m / 5m / 8m / 10m), spirit levels, plumb bobs, steel rules, try squares, combination squares, vernier calipers, micrometers, marking gauges, scribers.
              </p>
              <p>
                <strong className="text-foreground">Files and cutting:</strong> Files (flat, round, half-round, triangular, square; bastard, second-cut and smooth), hacksaw frames and blades, snips and shears, cold and wood chisels, punches.
              </p>
            </>
          ),
        },
        {
          heading: "Serving Pune's Industrial Belt",
          body: (
            <p>
              Our two operating locations — Raviwar Peth (city) and Bhosari MIDC (industrial) — let us serve the full Pune industrial spread. We deliver into Bhosari, Pimpri Chinchwad, Chakan, Talegaon, Ranjangaon MIDC, Hinjewadi, Wagholi and the surrounding industrial pockets. Same-day collection from Bhosari, next-day delivery within Pune district, and standard-transport dispatch for the rest of Maharashtra.
            </p>
          ),
        },
        {
          heading: "Wholesale Pricing for Hardware Shops and Resellers",
          body: (
            <p>
              We've supplied independent hardware shops across Pune for decades. The proposition is straightforward: distributor pricing, complete-catalogue availability, GST invoices with correct HSN codes per line item, and once a track record is established, credit terms suited to a working shop. Many of our reseller accounts have been buying from us for over twenty years — the model works because we treat the reseller as a partner, not as a fluctuating retail customer.
            </p>
          ),
        },
        {
          heading: "Multi-Brand Quotations in a Single Tool",
          body: (
            <p>
              Most distributors force you to ask separately for each brand. We don't. Use the search above — type any model number from Taparia, Stanley, or any other brand we carry, and add it to the same quotation. You'll receive a single consolidated GST quotation covering everything, with each brand priced from its current authorised rate. This is genuinely unique among Pune tool distributors and saves procurement teams real time.
            </p>
          ),
        },
        {
          heading: "How to Get a Quotation",
          body: (
            <p>
              Search above, add the SKUs you need from any brand, hit submit, and our trade desk responds with formal GST pricing — usually within hours during business days. No login, no minimum, no commitment. If you'd rather talk first, the contact details are at the bottom of this page.
            </p>
          ),
        },
      ]}
      related={
        <>
          <li><Link to="/taparia-tools-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Taparia Tools Distributor Pune</Link></li>
          <li><Link to="/stanley-tools-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Stanley Tools Distributor Pune</Link></li>
          <li><Link to="/power-tools-distributor-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Power Tools Distributor Pune</Link></li>
          <li><Link to="/tools-distributor-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Tools Distributor Pune — Overview</Link></li>
        </>
      }
      searchPlaceholder="Search any hand tool by model — Taparia, Stanley, Kristeel..."
    />
  );
}
