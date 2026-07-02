import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X, Sun, Moon } from "lucide-react";
import { openQuoteModal } from "@/lib/quoteModal";
import { useTheme } from "@/lib/theme";
import { useLang, useT, toggleLang } from "@/lib/i18n";
import { StaffToggle } from "@/components/StaffToggle";
import { useStaffMode, useStaffRole } from "@/lib/staffMode";
import { NotificationBell } from "@/components/NotificationBell";
import { BossTilak } from "@/components/BossTilak";


export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useTheme();
  const [lang] = useLang();
  const t = useT();
  const staff = useStaffMode();
  const role = useStaffRole();
  const isBoss = role === "boss";
  const isLight = theme === "light";

  const NAV = [
    { to: "/", label: t("nav_home") },
    { to: "/catalogues", label: t("nav_priceLists") },
    ...(!staff ? [{ to: "/brands" as const, label: t("nav_brands") }] : []),
    ...(!staff ? [{ to: "/about" as const, label: t("nav_about") }] : []),
    ...(!staff ? [{ to: "/contact" as const, label: t("nav_contact") }] : []),
    ...(!staff
      ? [{ to: "/testimonials" as const, label: t("nav_testimonials") }]
      : []),
    ...(staff
      ? [
          { to: "/status" as const, label: "Status" },
          { to: "/dispatch" as const, label: "Dispatch" },
        ]
      : []),
    ...(isBoss
      ? [
          { to: "/dashboard" as const, label: "Dashboard" },
          { to: "/staff-portal" as const, label: "Staff" },
        ]
      : []),
  ] as const;

  return (
    <header className="sticky top-0 z-50 border-b hairline bg-background/85 backdrop-blur-md">
      <div className="ne-container flex h-16 items-center justify-between">
        <Link to="/" className="group flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center border hairline-strong bg-primary text-primary-foreground">
            <span className="font-display text-lg font-bold leading-none">N</span>
          </div>
          <div className="leading-tight">
            <div className="font-display text-base font-semibold tracking-wide uppercase">
              Nirmal Enterprises
            </div>
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground">
              Tools · Distribution · India
            </div>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-8">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              className="relative text-sm font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground [&.active]:after:scale-x-100 after:absolute after:left-0 after:-bottom-1 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-primary after:transition-transform hover:after:scale-x-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            aria-label="Toggle language"
            title="Toggle language"
            className="inline-flex items-center justify-center h-9 min-w-9 px-2 border hairline-strong text-muted-foreground hover:text-foreground hover:border-primary transition-colors text-xs font-semibold"
          >
            {lang === "en" ? "म" : "EN"}
          </button>

          <button
            type="button"
            onClick={() => setTheme(isLight ? "dark" : "light")}
            aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
            title={isLight ? "Switch to dark mode" : "Switch to light mode"}
            className="inline-flex items-center justify-center h-9 w-9 border hairline-strong text-muted-foreground hover:text-foreground hover:border-primary transition-colors"
          >
            {isLight ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <button
            type="button"
            onClick={() => openQuoteModal()}
            className="hidden md:inline-flex items-center gap-2 border border-primary bg-primary px-4 py-2 text-xs font-semibold uppercase tracking-wider text-primary-foreground transition-all hover:bg-primary/90"
          >
            {t("getQuote")}
          </button>

          {staff && <NotificationBell />}

          <StaffToggle />
          {isBoss && <BossTilak className="ml-0.5" />}



          <button
            className="md:hidden p-2 -mr-2 text-foreground"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="md:hidden border-t hairline bg-surface">
          <div className="ne-container flex flex-col py-3">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="py-3 text-sm font-medium uppercase tracking-wider text-muted-foreground [&.active]:text-primary"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
