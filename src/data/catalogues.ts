export type Category = "Hand Tools" | "Power Tools" | "Accessories" | "Safety" | "Measuring";

export interface Catalogue {
  id: string;
  brand: string;
  title: string;
  description: string;
  category: Category;
  pdf: string;       // public URL
  pdfPath: string;   // storage path (filename in bucket)
  year?: string | null;
}

export const CATEGORIES: Array<"All" | Category> = [
  "All",
  "Hand Tools",
  "Power Tools",
  "Accessories",
  "Safety",
  "Measuring",
];

export const featuredBrands = [
  { name: "Bosch", tagline: "Power Tools & Accessories" },
  { name: "Stanley", tagline: "Hand Tools & Storage" },
  { name: "Makita", tagline: "Cordless Power Systems" },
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
