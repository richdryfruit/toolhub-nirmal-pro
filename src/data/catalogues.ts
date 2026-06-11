export type Category = "Hand Tools" | "Power Tools" | "Accessories" | "Safety" | "Measuring";

export interface Catalogue {
  id: string;
  brand: string;
  title: string;
  description: string;
  category: Category;
  pdf: string;
  year?: string;
}

export const CATEGORIES: Array<"All" | Category> = [
  "All",
  "Hand Tools",
  "Power Tools",
  "Accessories",
  "Safety",
  "Measuring",
];

export const catalogues: Catalogue[] = [
  {
    id: "stanley-2026",
    brand: "Stanley Black & Decker",
    title: "Stanley Hand Tools & Storage Price List",
    description:
      "Complete range of Stanley professional hand tools and storage solutions.",
    category: "Hand Tools",
    pdf: "/catalogues/stanley-hand-tools-storage-2026.pdf",
    year: "2026",
  },
  {
    id: "taparia-2026",
    brand: "Taparia",
    title: "Taparia Price List",
    description:
      "Comprehensive range of Taparia hand tools — pliers, screwdrivers, spanners and more.",
    category: "Hand Tools",
    pdf: "/catalogues/taparia-price-list-april-2026.pdf",
    year: "April 2026",
  },
  {
    id: "jhalani-2025",
    brand: "Jhalani Expert",
    title: "Jhalani Expert Price List",
    description:
      "Wrenches, pliers, screwdrivers, automotive tools and industrial hand tools.",
    category: "Hand Tools",
    pdf: "/catalogues/jhalani-expert-price-list-2025.pdf",
    year: "2025",
  },
  {
    id: "multitec-cutters-2026",
    brand: "Multitec",
    title: "Multitec Cutters & Strippers Price List 2026",
    description:
      "Complete price list for Multitec wire cutters, strippers, and hand tools. Updated 2026.",
    category: "Hand Tools",
    pdf: "https://wmlgbzcugbyoiwwpiiot.supabase.co/storage/v1/object/public/catalogues/multitec-cutters-2026.xlsx",
    year: "2026",
  },
  {
    id: "multitec-screwdrivers",
    brand: "Multitec",
    title: "Multitec Screwdrivers",
    description:
      "Precision and engineer screwdrivers, insulated drivers, and bit sets.",
    category: "Hand Tools",
    pdf: "/catalogues/multitec-screwdrivers.pdf",
  },
  {
    id: "multitec-cutters",
    brand: "Multitec",
    title: "Multitec Cutters & Pliers",
    description:
      "Side cutters, nose pliers, crimping tools and electrical pliers.",
    category: "Hand Tools",
    pdf: "/catalogues/multitec-cutters.pdf",
  },
  {
    id: "rabro-tools",
    brand: "Rabro",
    title: "Rabro Tools Price List",
    description:
      "Industrial punches, chisels, hammers, and forging tools for workshops.",
    category: "Hand Tools",
    pdf: "/catalogues/rabro-tools.pdf",
  },
  {
    id: "rabro-punches-2022",
    brand: "Rabro",
    title: "Rabro Punches Price List",
    description:
      "Letter, number, hollow and pin punches with detailed pricing.",
    category: "Hand Tools",
    pdf: "/catalogues/rabro-punches-price-list-2022.pdf",
    year: "2022",
  },
  {
    id: "meco-2025",
    brand: "Meco",
    title: "Meco T&M Instruments",
    description:
      "Multimeters, clamp meters, insulation testers and electrical measuring instruments.",
    category: "Measuring",
    pdf: "/catalogues/meco-dealer-price-list-2025.pdf",
    year: "April 2025",
  },
  {
    id: "apex-price-list",
    brand: "Apex",
    title: "Apex Tools Price List",
    description:
      "Sockets, impact tools and professional automotive tooling range.",
    category: "Power Tools",
    pdf: "/catalogues/apex-price-list.pdf",
  },
  {
    id: "navkaar",
    brand: "Navkaar",
    title: "Navkaar Industrial Price List",
    description:
      "Industrial accessories, fasteners and workshop consumables.",
    category: "Accessories",
    pdf: "/catalogues/navkaar.pdf",
  },
  {
    id: "navkaar-2",
    brand: "Navkaar",
    title: "Navkaar Price List — Vol. 2",
    description:
      "Extended range of industrial accessories, fasteners and workshop consumables.",
    category: "Accessories",
    pdf: "/catalogues/navkaar-2.pdf",
  },
  {
    id: "jhalani-expert-25-v2",
    brand: "Jhalani Expert",
    title: "Jhalani Expert Price List — 2025 (Updated)",
    description:
      "Updated 2025 price list covering wrenches, pliers, screwdrivers and automotive hand tools.",
    category: "Hand Tools",
    pdf: "/catalogues/jhalani-expert-pricelist-25.pdf",
    year: "2025",
  },
  {
    id: "jainson-2024",
    brand: "Jainson",
    title: "Jainson Tools Price List",
    description:
      "Professional locks, hand tools and hardware — complete dealer price list.",
    category: "Hand Tools",
    pdf: "/catalogues/jainson-pricelist-june-2024.pdf",
    year: "June 2024",
  },
  {
    id: "kristeel-2025",
    brand: "Kristeel",
    title: "Kristeel Measuring Instruments",
    description:
      "Steel rules, measuring tapes, try squares and precision measuring instruments.",
    category: "Measuring",
    pdf: "/catalogues/kristeel-pricelist-2025.pdf",
    year: "2025",
  },
];

export const featuredBrands = [
  { name: "Bosch", tagline: "Power Tools & Accessories" },
  { name: "Stanley", tagline: "Hand Tools & Storage" },
  { name: "Taparia", tagline: "Indian Hand Tools" },
  { name: "DeWalt", tagline: "Heavy-Duty Power Tools" },
  { name: "HiKOKI", tagline: "Professional Power Tools" },
  { name: "Taparia", tagline: "Indian Hand Tools" },
  { name: "Jhalani", tagline: "Wrenches & Pliers" },
  { name: "Multitec", tagline: "Precision Hand Tools" },
  { name: "Meco", tagline: "Test & Measurement" },
  { name: "Rabro", tagline: "Punches & Chisels" },
  { name: "Apex", tagline: "Sockets & Impact" },
  { name: "Stihl", tagline: "Outdoor Power Equipment" },
  { name: "Jainson", tagline: "Locks & Hardware" },
  { name: "Kristeel", tagline: "Measuring Instruments" },
  { name: "Navkaar", tagline: "Industrial Accessories" },
];
