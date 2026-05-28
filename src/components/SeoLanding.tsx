import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Search, ArrowRight, Phone, Mail, MapPin } from "lucide-react";
import { openQuoteModal } from "@/lib/quoteModal";
import { TapariaPriceResults } from "@/components/TapariaPriceResults";

export interface SeoSection {
  heading: string;
  body: ReactNode;
}

interface RelatedLink {
  to: string;
  label: string;
}

interface Props {
  eyebrow: string;
  h1: string;
  intro: ReactNode;
  sections: SeoSection[];
  related?: RelatedLink[];
  searchPlaceholder?: string;
}

export function SeoLanding({
  eyebrow,
  h1,
  intro,
  sections,
  related = [],
  searchPlaceholder = "Search products, brand or model number...",
}: Props) {
  const [query, setQuery] = useState("");

  return (
    <>
      {/* Hero with search + CTA */}
      <section className="border-b hairline">
        <div className="ne-container py-14 md:py-20">
          <div className="max-w-4xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3">
              {eyebrow}
            </div>
            <h1 className="font-display text-3xl md:text-5xl lg:text-6xl font-bold uppercase leading-[1.05]">
              {h1}
            </h1>
            <div className="mt-6 max-w-2xl text-muted-foreground leading-relaxed text-base md:text-lg">
              {intro}
            </div>

            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full h-12 pl-11 pr-4 bg-surface border hairline-strong text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                />
              </div>
              <button
                type="button"
                onClick={() => openQuoteModal()}
                className="inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-6 h-12 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors whitespace-nowrap"
              >
                Get Quote <ArrowRight size={14} />
              </button>
            </div>

            <TapariaPriceResults query={query} />
          </div>
        </div>
      </section>

      {/* Content sections */}
      <section className="ne-container py-14 md:py-20">
        <div className="grid lg:grid-cols-12 gap-10">
          <article className="lg:col-span-8 space-y-12">
            {sections.map((s) => (
              <div key={s.heading}>
                <h2 className="font-display text-2xl md:text-3xl font-bold uppercase leading-tight mb-4">
                  {s.heading}
                </h2>
                <div className="space-y-4 text-muted-foreground leading-relaxed text-[15px]">
                  {s.body}
                </div>
              </div>
            ))}
          </article>

          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24 self-start">
            <div className="border hairline-strong bg-surface p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground mb-4">
                Get a Quotation
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed mb-5">
                Build a multi-brand quotation instantly. GST-ready invoice with HSN codes. No login required.
              </p>
              <button
                type="button"
                onClick={() => openQuoteModal()}
                className="w-full inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors"
              >
                Open Quotation Tool <ArrowRight size={14} />
              </button>
            </div>

            {related.length > 0 && (
              <div className="border hairline-strong bg-surface p-6">
                <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground mb-4">
                  Related Pages
                </div>
                <ul className="space-y-3">
                  {related.map((r) => (
                    <li key={r.to}>
                      <Link
                        to={r.to}
                        className="text-sm font-medium text-foreground hover:text-primary transition-colors inline-flex items-center gap-1.5 group"
                      >
                        <ArrowRight size={12} className="text-primary opacity-60 group-hover:translate-x-0.5 transition-transform" />
                        {r.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </section>

      {/* Contact / CTA footer */}
      <section className="border-t hairline bg-surface">
        <div className="ne-container py-14 md:py-16">
          <div className="grid md:grid-cols-2 gap-10 items-start">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3">
                Talk to Nirmal Enterprises
              </div>
              <h2 className="font-display text-2xl md:text-4xl font-bold uppercase leading-tight">
                Ready to place an order or need a bulk quotation?
              </h2>
              <p className="mt-4 text-muted-foreground leading-relaxed max-w-lg">
                Our trade desk handles wholesale enquiries, project procurement, and dealership requests across Pune, Pimpri Chinchwad and pan-Maharashtra.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => openQuoteModal()}
                  className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors"
                >
                  Get Quote <ArrowRight size={14} />
                </button>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 border hairline-strong px-6 py-3 text-xs font-semibold uppercase tracking-wider hover:border-primary transition-colors"
                >
                  Contact Page
                </Link>
              </div>
            </div>
            <div className="border hairline-strong bg-background p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Phone size={16} className="text-primary mt-1" />
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-muted-foreground">Phone</div>
                  <div className="text-sm font-medium">+91 93733 33331 · +91 88308 91311</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail size={16} className="text-primary mt-1" />
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-muted-foreground">Email</div>
                  <div className="text-sm font-medium">nirmalenterprises1989@gmail.com</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin size={16} className="text-primary mt-1" />
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-muted-foreground">Pune Office</div>
                  <div className="text-sm font-medium">30, Kalyan Chambers, Raviwar Peth, Pune 411002</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin size={16} className="text-primary mt-1" />
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-muted-foreground">Bhosari Branch</div>
                  <div className="text-sm font-medium">PCNTDA, MIDC, Sector 7, Bhosari, Pune 411026</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
