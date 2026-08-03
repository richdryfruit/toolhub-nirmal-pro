import type { BrandName } from "@/lib/products";

export const ALL_BRANDS: BrandName[] = [
  "Taparia",
  "Stanley",
  "Bosch",
  "Kristeel",
  "Multitec",
  "De Neers",
  "Jhalani",
  "Meco",
  "KPT",
];

/** Solid-fill brand badge classes (Tailwind w/ arbitrary values). */
export function brandBadgeClass(brand: string): string {
  switch (brand) {
    case "Taparia":
      return "bg-[#90CAF9] text-black border border-[#90CAF9]";
    case "Stanley":
      return "bg-[#FFD700] text-black border border-[#FFD700]";
    case "Bosch":
      return "bg-[#003153] text-red-500 border border-[#003153]";
    case "Kristeel":
      return "bg-[#C62828] text-white border border-[#C62828]";
    case "Multitec":
      return "bg-[#4A148C] text-white border border-[#4A148C]";
    case "De Neers":
      return "bg-[#00695C] text-white border border-[#00695C]";
    case "Jhalani":
      return "bg-[#BF360C] text-white border border-[#BF360C]";
    case "Meco":
      return "bg-[#1B5E20] text-white border border-[#1B5E20]";
    case "KPT":
      return "bg-[#BF360C] text-white border border-[#BF360C]";
    default:
      return "bg-[#616161] text-white border border-[#616161]";
  }
}

/** Inline brand tag. Use as a visual label. */
export function brandTagClassName(brand: string): string {
  return `inline-block font-mono text-[10px] uppercase tracking-[0.2em] px-2 py-1 ${brandBadgeClass(brand)}`;
}
