const BRANDS = ["Bosch", "Stanley", "Makita", "DeWalt", "HiKOKI", "Taparia"];

export function BrandStrip() {
  return (
    <div className="border-y hairline bg-surface/60">
      <div className="ne-container py-6 flex items-center gap-3 overflow-x-auto">
        <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground shrink-0 mr-4">
          Authorised Distributor
        </div>
        <div className="flex items-center gap-8 md:gap-12 flex-1 justify-around min-w-0">
          {BRANDS.map((b) => (
            <div
              key={b}
              className="font-display text-lg md:text-xl font-bold uppercase tracking-wide text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
            >
              {b}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
