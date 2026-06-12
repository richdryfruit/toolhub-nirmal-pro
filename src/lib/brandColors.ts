/** Auto-assigned brand-tag colors for dynamically registered brands. */
const CYCLE = ["#1565C0", "#6A1B9A", "#00695C", "#E65100", "#4E342E", "#37474F"];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Returns a hex color for an arbitrary brand name (stable per name). */
export function getDynamicBrandColor(name: string): string {
  return CYCLE[hash(name) % CYCLE.length];
}
