import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search, ArrowRight, Award, Truck, Layers, Package, FileText, Settings2 } from "lucide-react";
import { useState } from "react";
import { BrandStrip } from "@/components/BrandStrip";
import { CatalogueGrid } from "@/components/CatalogueGrid";
import { TapariaPriceResults } from "@/components/TapariaPriceResults";
import { OfferBanner } from "@/components/OfferBanner";
import { TestimonialsSection } from "@/components/Testimonials";
import { PriceListManager } from "@/components/PriceListManager";
import { featuredBrands } from "@/data/catalogues";
import { openQuoteModal } from "@/lib/quoteModal";
import { useStaffMode } from "@/lib/staffMode";
import { useT } from "@/lib/i18n";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nirmal Enterprises — Distributor of Engineering Tools" },
      {
        name: "description",
        content:
          "Authorised distributor of Bosch, Stanley, Taparia, DeWalt, HiKOKI and 50+ premium tool brands. Live price lists for hand tools, power tools and measuring instruments.",
      },
      { property: "og:title", content: "Nirmal Enterprises — Distributor of Engineering Tools" },
      {
        property: "og:description",
        content:
          "Authorised distributor of Bosch, Stanley, Taparia, DeWalt, HiKOKI and 50+ premium tool brands across India.",
      },
      { property: "og:url", content: "https://nirmalenterprises.lovable.app/" },
    ],
    links: [
      { rel: "canonical", href: "https://nirmalenterprises.lovable.app/" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const t = useT();
  const staff = useStaffMode();
  const [managerOpen, setManagerOpen] = useState(false);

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
          <div className="flex flex-col lg:flex-row lg:items-start gap-10 lg:gap-12">
            <div className="flex-1 min-w-0">
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-6 flex items-center gap-3">
            <span className="h-px w-8 bg-primary" />
            {t("hero_eyebrow")}
          </div>
          <h1 className="font-display text-5xl sm:text-6xl md:text-8xl font-bold uppercase leading-[0.95] tracking-tight text-balance max-w-5xl">
            Nirmal <span className="text-primary">Enterprises</span>
          </h1>
          <p className="mt-6 text-lg md:text-2xl font-display font-medium uppercase tracking-wide text-foreground/90 max-w-3xl">
            {t("hero_tagline")}
          </p>
          <p className="mt-3 text-sm md:text-base text-muted-foreground max-w-2xl">
            {t("hero_subline")}
          </p>

          <div className="mt-6 inline-flex items-center gap-3 border hairline-strong bg-surface/80 pl-3 pr-4 py-2">
            <span className="bg-primary text-primary-foreground font-mono text-[10px] uppercase tracking-[0.2em] px-2 py-1 bg-amber-300">
              {t("hero_categoryChampions")}
            </span>
            <span className="text-sm font-display font-semibold uppercase tracking-wide">
              {t("hero_handToolsLine")}
            </span>
          </div>

          <form onSubmit={submit} className="mt-12 max-w-3xl mx-auto md:mx-0 md:w-[70%]">
            <div className="group relative flex border hairline-strong bg-surface focus-within:border-primary focus-within:shadow-glow transition-all">
              <Search size={20} className="absolute left-5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("hero_searchPlaceholder")}
                className="flex-1 bg-transparent pl-14 pr-4 py-5 text-base placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="submit"
                className="bg-primary text-primary-foreground px-6 md:px-8 text-xs md:text-sm font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors flex items-center gap-2 shrink-0"
              >
                <span className="hidden sm:inline">{t("hero_searchBtn")}</span>
                <span className="sm:hidden">{t("hero_searchBtnShort")}</span>
                <ArrowRight size={16} />
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="font-mono uppercase tracking-[0.2em]">{t("hero_try")}</span>
              {["Stanley", "Taparia", "Power Tools", "Multimeter", "Screwdrivers"].map((s) => (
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

          {staff && (
            <div className="mt-6">
              <button
                type="button"
                onClick={() => setManagerOpen(true)}
                className="inline-flex items-center gap-2 border-2 border-amber-500/80 bg-amber-50/40 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 px-4 py-2 text-xs font-mono font-semibold uppercase tracking-wider hover:bg-amber-100 dark:hover:bg-amber-950/40 transition-colors"
              >
                <Settings2 size={14} /> Manage Price Lists
              </button>
            </div>
          )}
            </div>
            <div className="lg:pt-2 self-center lg:self-start">
              <OfferBanner />
            </div>
          </div>
        </div>
      </section>

      <BrandStrip />

      {/* CATALOGUES PREVIEW */}
      <section id="catalogues" className="ne-container py-20">
        <SectionHeader
          eyebrow={t("sec_priceLists_eyebrow")}
          title={t("sec_priceLists_title")}
          description={t("sec_priceLists_desc")}
        />
        <CatalogueGrid />
      </section>

      {/* TESTIMONIALS (hidden in Staff Mode) */}
      {!staff && (
        <section className="border-t hairline bg-background">
          <div className="ne-container py-20">
            <TestimonialsSection />
          </div>
        </section>
      )}



      {/* BRANDS */}
      <section className="border-t hairline bg-surface/40">
        <div className="ne-container py-20">
          <SectionHeader
            eyebrow={t("sec_brands_eyebrow")}
            title={t("sec_brands_title")}
            description={t("sec_brands_desc")}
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
              {t("sec_brands_viewAll")} <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* WHY US */}
      <section className="ne-container py-20">
        <SectionHeader
          eyebrow={t("sec_why_eyebrow")}
          title={t("sec_why_title")}
          description={t("sec_why_desc")}
        />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border-strong border hairline-strong">
          {[
            { icon: Award, num: "35+", label: t("metric_yearsExperience") },
            { icon: Layers, num: "50+", label: t("metric_brandsDistributed") },
            { icon: Truck, num: t("metric_panIndia"), label: t("metric_authorisedDistributor") },
            { icon: Package, num: "10,000+", label: t("metric_skus") },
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
                {t("cta_eyebrow")}
              </div>
              <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-tight text-balance">
                {t("cta_title")}
              </h2>
              <p className="mt-4 text-muted-foreground max-w-xl">
                {t("cta_desc")}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => openQuoteModal()}
                  className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3.5 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors"
                >
                  <FileText size={14} /> {t("getQuote")}
                </button>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 border hairline-strong px-6 py-3.5 text-xs font-semibold uppercase tracking-wider hover:border-primary hover:text-primary transition-colors"
                >
                  {t("cta_sendEnquiry")} <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {staff && (
        <PriceListManager open={managerOpen} onClose={() => setManagerOpen(false)} />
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
