import { createFileRoute } from "@tanstack/react-router";
import { CatalogueGrid } from "@/components/CatalogueGrid";
import { z } from "zod";

const searchSchema = z.object({
  q: z.string().optional(),
});

export const Route = createFileRoute("/catalogues")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Price Lists — Nirmal Enterprises" },
      {
        name: "description",
        content:
          "Browse and download price lists from Stanley, Bosch, Taparia, Multitec, Meco, Jhalani, Rabro and more.",
      },
      { property: "og:title", content: "Tool Price Lists — Nirmal Enterprises" },
      {
        property: "og:description",
        content:
          "Live price lists from 50+ brands. Filter by hand tools, power tools, measuring & accessories.",
      },
      { property: "og:url", content: "https://nirmalenterprises.lovable.app/catalogues" },
    ],
    links: [{ rel: "canonical", href: "https://nirmalenterprises.lovable.app/catalogues" }],
  }),
  component: CataloguesPage,
});

function CataloguesPage() {
  const { q } = Route.useSearch();
  return (
    <section className="ne-container py-16 md:py-20">
      <div className="mb-10 max-w-3xl">
        <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3">
          Price List Library
        </div>
        <h1 className="font-display text-4xl md:text-6xl font-bold uppercase leading-tight">
          Product Price Lists
        </h1>
        <p className="mt-4 text-muted-foreground">
          Up-to-date PDF price lists from our authorised brand partners. Click to view in browser or
          download for offline reference.
        </p>
      </div>
      <CatalogueGrid initialQuery={q ?? ""} />
    </section>
  );
}
