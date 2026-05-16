import { createFileRoute, Link } from "@tanstack/react-router";
import { featuredBrands, catalogues } from "@/data/catalogues";
import { ArrowRight } from "lucide-react";

export const Route = createFileRoute("/brands")({
  head: () => ({
    meta: [
      { title: "Brands — Nirmal Enterprises" },
      {
        name: "description",
        content:
          "Authorised distributor for Bosch, Stanley Black & Decker, Taparia, DeWalt, HiKOKI, Jhalani, Multitec, Meco and 50+ premium tool brands.",
      },
      { property: "og:title", content: "Tool Brands We Distribute — Nirmal Enterprises" },
      {
        property: "og:description",
        content: "50+ premium hand tool, power tool and measurement brands available pan-India.",
      },
      { property: "og:url", content: "https://nirmalenterprises.lovable.app/brands" },
    ],
    links: [{ rel: "canonical", href: "https://nirmalenterprises.lovable.app/brands" }],
  }),
  component: BrandsPage,
});

function BrandsPage() {
  return (
    <section className="ne-container py-16 md:py-20">
      <div className="mb-12 max-w-3xl">
        <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3">
          Brand Directory
        </div>
        <h1 className="font-display text-4xl md:text-6xl font-bold uppercase leading-tight">
          Brands We Distribute
        </h1>
        <p className="mt-4 text-muted-foreground">
          Genuine products. Authorised supply chain. Pan-India service. Below are some of the
          partners whose price lists are stocked or available on order.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-px bg-border-strong border hairline-strong">
        {featuredBrands.map((b) => {
          const count = catalogues.filter((c) =>
            c.brand.toLowerCase().includes(b.name.toLowerCase()),
          ).length;
          return (
            <Link
              key={b.name}
              to="/catalogues"
              search={{ q: b.name }}
              className="group relative bg-surface p-6 md:p-8 transition-colors hover:bg-surface-elevated"
            >
              <div className="flex h-12 w-12 items-center justify-center border hairline-strong bg-background mb-4 font-display text-lg font-bold">
                {b.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="font-display text-xl md:text-2xl font-bold uppercase tracking-wide group-hover:text-primary transition-colors">
                {b.name}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{b.tagline}</div>
              <div className="mt-4 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  {count > 0 ? `${count} price list${count > 1 ? "s" : ""}` : "Available on order"}
                </span>
                <ArrowRight
                  size={14}
                  className="text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all"
                />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
