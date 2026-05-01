import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search, ArrowRight, Award, Truck, Layers, Package, FileText } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { BrandStrip } from "@/components/BrandStrip";
import { CatalogueGrid } from "@/components/CatalogueGrid";
import { TapariaPriceResults } from "@/components/TapariaPriceResults";
import { featuredBrands } from "@/data/catalogues";

// Lazy-loaded modal — keeps it out of the initial homepage bundle.
const QuotationModal = lazy(() => import("@/components/QuotationModal"));


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nirmal Enterprises — India's Trusted Distributor of Professional Tools" },
      {
        name: "description",
        content:
          "Authorised distributor of Bosch, Stanley, Makita, DeWalt, HiKOKI and 50+ premium tool brands. Browse price lists for hand tools, power tools and measuring instruments.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [quoteOpen, setQuoteOpen] = useState(false);

  // Note: kicks off the catalogue route navigation. Live Taparia price results
  // are queried independently from the input value (see <TapariaPriceResults />).
  // Both the catalogue navigation and the live price lookup are independent so
  // they don't slow each other down.
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({ to: "/catalogues", search: { q: q || undefined } });
  };

  return (
    <>
      {/* HERO */}
      <section className="relative border-b hairline overflow-hidden">
        <div className="absolute inset-0 grid-overlay opacity-60" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary to-transparent opacity-40" />
        <div className="relative ne-container py-20 md:py-32">
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-6 flex items-center gap-3">
            <span className="h-px w-8 bg-primary" />
            EST · TRUSTED B2B DISTRIBUTION
          </div>
          <h1 className="font-display text-5xl sm:text-6xl md:text-8xl font-bold uppercase leading-[0.95] tracking-tight text-balance max-w-5xl">
            Nirmal <span className="text-primary">Enterprises</span>
          </h1>
          <p className="mt-6 text-lg md:text-2xl font-display font-medium uppercase tracking-wide text-foreground/90 max-w-3xl">
            India's Most Trusted Distributor of Professional Tools
          </p>
          <p className="mt-3 text-sm md:text-base text-muted-foreground max-w-2xl">
            Official channel partner for Bosch, Stanley Black &amp; Decker, Makita, DeWalt, HiKOKI &amp; 50+ premium brands.
          </p>

          <div className="mt-6 inline-flex items-center gap-3 border hairline-strong bg-surface/80 pl-3 pr-4 py-2">
            <span className="bg-primary text-primary-foreground font-mono text-[10px] uppercase tracking-[0.2em] px-2 py-1 bg-blue-300">
              Category Champion
            </span>
            <span className="text-sm font-display font-semibold uppercase tracking-wide">
              Hand Tools — Stanley Black &amp; Decker
            </span>
          </div>

          <form onSubmit={submit} className="mt-12 max-w-3xl mx-auto md:mx-0 md:w-[70%]">
            <div className="group relative flex border hairline-strong bg-surface focus-within:border-primary focus-within:shadow-glow transition-all">
              <Search size={20} className="absolute left-5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by brand, category, or product name…"
                className="flex-1 bg-transparent pl-14 pr-4 py-5 text-base placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="submit"
                className="bg-primary text-primary-foreground px-6 md:px-8 text-xs md:text-sm font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors flex items-center gap-2 shrink-0"
              >
                <span className="hidden sm:inline">Search Price Lists</span>
                <span className="sm:hidden">Go</span>
                <ArrowRight size={16} />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="font-mono uppercase tracking-[0.2em]">Try:</span>
              {["Stanley", "Power Tools", "Multimeter", "Screwdrivers"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => navigate({ to: "/catalogues", search: { q: s } })}
                  className="hover:text-primary transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </form>

          {/* Live Taparia price-list search results — appears as user types */}
          <div className="max-w-4xl">
            <TapariaPriceResults query={q} />
          </div>
        </div>
      </section>

      <BrandStrip />

      {/* CATALOGUES PREVIEW */}
      <section id="catalogues" className="ne-container py-20">
        <SectionHeader
          eyebrow="01 · Price Lists"
          title="Browse Our Price List Library"
          description="Live price lists from our partner brands. Filter by category or search to find exactly what you need."
        />
        <CatalogueGrid />
      </section>

      {/* BRANDS */}
      <section className="border-t hairline bg-surface/40">
        <div className="ne-container py-20">
          <SectionHeader
            eyebrow="02 · Brand Directory"
            title="Brands We Distribute"
            description="50+ premium hand tool, power tool and measurement brands — all backed by genuine warranty and pan-India service."
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-px bg-border-strong border hairline-strong">
            {featuredBrands.map((b) => (
              <div
                key={b.name}
                className="group relative bg-surface p-6 md:p-8 transition-colors hover:bg-surface-elevated cursor-pointer"
              >
                <div className="font-display text-2xl md:text-3xl font-bold uppercase tracking-wide group-hover:text-primary transition-colors">
                  {b.name}
                </div>
                <div className="mt-1.5 text-xs text-muted-foreground">{b.tagline}</div>
                <ArrowRight size={14} className="absolute top-6 right-6 text-muted-foreground opacity-0 group-hover:opacity-100 group-hover:text-primary transition-all" />
              </div>
            ))}
          </div>
          <div className="mt-8 text-center">
            <Link
              to="/brands"
              className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-primary hover:gap-3 transition-all"
            >
              View All Brands <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* WHY US */}
      <section className="ne-container py-20">
        <SectionHeader
          eyebrow="03 · Why Nirmal Enterprises"
          title="Built On Trust. Delivered With Precision."
          description="For over three decades, retailers, contractors and procurement teams across India have relied on us as their single-window source for professional tooling."
        />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border-strong border hairline-strong">
          {[
            { icon: Award, num: "35+", label: "Years Experience" },
            { icon: Layers, num: "50+", label: "Premium Brands" },
            { icon: Truck, num: "Pan-India", label: "Delivery Network" },
            { icon: Package, num: "10,000+", label: "SKUs in Stock" },
          ].map((s) => (
            <div key={s.label} className="bg-background p-8">
              <s.icon className="text-primary mb-4" size={28} strokeWidth={1.5} />
              <div className="font-display text-3xl md:text-4xl font-bold">{s.num}</div>
              <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
                {s.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="border-t hairline">
        <div className="ne-container py-20">
          <div className="border hairline-strong bg-surface p-10 md:p-16 relative overflow-hidden">
            <div className="absolute inset-0 grid-overlay opacity-40" />
            <div className="relative max-w-3xl">
              <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-4">
                Trade Enquiries
              </div>
              <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-tight text-balance">
                Need a quote, dealership, or bulk order?
              </h2>
              <p className="mt-4 text-muted-foreground max-w-xl">
                Get in touch with our trade desk. We respond to retailer and procurement enquiries within one business day.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setQuoteOpen(true)}
                  className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3.5 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors"
                >
                  <FileText size={14} /> Get a Quote
                </button>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 border hairline-strong px-6 py-3.5 text-xs font-semibold uppercase tracking-wider hover:border-primary hover:text-primary transition-colors"
                >
                  Send Enquiry <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quotation modal — lazy-loaded, only mounted when first opened */}
      {quoteOpen && (
        <Suspense fallback={null}>
          <QuotationModal open={quoteOpen} onClose={() => setQuoteOpen(false)} />
        </Suspense>
      )}
    </>
  );
}

function SectionHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-12 max-w-3xl">
      <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3">
        {eyebrow}
      </div>
      <h2 className="font-display text-3xl md:text-5xl font-bold uppercase leading-tight text-balance">
        {title}
      </h2>
      <p className="mt-4 text-muted-foreground text-base md:text-lg">{description}</p>
    </div>
  );
}
