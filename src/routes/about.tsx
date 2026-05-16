import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, Truck, Layers, Package, Shield, Headphones } from "lucide-react";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Nirmal Enterprises" },
      {
        name: "description",
        content:
          "35+ years distributing professional hand tools, power tools and measuring instruments to retailers, contractors and procurement teams across India.",
      },
      { property: "og:title", content: "About Nirmal Enterprises" },
      {
        property: "og:description",
        content: "Trusted B2B distributor of professional tools across India for 35+ years.",
      },
      { property: "og:url", content: "https://nirmalenterprises.lovable.app/about" },
    ],
    links: [{ rel: "canonical", href: "https://nirmalenterprises.lovable.app/about" }],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <>
      <section className="border-b hairline">
        <div className="ne-container py-16 md:py-24 grid md:grid-cols-12 gap-10">
          <div className="md:col-span-7">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3">
              About Us
            </div>
            <h1 className="font-display text-4xl md:text-6xl font-bold uppercase leading-[1.05]">
              Engineered for trust. <span className="text-primary">Built for trade.</span>
            </h1>
            <div className="mt-8 space-y-5 text-muted-foreground leading-relaxed max-w-2xl">
              <p>
                Nirmal Enterprises is one of India's most reputed B2B distributors of professional
                hand tools, power tools and measuring instruments. For over{" "}
                <span className="text-foreground font-semibold">35 years</span> we've supplied
                retailers, fabricators, contractors, OEMs and procurement teams with genuine
                products.
              </p>
              <p>
                Headquartered in Pune with a dedicated Bhosari branch (Techno Electrical Trading
                Engineers), we operate as the authorised channel partner for marquee global brands —
                Bosch, Stanley Black &amp; Decker, Taparia, DeWalt, HiKOKI — alongside India's most
                trusted manufacturers like Taparia, Jhalani, Multitec, Meco, Jainson, Kristeel and
                Rabro.
              </p>
              <p>
                Our discipline is simple: stock the right SKUs, price them fairly, ship them fast,
                and stand behind every product. That's why thousands of trade buyers across the
                country make us their first call.
              </p>
            </div>
          </div>
          <aside className="md:col-span-5">
            <div className="border hairline-strong bg-surface p-8">
              <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground mb-6">
                Operations Snapshot
              </div>
              <dl className="space-y-5">
                {[
                  ["Founded", "1989"],
                  ["Experience", "35+ Years"],
                  ["Headquarters", "Pune, MH"],
                  ["Branch", "Bhosari, Pune"],
                  ["Brands Carried", "50+"],
                  ["Active SKUs", "10,000+"],
                  ["Service", "Pan-India B2B"],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="flex items-baseline justify-between gap-4 border-b hairline pb-3"
                  >
                    <dt className="text-xs uppercase tracking-wider text-muted-foreground">{k}</dt>
                    <dd className="font-display text-lg font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        </div>
      </section>

      <section className="ne-container py-20">
        <div className="mb-12 max-w-2xl">
          <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3">
            What We Stand For
          </div>
          <h2 className="font-display text-3xl md:text-5xl font-bold uppercase leading-tight">
            The Nirmal Standard
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-border-strong border hairline-strong">
          {[
            { icon: Shield, title: "100% Genuine", body: "Direct from authorised supply chains." },
            {
              icon: Truck,
              title: "Pan-India Logistics",
              body: "Reliable dispatch across all major commercial hubs and tier-2 cities.",
            },
            {
              icon: Package,
              title: "Deep Inventory",
              body: "10,000+ SKUs maintained for same-week fulfilment of bulk orders.",
            },
            {
              icon: Layers,
              title: "Curated Brand Mix",
              body: "Global premium plus best-in-class Indian manufacturers, side by side.",
            },
            {
              icon: Headphones,
              title: "Trade Desk",
              body: "Dedicated B2B support for quotations, dealership and procurement.",
            },
            {
              icon: Award,
              title: "Reputation",
              body: "Two decades of repeat business from India's most discerning trade buyers.",
            },
          ].map((v) => (
            <div key={v.title} className="bg-surface p-8">
              <v.icon className="text-primary mb-4" size={26} strokeWidth={1.5} />
              <div className="font-display text-lg font-semibold uppercase tracking-wide">
                {v.title}
              </div>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{v.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-12">
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3.5 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors"
          >
            Send Inquiry
          </Link>
        </div>
      </section>
    </>
  );
}
