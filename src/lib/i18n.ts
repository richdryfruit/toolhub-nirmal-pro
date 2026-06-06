import { useEffect, useState } from "react";

export type Lang = "en" | "mr";
const STORAGE_KEY = "ne-lang";

const en = {
  // Nav
  nav_home: "Home",
  nav_priceLists: "Price Lists",
  nav_brands: "Brands",
  nav_about: "About",
  nav_contact: "Contact",
  // Header / common
  getQuote: "Get a Quote",
  switchToMarathi: "म",
  switchToEnglish: "EN",
  // Hero
  hero_eyebrow: "EST 1989 · TRUSTED B2B DISTRIBUTION",
  hero_tagline: "India's Most Trusted Distributor of Engineering Tools",
  hero_subline:
    "Official channel partner for Bosch, Stanley Black & Decker, Taparia, DeWalt, M7 & 50+ premium brands.",
  hero_categoryChampions: "Category Champions",
  hero_handToolsLine: "Hand Tools — Stanley Black & Decker",
  hero_searchPlaceholder: "Search by brand, category, or product name…",
  hero_searchBtn: "Search Products / Price Lists",
  hero_searchBtnShort: "Go",
  hero_try: "Try:",
  // Sections
  sec_priceLists_title: "Browse Our Price List Library",
  sec_priceLists_desc:
    "Live price lists from our partner brands. Filter by category or search to find exactly what you need.",
  sec_priceLists_eyebrow: "01 · Price Lists",
  sec_brands_eyebrow: "02 · Brand Directory",
  sec_brands_title: "Brands We Distribute",
  sec_brands_desc:
    "50+ premium hand tool, power tool and measurement brands.",
  sec_brands_viewAll: "View All Brands",
  sec_why_eyebrow: "03 · Why Nirmal Enterprises",
  sec_why_title: "Built On Trust. Delivered With Precision.",
  sec_why_desc:
    "For over three decades, retailers, contractors and procurement teams across India have relied on us as their single-window source for professional tooling.",
  metric_yearsExperience: "Years of Experience",
  metric_brandsDistributed: "Brands Distributed",
  metric_authorisedDistributor: "Authorised Distributor",
  metric_panIndia: "Pan-India Reach",
  metric_skus: "SKUs in Stock",
  // CTA
  cta_eyebrow: "Trade Enquiries",
  cta_title: "Need a quote, dealership, or bulk order?",
  cta_desc:
    "Get in touch with our trade desk. We respond to retailer and procurement enquiries within one business day.",
  cta_sendEnquiry: "Send Enquiry",
  // Live results
  live_searchResults: "Search Results",
  live_noResults: "No results",
  live_taparia: "Taparia Price List · Live Results",
  live_searching: "Searching…",
  th_modelNo: "Model No",
  th_description: "Description",
  th_category: "Category",
  th_price: "Price",
  // Quotation
  quote_step: "Trade Desk · Step {n} of 2",
  quote_step1Title: "Your Details",
  quote_step2Title: "Build Your Quotation",
  quote_company: "Company / Organisation",
  quote_email: "Email",
  quote_continue: "Continue",
  quote_cancel: "Cancel",
  quote_back: "← Back",
  quote_searchPlaceholder: "Search products by model or description…",
  quote_emptyHint: "Search above and click a product to add it to your quotation.",
  quote_noMatches: "No matches.",
  quote_addToOrder: "Add to Order",
  quote_remove: "Remove",
  quote_th_qty: "Qty",
  quote_th_lineTotal: "Line Total",
  quote_th_unitPrice: "Unit Price",
  quote_subtotal: "Subtotal",
  quote_grandTotal: "Grand Total",
  quote_units: "Units",
  quote_priceOnRequest: "Price on Request",
  quote_download: "Download Quotation",
  quote_orManual: "Or Request A Manual Quotation",
  quote_callUs: "Call Us",
  quote_whatsappUs: "WhatsApp Us",
  quote_emailUs: "Email Us",
  quote_addOne: "Add at least one product to your order.",
  quote_useDetailsNote: "We use these details only to prepare your quotation.",
  quote_required: "Required",
  quote_invalidEmail: "Invalid email",
  // Footer
  footer_navigate: "Navigate",
  footer_categories: "Categories",
  footer_handTools: "Hand Tools",
  footer_powerTools: "Power Tools",
  footer_measuring: "Measuring Instruments",
  footer_accessories: "Accessories & Safety",
  footer_b2b: "B2B · Trade enquiries only",
  footer_rights: "All rights reserved.",
  footer_blurb:
    "India's most trusted distributor and wholesaler of professional hand tools, power tools and industrial measuring instruments. Authorised channel partner for 50+ premium brands.",
  footer_hq: "HQ · Pune",
  footer_bhosari: "Bhosari Branch",
  // Contact
  contact_eyebrow: "Trade Desk",
  contact_title: "Get In Touch",
  contact_desc:
    "For quotations, dealership opportunities or bulk procurement — reach our team via the form below or directly using the contact details.",
  contact_name: "Name",
  contact_company: "Company",
  contact_phone: "Phone",
  contact_city: "City",
  contact_interest: "Product Interest",
  contact_message: "Message",
  contact_submit: "Send Enquiry",
  contact_received: "Enquiry received",
  contact_receivedNote:
      "Thanks for reaching out. Our trade desk will revert within one business day.",
  // Tagline
  tagline_motto: "Precision. Reliability. Distribution.",
  // Testimonials
  nav_testimonials: "Reviews",
  sec_testimonials_eyebrow: "04 · Customer Reviews",
  sec_testimonials_title: "Trusted By Pune's Trade Community",
  sec_testimonials_desc:
    "Read what retailers, contractors and procurement teams say about working with Nirmal Enterprises.",
  testimonials_pageTitle: "Customer Reviews — Nirmal Enterprises",
  testimonials_googleRating: "4.9 / 5 on Google",
  testimonials_verified: "Verified Google Reviews",
  // Smart Paste
  smartPaste_title: "✨ Smart Paste (Text / Image)",
  smartPaste_parse: "Parse & Match",
  smartPaste_unmatched: "Items not found in database",
  // Discount label template
  discount_label: "{brand} Discount (%)",
  // Brand display names
  brand_multitec: "Multitec",
  brand_deneers: "De Neers",
  brand_jhalani: "Jhalani",
  brand_meco: "Meco",
};

const mr: typeof en = {
  nav_home: "मुख्यपृष्ठ",
  nav_priceLists: "किंमत यादी",
  nav_brands: "ब्रँड्स",
  nav_about: "आमच्याबद्दल",
  nav_contact: "संपर्क",
  getQuote: "कोटेशन मागवा",
  switchToMarathi: "म",
  switchToEnglish: "EN",
  hero_eyebrow: "विश्वासू B2B वितरण",
  hero_tagline: "भारतातील सर्वात विश्वासू साधन वितरक",
  hero_subline:
    "Bosch, Stanley Black & Decker, Taparia, DeWalt, M7 आणि ५०+ प्रीमियम ब्रँड्ससाठी अधिकृत वितरक.",
  hero_categoryChampions: "श्रेणी चॅम्पियन",
  hero_handToolsLine: "हँड टूल्स — Stanley Black & Decker",
  hero_searchPlaceholder: "मॉडेल नंबर किंवा उत्पादनाचे नाव शोधा...",
  hero_searchBtn: "किंमत यादी शोधा",
  hero_searchBtnShort: "जा",
  hero_try: "प्रयत्न करा:",
  sec_priceLists_title: "आमची किंमत यादी पहा",
  sec_priceLists_desc:
    "आमच्या भागीदार ब्रँड्सच्या लाइव्ह किंमत याद्या. श्रेणीनुसार फिल्टर करा किंवा शोधा.",
  sec_priceLists_eyebrow: "०१ · किंमत याद्या",
  sec_brands_eyebrow: "०२ · ब्रँड डिरेक्टरी",
  sec_brands_title: "आम्ही वितरीत करत असलेले ब्रँड्स",
  sec_brands_desc:
    "५०+ प्रीमियम हँड टूल, पॉवर टूल आणि मापन ब्रँड्स.",
  sec_brands_viewAll: "सर्व ब्रँड्स पहा",
  sec_why_eyebrow: "०३ · निर्मल एंटरप्रायझेस का",
  sec_why_title: "विश्वासावर आधारित. अचूकतेने वितरीत.",
  sec_why_desc:
    "तीन दशकांहून अधिक काळ, संपूर्ण भारतातील विक्रेते, कंत्राटदार आणि खरेदी संघ व्यावसायिक साधनांसाठी आमच्यावर विश्वास ठेवतात.",
  metric_yearsExperience: "वर्षांचा अनुभव",
  metric_brandsDistributed: "ब्रँड्सचे वितरण",
  metric_authorisedDistributor: "अधिकृत वितरक",
  metric_panIndia: "संपूर्ण भारतात उपलब्ध",
  metric_skus: "उपलब्ध SKUs",
  cta_eyebrow: "व्यापार चौकशी",
  cta_title: "कोटेशन, डीलरशिप किंवा मोठ्या ऑर्डरसाठी?",
  cta_desc:
    "आमच्या ट्रेड डेस्कशी संपर्क साधा. आम्ही एका कामकाजाच्या दिवसात उत्तर देतो.",
  cta_sendEnquiry: "चौकशी पाठवा",
  live_searchResults: "शोध निकाल",
  live_noResults: "कोणतेही निकाल आढळले नाहीत",
  live_taparia: "Taparia किंमत यादी · लाइव्ह निकाल",
  live_searching: "शोधत आहे…",
  th_modelNo: "मॉडेल नं.",
  th_description: "वर्णन",
  th_category: "श्रेणी",
  th_price: "किंमत",
  quote_step: "ट्रेड डेस्क · पायरी {n} पैकी २",
  quote_step1Title: "तुमचे तपशील",
  quote_step2Title: "तुमचे कोटेशन तयार करा",
  quote_company: "कंपनी / संस्था",
  quote_email: "ईमेल",
  quote_continue: "पुढे",
  quote_cancel: "रद्द करा",
  quote_back: "← मागे",
  quote_searchPlaceholder: "मॉडेल नंबर किंवा उत्पादनाचे नाव शोधा...",
  quote_emptyHint: "वर शोधा आणि उत्पादनावर क्लिक करून ऑर्डरमध्ये जोडा.",
  quote_noMatches: "कोणतेही निकाल नाहीत.",
  quote_addToOrder: "ऑर्डरमध्ये जोडा",
  quote_remove: "काढा",
  quote_th_qty: "नग",
  quote_th_lineTotal: "एकूण ओळ",
  quote_th_unitPrice: "एकक किंमत",
  quote_subtotal: "एकूण",
  quote_grandTotal: "एकूण रक्कम",
  quote_units: "नग",
  quote_priceOnRequest: "किंमत विचारणेवर",
  quote_download: "कोटेशन डाउनलोड करा",
  quote_orManual: "किंवा हस्तचलित कोटेशन मागवा",
  quote_callUs: "आम्हाला कॉल करा",
  quote_whatsappUs: "व्हॉट्सअ‍ॅप करा",
  quote_emailUs: "ईमेल करा",
  quote_addOne: "किमान एक उत्पादन जोडा.",
  quote_useDetailsNote: "हे तपशील फक्त कोटेशन तयार करण्यासाठी वापरले जातात.",
  quote_required: "आवश्यक",
  quote_invalidEmail: "अवैध ईमेल",
  footer_navigate: "नेव्हिगेट",
  footer_categories: "श्रेणी",
  footer_handTools: "हँड टूल्स",
  footer_powerTools: "पॉवर टूल्स",
  footer_measuring: "मापन उपकरणे",
  footer_accessories: "अ‍ॅक्सेसरीज आणि सुरक्षा",
  footer_b2b: "B2B · फक्त व्यापार चौकशी",
  footer_rights: "सर्व हक्क राखीव.",
  footer_blurb:
    "व्यावसायिक हँड टूल्स, पॉवर टूल्स आणि मापन उपकरणांचे भारतातील सर्वात विश्वासू वितरक. ५०+ प्रीमियम ब्रँड्ससाठी अधिकृत भागीदार.",
  footer_hq: "मुख्य कार्यालय · पुणे",
  footer_bhosari: "भोसरी शाखा",
  contact_eyebrow: "ट्रेड डेस्क",
  contact_title: "आमच्याशी संपर्क साधा",
  contact_desc:
    "कोटेशन, डीलरशिप किंवा मोठ्या ऑर्डरसाठी — खालील फॉर्म किंवा संपर्क तपशीलांद्वारे आम्हाला संपर्क करा.",
  contact_name: "नाव",
  contact_company: "कंपनी",
  contact_phone: "फोन",
  contact_city: "शहर",
  contact_interest: "उत्पादनाची आवड",
  contact_message: "संदेश",
  contact_submit: "पाठवा",
  contact_received: "चौकशी प्राप्त झाली",
  contact_receivedNote:
      "संपर्क केल्याबद्दल धन्यवाद. आमचा ट्रेड डेस्क एका कामकाजाच्या दिवसात उत्तर देईल.",
  tagline_motto: "अचूकता. विश्वासार्हता. वितरण.",
  nav_testimonials: "अभिप्राय",
  sec_testimonials_eyebrow: "०४ · ग्राहकांचे अभिप्राय",
  sec_testimonials_title: "पुण्याच्या व्यापार समुदायाचा विश्वास",
  sec_testimonials_desc:
    "निर्मल एंटरप्रायझेससोबत काम करणाऱ्या विक्रेते, कंत्राटदार आणि खरेदी संघांचे गूगल पुनरावलोकने वाचा.",
  testimonials_pageTitle: "ग्राहकांचे अभिप्राय — निर्मल एंटरप्रायझेस",
  testimonials_googleRating: "गूगलवर ४.९ / ५",
  testimonials_verified: "सत्यापित गूगल पुनरावलोकने",
  smartPaste_title: "✨ स्मार्ट पेस्ट (मजकूर/प्रतिमा)",
  smartPaste_parse: "पार्स आणि मॅच करा",
  smartPaste_unmatched: "डेटाबेसमध्ये न सापडलेल्या वस्तू",
  discount_label: "{brand} सवलत (%)",
  brand_multitec: "मल्टिटेक",
  brand_deneers: "डी नीर्स",
  brand_jhalani: "झलानी",
  brand_meco: "मेको",
};

const dict: Record<Lang, typeof en> = { en, mr };
export type TKey = keyof typeof en;

type Listener = (l: Lang) => void;
const listeners = new Set<Listener>();
let current: Lang = "en";

if (typeof window !== "undefined") {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    current = stored === "mr" ? "mr" : "en";
  } catch {
    /* ignore */
  }
}

export function setLang(l: Lang) {
  current = l;
  try {
    window.localStorage.setItem(STORAGE_KEY, l);
  } catch {
    /* ignore */
  }
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("lang", l);
  }
  listeners.forEach((fn) => fn(l));
}

export function toggleLang() {
  setLang(current === "en" ? "mr" : "en");
}

export function tStatic(key: TKey, lang: Lang = current): string {
  return dict[lang][key] ?? dict.en[key] ?? String(key);
}

export function useLang(): [Lang, (l: Lang) => void] {
  const [lang, set] = useState<Lang>(current);
  useEffect(() => {
    const l: Listener = (v) => set(v);
    listeners.add(l);
    set(current);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return [lang, setLang];
}

export function useT() {
  const [lang] = useLang();
  return (key: TKey, vars?: Record<string, string | number>) => {
    let str = dict[lang][key] ?? dict.en[key] ?? String(key);
    if (vars) {
      for (const k in vars) str = str.replace(`{${k}}`, String(vars[k]));
    }
    return str;
  };
}
