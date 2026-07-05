import { Outlet, createRootRoute, HeadContent, Scripts, Link, useLocation, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "sonner";
import appCss from "../styles.css?url";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { BossAttendanceBanner } from "@/components/BossAttendanceBanner";
import { useQuoteModal } from "@/lib/quoteModal";
import { useStaffMode } from "@/lib/staffMode";

const QuotationModal = lazy(() => import("@/components/QuotationModal"));

const STAFF_HIDDEN_ROUTES = ["/brands", "/about", "/contact", "/testimonials"];

function NotFoundComponent() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="ne-container max-w-md text-center">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-primary mb-4">
          Error · 404
        </div>
        <h1 className="font-display text-6xl font-bold">Page not found</h1>
        <p className="mt-4 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex items-center justify-center bg-primary px-5 py-3 text-xs font-semibold uppercase tracking-wider text-primary-foreground hover:bg-primary/90"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}

const OG_IMAGE = "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/c7cca5ad-05c6-424e-bca2-913e2b31567f/id-preview-9931f22e--65adb06d-6359-4924-9b10-924c4547ba07.lovable.app-1777480312187.png";

const ORG_JSONLD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Nirmal Enterprises",
  url: "https://nirmalenterprises.lovable.app",
  logo: "https://nirmalenterprises.lovable.app/favicon.ico",
  description:
    "Authorised distributor of Bosch, Stanley, Taparia, DeWalt, HiKOKI and 50+ premium tool brands across India.",
  sameAs: [],
};

const WEBSITE_JSONLD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Nirmal Enterprises",
  url: "https://nirmalenterprises.lovable.app",
};

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Nirmal Enterprises" },
      {
        name: "description",
        content:
          "India's trusted B2B distributor of Bosch, Stanley, Taparia, DeWalt, HiKOKI and 50+ premium hand tool, power tool and measuring instrument brands.",
      },
      { name: "author", content: "Nirmal Enterprises" },
      { property: "og:site_name", content: "Nirmal Enterprises" },
      { property: "og:title", content: "Nirmal Enterprises — Trusted Distributor of Engineering Tools" },
      {
        property: "og:description",
        content:
          "Authorised B2B distributor of Bosch, Stanley, Taparia, DeWalt, HiKOKI and 50+ premium tool brands across India.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: OG_IMAGE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Nirmal Enterprises — Trusted Distributor of Engineering Tools" },
      {
        name: "twitter:description",
        content:
          "Authorised B2B distributor of Bosch, Stanley, Taparia, DeWalt, HiKOKI and 50+ premium tool brands across India.",
      },
      { name: "twitter:image", content: OG_IMAGE },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap",
      },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(ORG_JSONLD),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify(WEBSITE_JSONLD),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

const themeBootstrap = `(function(){try{var t=localStorage.getItem('ne-theme');var c=t==='light'?'light':'dark';document.documentElement.classList.remove('light','dark');document.documentElement.classList.add(c);var l=localStorage.getItem('ne-lang');document.documentElement.setAttribute('lang', l==='mr'?'mr':'en');}catch(e){document.documentElement.classList.add('dark');}})();`;

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { open, prefill, closeQuoteModal } = useQuoteModal();
  const staff = useStaffMode();
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (staff && STAFF_HIDDEN_ROUTES.includes(location.pathname)) {
      navigate({ to: "/" });
    }
  }, [staff, location.pathname, navigate]);
  const isTrackPage = location.pathname.startsWith("/track/");
  if (isTrackPage) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Outlet />
        <Toaster position="top-center" theme="dark" richColors />
      </div>
    );
  }
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <BossAttendanceBanner />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
      {open && (
        <Suspense fallback={null}>
          <QuotationModal open={open} onClose={closeQuoteModal} prefill={prefill} />
        </Suspense>
      )}
      <Toaster position="top-center" theme="dark" richColors />
    </div>
  );
}

