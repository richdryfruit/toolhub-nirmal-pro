import { Link } from "@tanstack/react-router";
import { Mail, Phone, MapPin } from "lucide-react";
import { useT } from "@/lib/i18n";

export function SiteFooter() {
  const t = useT();
  return (
    <footer className="border-t hairline bg-surface mt-24">
      <div className="ne-container py-16 grid gap-10 md:grid-cols-4">
        <div className="md:col-span-2 max-w-md">
          <div className="font-display text-2xl font-bold uppercase tracking-wide">
            Nirmal Enterprises
          </div>
          <p className="mt-4 text-sm text-muted-foreground leading-relaxed">{t("footer_blurb")}</p>
          <div className="mt-6 space-y-3 text-sm text-muted-foreground">
            <div className="flex items-start gap-3">
              <MapPin size={16} className="mt-0.5 text-primary shrink-0" />
              <div>
                <div className="text-xs font-mono uppercase tracking-[0.2em] text-foreground/80 mb-1">
                  {t("footer_hq")}
                </div>
                <span>
                  30, Kalyan Chambers, Satranjiwala Chowk, 811/2, Kapad Ganj, Raviwar Peth, Pune,
                  Maharashtra 411002
                </span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin size={16} className="mt-0.5 text-primary shrink-0" />
              <div>
                <div className="text-xs font-mono uppercase tracking-[0.2em] text-foreground/80 mb-1">
                  {t("footer_bhosari")}
                </div>
                <span>
                  Techno Electrical Trading Engineers, Plot No. 133, Shivraj Industrial Premises,
                  F-11, Sector 7 Rd, PCNTDA, MIDC, Bhosari, Pune, Maharashtra 411026
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Phone size={16} className="text-primary shrink-0" />
              <a href="tel:+919373333331" className="hover:text-foreground">
                +91 93733 33331
              </a>
              <span className="text-muted-foreground/60">·</span>
              <a href="tel:+919834775529" className="hover:text-foreground">
                +91 9834775529
              </a>
            </div>
            <div className="flex items-center gap-3">
              <Mail size={16} className="text-primary shrink-0" />
              <a href="mailto:nirmal.ent@gmail.com" className="hover:text-foreground">
                nirmal.ent@gmail.com
              </a>
            </div>
            <div className="flex items-center gap-3">
              <Mail size={16} className="text-primary shrink-0" />
              <a href="mailto:tete.pimpri@gmail.com" className="hover:text-foreground">
                tete.pimpri@gmail.com
              </a>
            </div>
          </div>
        </div>

        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-4">
            {t("footer_navigate")}
          </div>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link to="/catalogues" className="hover:text-primary">
                {t("nav_priceLists")}
              </Link>
            </li>
            <li>
              <Link to="/brands" className="hover:text-primary">
                {t("nav_brands")}
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-primary">
                {t("nav_about")}
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-primary">
                {t("nav_contact")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-4">
            {t("footer_categories")}
          </div>
          <ul className="space-y-2.5 text-sm text-muted-foreground">
            <li>{t("footer_handTools")}</li>
            <li>{t("footer_powerTools")}</li>
            <li>{t("footer_measuring")}</li>
            <li>{t("footer_accessories")}</li>
          </ul>
        </div>
      </div>
      <div className="border-t hairline">
        <div className="ne-container py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <div>
            © {new Date().getFullYear()} Nirmal Enterprises. {t("footer_rights")}
          </div>
          <div className="font-mono uppercase tracking-[0.2em]">{t("footer_b2b")}</div>
        </div>
      </div>
    </footer>
  );
}
