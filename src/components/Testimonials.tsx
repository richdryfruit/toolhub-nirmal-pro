import { Star } from "lucide-react";
import { useT } from "@/lib/i18n";

export interface Review {
  name: string;
  meta: string;
  stars: number;
  text: string;
}

export const GOOGLE_REVIEWS: Review[] = [
  {
    name: "Jaideep Solanki",
    meta: "Local Guide · 331 reviews",
    stars: 5,
    text:
      "Situated on a busy street is the Kalyan (Chambers) Complex, in the complex on the left, once you enter inside is this amazing tools distributor… Nirmal Enterprises… Headed by Old daddy Mr. Toshniwal and his son Nirmal… This is one of the largest and most trusted Tools Centre. They have a variety of tools and power tools, you name it and they have it and in most of the leading brands namely Stanley, Taparia, Bosch. Leading suppliers to Government Bodies and Industries, NE is a pioneer in Tools and Power Tools business… Reliable, trustworthy, service oriented vendor… Nirmal Enterprises… 👍🏻🙏🏻💐",
  },
  { name: "Jayesh Rana", meta: "15 reviews", stars: 4, text: "Honest dealer" },
  {
    name: "領 Krishna Lakhotiya",
    meta: "8 reviews",
    stars: 5,
    text: "Best rates, best service, one of the loyal dealer.",
  },
  {
    name: "K V",
    meta: "Local Guide · 1,008 reviews",
    stars: 5,
    text: "Good variety of goods available",
  },
  {
    name: "Vijay Shankar Shewale",
    meta: "Local Guide · 141 reviews",
    stars: 5,
    text: "All tools solution",
  },
];

function Stars({ count }: { count: number }) {
  return (
    <div className="flex gap-0.5" aria-label={`${count} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={14}
          className={
            i <= count
              ? "fill-[#FFB400] text-[#FFB400]"
              : "text-muted-foreground/40"
          }
        />
      ))}
    </div>
  );
}

function GoogleBadge() {
  return (
    <div className="inline-flex items-center gap-3 border hairline-strong bg-surface/80 px-4 py-2.5">
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path
          fill="#FFC107"
          d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.3 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"
        />
        <path
          fill="#FF3D00"
          d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.3 6.1 29.4 4 24 4 16.3 4 9.7 8.4 6.3 14.7z"
        />
        <path
          fill="#4CAF50"
          d="M24 44c5.3 0 10.1-2 13.7-5.3l-6.3-5.3C29.4 35 26.8 36 24 36c-5.2 0-9.6-3.3-11.2-7.9l-6.5 5C9.6 39.6 16.2 44 24 44z"
        />
        <path
          fill="#1976D2"
          d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.5l6.3 5.3C41 35.2 44 30 44 24c0-1.3-.1-2.3-.4-3.5z"
        />
      </svg>
      <div className="leading-tight">
        <div className="font-display text-base font-bold">4.9 / 5 on Google</div>
        <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
          Verified Reviews
        </div>
      </div>
    </div>
  );
}

export function TestimonialsSection({
  withHeader = true,
  eyebrow,
  title,
  description,
}: {
  withHeader?: boolean;
  eyebrow?: string;
  title?: string;
  description?: string;
}) {
  const t = useT();
  return (
    <div>
      {withHeader && (
        <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <div className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-3">
              {eyebrow ?? t("sec_testimonials_eyebrow")}
            </div>
            <h2 className="font-display text-3xl md:text-5xl font-bold uppercase leading-tight text-balance">
              {title ?? t("sec_testimonials_title")}
            </h2>
            <p className="mt-4 text-muted-foreground text-base md:text-lg">
              {description ?? t("sec_testimonials_desc")}
            </p>
          </div>
          <GoogleBadge />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-border-strong border hairline-strong">
        {GOOGLE_REVIEWS.map((r) => (
          <article
            key={r.name}
            className="bg-[#121212] text-white p-6 md:p-7 flex flex-col gap-3"
          >
            <Stars count={r.stars} />
            <p className="text-sm leading-relaxed text-white/85">{r.text}</p>
            <div className="mt-auto pt-3 border-t border-white/10">
              <div className="font-display text-sm font-semibold">{r.name}</div>
              <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-white/50">
                {r.meta}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
