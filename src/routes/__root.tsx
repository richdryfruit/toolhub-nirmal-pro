import { Outlet, createRootRoute, HeadContent, Scripts, Link } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Toaster } from "sonner";
import appCss from "../styles.css?url";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { useQuoteModal } from "@/lib/quoteModal";

const QuotationModal = lazy(() => import("@/components/QuotationModal"));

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

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Nirmal Enterprises" },
      {
        name: "description",
        content:
          "Authorised distributor & wholesaler of Bosch, Stanley, Taparia, DeWalt, HiKOKI and 50+ premium tool brands. Hand tools, power tools and measuring instruments for retailers, contractors and procurement.",
      },
      { name: "author", content: "Nirmal Enterprises" },
      { property: "og:title", content: "Nirmal Enterprises" },
      { property: "og:description", content: "Tools for India" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Nirmal Enterprises" },
      { name: "description", content: "Tools for India" },
      { name: "twitter:description", content: "Tools for India" },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/c7cca5ad-05c6-424e-bca2-913e2b31567f/id-preview-9931f22e--65adb06d-6359-4924-9b10-924c4547ba07.lovable.app-1777480312187.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/c7cca5ad-05c6-424e-bca2-913e2b31567f/id-preview-9931f22e--65adb06d-6359-4924-9b10-924c4547ba07.lovable.app-1777480312187.png" },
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
  const { open, closeQuoteModal } = useQuoteModal();
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
      {open && (
        <Suspense fallback={null}>
          <QuotationModal open={open} onClose={closeQuoteModal} />
        </Suspense>
      )}
      <Toaster position="top-center" theme="dark" richColors />
    </div>
  );
}
