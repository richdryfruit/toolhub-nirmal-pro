import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { SeoLanding } from "@/components/SeoLanding";

const URL = "https://nirmalenterprises.net/taparia-tools-pune";

export const Route = createFileRoute("/taparia-tools-pune")({
  head: () => ({
    meta: [
      { title: "Taparia Tools Distributor Pune | Price List 2026 | Wholesale Supply" },
      {
        name: "description",
        content:
          "Nirmal Enterprises stocks the complete Taparia tools range in Pune. Updated 2026 price list, wholesale pricing, authorised supply. Spanners, pliers, screwdrivers, hammers and more.",
      },
      { property: "og:title", content: "Taparia Tools Distributor Pune — Complete Range, Updated Prices" },
      { property: "og:description", content: "Complete Taparia catalogue with live searchable 2026 price list. Wholesale supply across Pune and Maharashtra." },
      { property: "og:url", content: URL },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  component: TapariaPage,
});

const li = "text-sm font-medium text-foreground hover:text-primary transition-colors inline-flex items-center gap-1.5";

function TapariaPage() {
  return (
    <SeoLanding
      eyebrow="Taparia · Pune Distributor"
      h1="Taparia Tools Distributor Pune — Complete Range, Updated Prices"
      intro={
        <>
          Taparia is India's most trusted hand-tool brand and Nirmal Enterprises has distributed the complete catalogue for over three decades. We carry the deepest Taparia inventory in Pune — spanners, pliers, screwdrivers, hammers, chisels, files, hacksaws, measuring tapes — with the April 2026 price list applied live to our online search tool.
        </>
      }
      sections={[
        {
          heading: "Why Taparia is the Default for Indian Industry",
          body: (
            <>
              <p>
                Taparia has been manufacturing hand tools in Nashik since 1969 in a long-running technical collaboration originally tied to Bahco of Sweden. That heritage shows up in two ways that matter to a working tradesperson: BIS-compliant metric sizing that fits Indian fasteners precisely, and chrome-vanadium steel that holds an edge through years of site use. For MIDC factory toolkits, electrical contractor van stock, and general industrial procurement, Taparia is the default choice and has been for two generations.
              </p>
            </>
          ),
        },
        {
          heading: "The Complete Taparia Catalogue",
          body: (
            <>
              <p>
                <strong className="text-foreground">Spanners and wrenches:</strong> Double-ended (DEP), ring spanners, combination spanners (CS series), tubular box spanners, adjustable wrenches, pipe wrenches. Sizes from 6mm up to 80mm.
              </p>
              <p>
                <strong className="text-foreground">Pliers and cutters:</strong> Combination pliers, long-nose, side-cutting (1620, 1621 series), diagonal cutters, slip-joint, water-pump pliers, end-cutting nippers, electrician's insulated range.
              </p>
              <p>
                <strong className="text-foreground">Screwdrivers:</strong> The 800-series with the iconic red-and-black handle is the most ordered SKU in the entire Taparia line — slotted, Phillips, electricians' insulated, stubby, precision, and the complete screwdriver kits.
              </p>
              <p>
                <strong className="text-foreground">Striking tools:</strong> Ball-pein hammers, claw hammers, sledge hammers, soft-face mallets, rubber mallets, cross-pein hammers.
              </p>
              <p>
                <strong className="text-foreground">Cutting and finishing:</strong> Cold chisels, wood chisels, files (flat, round, half-round, triangular — bastard and second cut), hacksaw frames and blades, tin snips.
              </p>
              <p>
                <strong className="text-foreground">Measuring and miscellaneous:</strong> Steel measuring tapes, spirit levels, plumb bobs, oil cans, grease guns, allen key sets, socket sets.
              </p>
            </>
          ),
        },
        {
          heading: "How Taparia Pricing Actually Works",
          body: (
            <>
              <p>
                This is something we explain to almost every new buyer because Taparia's pricing structure isn't documented anywhere clearly online. There are three things to know.
              </p>
              <p>
                <strong className="text-foreground">Standard pack quantities:</strong> Most Taparia SKUs ship in fixed pack quantities — for example, screwdrivers in packs of 12, pliers in packs of 6, spanners in packs of 5 or 10 depending on size. Distributor pricing is built around these packs. You can buy below-pack quantities through us but the per-piece price is higher.
              </p>
              <p>
                <strong className="text-foreground">MRP vs distributor price:</strong> Taparia publishes an MRP, and authorised distributors work at a structured discount off MRP. Our wholesale pricing reflects this — it is generally well below the MRP printed on the packaging and well below what hardware shops charge over the counter.
              </p>
              <p>
                <strong className="text-foreground">GST rates:</strong> Standard Taparia hand tools attract 18% GST under their HSN code. A small group of items — oil cans, grease guns and a few specialty items — fall under different HSN codes at 5% GST. Our quotations apply the correct rate per line item so your Input Tax Credit is clean.
              </p>
            </>
          ),
        },
        {
          heading: "Updated April 2026 Price List — Live and Searchable",
          body: (
            <p>
              Use the search bar above to query any Taparia model number — combination spanner 8-9mm, screwdriver 901, plier 1620-7, anything — and you'll see the current April 2026 distributor price applied to that exact SKU. This is updated whenever Taparia issues a revision, so what you see is what you pay. No PDF downloads, no outdated price lists.
            </p>
          ),
        },
        {
          heading: "Why Taparia Beats Imported Brands for Indian Industrial Use",
          body: (
            <p>
              Imported hand tools — Snap-on, Beta, Wera — are excellent products but priced 4-10x above Taparia. For one bench in a precision lab they may be justified. For kitting out a 30-technician MIDC maintenance team, the maths doesn't work. Taparia delivers 85-90% of the durability and fit at a fraction of the cost, with parts and replacements always available locally. That's why almost every Pune industrial setup runs on Taparia.
            </p>
          ),
        },
        {
          heading: "Ordering, Minimums and Delivery",
          body: (
            <p>
              There is no minimum order through our quotation tool — search, add SKUs, and request pricing. For bulk orders we offer pack-quantity discounts. Bhosari customers collect same-day, Pune district delivers next-day, and we ship across Maharashtra by standard transport with all documentation handled at our end.
            </p>
          ),
        },
      ]}
      related={
        <>
          <li><Link to="/hand-tools-supplier-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Hand Tools Supplier Pune</Link></li>
          <li><Link to="/stanley-tools-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Stanley Tools Distributor Pune</Link></li>
          <li><Link to="/tools-distributor-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Tools Distributor Pune — Overview</Link></li>
          <li><Link to="/catalogues" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> All Catalogues &amp; Price Lists</Link></li>
        </>
      }
      searchPlaceholder="Search Taparia — e.g. 1620-7, CS-08, screwdriver 901..."
    />
  );
}
