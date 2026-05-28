import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { SeoLanding } from "@/components/SeoLanding";

const URL = "https://nirmalenterprises.net/bosch-tools-pune";

export const Route = createFileRoute("/bosch-tools-pune")({
  head: () => ({
    meta: [
      { title: "Bosch Tools Distributor Pune | Wholesale & Authorised Supply | Nirmal Enterprises" },
      {
        name: "description",
        content:
          "Nirmal Enterprises is an authorised Bosch tools distributor in Pune. Buy Bosch power tools, cordless drills, angle grinders at wholesale prices with GST invoice. Serving Pimpri Chinchwad, Bhosari, MIDC.",
      },
      { property: "og:title", content: "Authorised Bosch Tools Distributor in Pune" },
      { property: "og:description", content: "Genuine Bosch power tools at wholesale prices with full warranty and GST invoice." },
      { property: "og:url", content: URL },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  component: BoschPage,
});

const li = "text-sm font-medium text-foreground hover:text-primary transition-colors inline-flex items-center gap-1.5";

function BoschPage() {
  return (
    <SeoLanding
      eyebrow="Bosch · Pune Distributor"
      h1="Authorised Bosch Tools Distributor in Pune"
      intro={
        <>
          Nirmal Enterprises has been distributing Bosch power tools across Pune and the wider Maharashtra industrial belt for over two decades. As an authorised channel partner, every product we ship carries Bosch India's full manufacturer warranty, official pricing, and a GST-compliant invoice with the correct HSN code for Input Tax Credit.
        </>
      }
      sections={[
        {
          heading: "What 'Authorised' Actually Means",
          body: (
            <>
              <p>
                The Indian power tools market is flooded with grey-market and re-boxed stock. An authorised distributor like Nirmal Enterprises sources directly from Bosch's official supply chain. That means three things matter to you as a buyer: the serial number on the tool is traceable in Bosch's service database, you get the full 6 or 12 month manufacturer warranty (not a "shop warranty"), and replacement parts and chargers will always be genuine Bosch components.
              </p>
              <p>
                We've been a Bosch trade partner for years and our Bhosari branch keeps deep stock of the fastest-moving SKUs so contractors and procurement teams aren't stuck waiting on a national logistics queue.
              </p>
            </>
          ),
        },
        {
          heading: "Bosch Product Categories We Stock",
          body: (
            <>
              <p>
                <strong className="text-foreground">Cordless range (GSR, GSB, GDX series):</strong> The GSR drill drivers are the workhorse for electrical contractors and panel builders — light, balanced, and consistent torque. The GSB hammer drill drivers add a chipping mode for concrete and brickwork. GDX impact wrenches are the go-to for steel fabrication and assembly lines. All share Bosch's 12V and 18V battery platforms, so a single battery investment scales across the whole site.
              </p>
              <p>
                <strong className="text-foreground">Angle grinders (GWS series):</strong> From the 4-inch GWS 600 for daily fabrication work up to the heavy 7-inch and 9-inch models for cutting structural steel and stone. We stock the matching grinding and cut-off discs as well — accessory mismatch is a common cause of accidents and we steer customers towards the right combination.
              </p>
              <p>
                <strong className="text-foreground">Rotary hammers (GBH series):</strong> SDS-Plus and SDS-Max hammers for masonry, RCC drilling and light demolition. The GBH 2-26 is the most common model on construction sites in Pune — versatile, reliable, and serviceable locally.
              </p>
              <p>
                <strong className="text-foreground">Accessories:</strong> Bosch HSS-G and cobalt drill bits, SDS hammer bits, diamond core bits, abrasive discs, jigsaw blades and circular saw blades. These are high-repeat purchases and we keep them stocked specifically because most retailers run out at the wrong moment.
              </p>
            </>
          ),
        },
        {
          heading: "Why Buy Bosch from an Authorised Distributor",
          body: (
            <>
              <p>
                The grey market price for a Bosch tool can look 10-15% cheaper. Here is what you trade away: the warranty card isn't activated against your firm's GSTIN, the serial number may be flagged as a re-imported unit (Bosch service centres refuse warranty work on these), and the GST invoice — if you get one at all — usually has a wrong or missing HSN code that breaks your ITC claim.
              </p>
              <p>
                For a procurement manager booking ₹2 lakh of power tools, a 10% saving evaporates the moment one tool fails inside warranty and the service centre won't touch it. We've seen this happen to customers who came to us after the fact. Buy authorised and the maths is straightforward.
              </p>
            </>
          ),
        },
        {
          heading: "Who Our Bosch Customers Are",
          body: (
            <>
              <p>
                Electrical contractors wiring residential and commercial sites — they rely on the GSR cordless range and our same-day Bhosari pickup. Construction companies running RCC and masonry work — they order GBH rotary hammers and diamond core bits in volume. MIDC factories in Bhosari, Chakan and Ranjangaon — maintenance teams standardise on Bosch for the consistent battery platform across drills, grinders and impact wrenches. And hardware shops across Pune district who resell to walk-in trade customers — we offer them wholesale pricing structures and credit terms once a track record is established.
              </p>
            </>
          ),
        },
        {
          heading: "Coverage Across Pune and Maharashtra",
          body: (
            <p>
              We deliver Bosch tools across Pune city, Pimpri Chinchwad, Bhosari, Talegaon, Chakan, Ranjangaon MIDC, Hinjewadi, Wagholi and the surrounding industrial pockets. For bulk orders to other Maharashtra cities — Mumbai, Nashik, Aurangabad, Kolhapur, Nagpur — we ship via standard transport with documentation handled at our end.
            </p>
          ),
        },
        {
          heading: "How to Get a Bosch Quotation",
          body: (
            <p>
              Use the search bar above to find any Bosch model number, add it to your quotation, and submit. You'll receive a formal GST quotation from our trade desk — usually within a few hours during business days — with line-item pricing, HSN codes, and GST broken out. There is no login, no minimum order, and no commitment. Most repeat customers go straight from quotation to confirmed PO in a single round.
            </p>
          ),
        },
      ]}
      related={
        <>
          <li><Link to="/power-tools-distributor-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Power Tools Distributor Pune</Link></li>
          <li><Link to="/tools-distributor-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Tools Distributor Pune — Overview</Link></li>
          <li><Link to="/stanley-tools-pune" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> Stanley Tools Distributor Pune</Link></li>
          <li><Link to="/brands" className={li}><ArrowRight size={12} className="text-primary opacity-60" /> All Brands We Carry</Link></li>
        </>
      }
      searchPlaceholder="Search Bosch model — e.g. GSR 12V, GBH 2-26, GWS 600..."
    />
  );
}
