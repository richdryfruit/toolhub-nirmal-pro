import { createFileRoute } from "@tanstack/react-router";
import { TestimonialsSection } from "@/components/Testimonials";
import { useStaffMode } from "@/lib/staffMode";
import { useT } from "@/lib/i18n";

export const Route = createFileRoute("/testimonials")({
  head: () => ({
    meta: [
      { title: "Customer Reviews — Nirmal Enterprises" },
      {
        name: "description",
        content:
          "Read verified Google reviews from Pune retailers, contractors and procurement teams who source Bosch, Stanley and Taparia tools from Nirmal Enterprises.",
      },
      { property: "og:title", content: "Customer Reviews — Nirmal Enterprises" },
      {
        property: "og:description",
        content:
          "4.9/5 on Google. See what trade customers say about Nirmal Enterprises.",
      },
    ],
    links: [{ rel: "canonical", href: "https://nirmalenterprises.net/testimonials" }],
  }),
  component: TestimonialsPage,
});

function TestimonialsPage() {
  const staff = useStaffMode();
  const t = useT();
  if (staff) {
    return (
      <div className="ne-container py-20 text-center text-muted-foreground">
        Testimonials are hidden in Staff Mode.
      </div>
    );
  }
  return (
    <div className="ne-container py-16 md:py-20">
      <TestimonialsSection
        eyebrow={t("sec_testimonials_eyebrow")}
        title={t("sec_testimonials_title")}
        description={t("sec_testimonials_desc")}
      />
    </div>
  );
}
