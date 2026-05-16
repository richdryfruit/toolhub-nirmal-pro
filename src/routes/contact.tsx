import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, Phone, MapPin, Clock, ArrowRight, CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { useT } from "@/lib/i18n";

const enquirySchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  company: z.string().trim().max(120).optional(),
  phone: z.string().trim().min(7, "Valid phone required").max(20),
  city: z.string().trim().max(80).optional(),
  interest: z.string().max(80),
  message: z.string().trim().min(5, "Please add a brief message").max(1000),
});

const LOCAL_BUSINESS_JSONLD = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "Nirmal Enterprises",
  url: "https://nirmalenterprises.lovable.app",
  description:
    "Authorised B2B distributor of Bosch, Stanley, Taparia, DeWalt, HiKOKI and 50+ premium tool brands across India.",
  address: [
    {
      "@type": "PostalAddress",
      streetAddress: "30, Kalyan Chambers, Satranjiwala Chowk, 811/2, Kapad Ganj, Raviwar Peth",
      addressLocality: "Pune",
      addressRegion: "Maharashtra",
      postalCode: "411002",
      addressCountry: "IN",
    },
    {
      "@type": "PostalAddress",
      streetAddress:
        "Plot No. 133, Shivraj Industrial Premises, F-11, Sector 7 Rd, PCNTDA, MIDC, Bhosari",
      addressLocality: "Pune",
      addressRegion: "Maharashtra",
      postalCode: "411026",
      addressCountry: "IN",
    },
  ],
  telephone: ["+91-93733-33331", "+91-98347-75529"],
  email: ["nirmal.ent@gmail.com", "tete.pimpri@gmail.com"],
};

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Nirmal Enterprises" },
      {
        name: "description",
        content:
          "Trade enquiries, quotations, dealership and bulk order requests. Reach the Nirmal Enterprises trade desk by phone, email or our online enquiry form.",
      },
      { property: "og:title", content: "Contact Nirmal Enterprises" },
      {
        property: "og:description",
        content:
          "B2B trade desk for tool retailers, contractors and procurement teams across India.",
      },
      { property: "og:url", content: "https://nirmalenterprises.lovable.app/contact" },
    ],
    links: [{ rel: "canonical", href: "https://nirmalenterprises.lovable.app/contact" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(LOCAL_BUSINESS_JSONLD),
      },
    ],
  }),
  component: ContactPage,
});

const INTERESTS = [
  "Hand Tools",
  "Power Tools",
  "Measuring Instruments",
  "Accessories",
  "Safety Equipment",
  "Dealership Enquiry",
  "Other",
];

function ContactPage() {
  const t = useT();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const result = enquirySchema.safeParse(Object.fromEntries(fd));
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.issues.forEach((i) => {
        errs[i.path[0] as string] = i.message;
      });
      setErrors(errs);
      return;
    }
    setErrors({});
    setSent(true);
  };

  return (
    <section className="ne-container py-16 md:py-20">
      <div className="mb-12 max-w-3xl">
        <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3">
          {t("contact_eyebrow")}
        </div>
        <h1 className="font-display text-4xl md:text-6xl font-bold uppercase leading-tight">
          {t("contact_title")}
        </h1>
        <p className="mt-4 text-muted-foreground">{t("contact_desc")}</p>
      </div>

      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7 border hairline-strong bg-surface p-6 md:p-10">
          {sent ? (
            <div className="py-12 text-center">
              <CheckCircle2 size={40} className="text-primary mx-auto mb-4" strokeWidth={1.5} />
              <h2 className="font-display text-2xl font-bold uppercase">{t("contact_received")}</h2>
              <p className="mt-3 text-sm text-muted-foreground max-w-md mx-auto">
                {t("contact_receivedNote")}
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2" noValidate>
              <Field label={t("contact_name")} name="name" error={errors.name} required />
              <Field label={t("contact_company")} name="company" error={errors.company} />
              <Field
                label={t("contact_phone")}
                name="phone"
                type="tel"
                error={errors.phone}
                required
              />
              <Field label={t("contact_city")} name="city" error={errors.city} />
              <div className="sm:col-span-2">
                <Label>{t("contact_interest")}</Label>
                <select
                  name="interest"
                  defaultValue={INTERESTS[0]}
                  className="w-full bg-background border hairline-strong px-4 py-3 text-sm focus:outline-none focus:border-primary transition-colors"
                >
                  {INTERESTS.map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <Label>
                  {t("contact_message")}{" "}
                  {errors.message && (
                    <span className="text-destructive ml-2">{errors.message}</span>
                  )}
                </Label>
                <textarea
                  name="message"
                  rows={5}
                  maxLength={1000}
                  placeholder=""
                  className="w-full bg-background border hairline-strong px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors resize-none"
                />
              </div>
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground px-6 py-4 text-xs font-semibold uppercase tracking-wider hover:bg-primary/90 transition-colors"
              >
                {t("contact_submit")} <ArrowRight size={14} />
              </button>
            </form>
          )}
        </div>

        <aside className="lg:col-span-5 space-y-px bg-border-strong border hairline-strong">
          {[
            {
              icon: MapPin,
              title: "HQ · Pune",
              lines: [
                "30, Kalyan Chambers, Satranjiwala Chowk",
                "811/2, Kapad Ganj, Raviwar Peth",
                "Pune, Maharashtra 411002",
              ],
            },
            {
              icon: MapPin,
              title: "Bhosari Branch",
              lines: [
                "Techno Electrical Trading Engineers",
                "Plot No. 133, Shivraj Industrial Premises",
                "F-11, Sector 7 Rd, PCNTDA, MIDC",
                "Bhosari, Pune, Maharashtra 411026",
              ],
            },
            {
              icon: Phone,
              title: "Phone",
              lines: ["+91 93733 33331 (HQ)", "+91 9834775529 (Bhosari)"],
            },
            {
              icon: Mail,
              title: "Email",
              lines: ["nirmal.ent@gmail.com", "tete.pimpri@gmail.com"],
            },
            { icon: Clock, title: "Hours", lines: ["Mon – Sat · 10:00 – 19:00", "Sunday closed"] },
          ].map((b) => (
            <div key={b.title} className="bg-surface p-6 flex gap-4">
              <div className="flex h-10 w-10 items-center justify-center border hairline-strong text-primary shrink-0">
                <b.icon size={18} />
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                  {b.title}
                </div>
                <div className="mt-1.5 text-sm leading-relaxed">
                  {b.lines.map((l) => (
                    <div key={l}>{l}</div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </aside>
      </div>
    </section>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <label className="block font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground mb-2">
      {children}
    </label>
  );
}

function Field({
  label,
  name,
  type = "text",
  error,
  required,
}: {
  label: string;
  name: string;
  type?: string;
  error?: string;
  required?: boolean;
}) {
  return (
    <div>
      <Label>
        {label}
        {required && <span className="text-primary ml-1">*</span>}
        {error && (
          <span className="text-destructive ml-2 normal-case tracking-normal">{error}</span>
        )}
      </Label>
      <input
        name={name}
        type={type}
        className="w-full bg-background border hairline-strong px-4 py-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
      />
    </div>
  );
}
