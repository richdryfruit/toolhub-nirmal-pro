// Vaishnav tilak icon rendered inline as SVG. No background.
export function BossTilak({ className = "" }: { className?: string }) {
  return (
    <svg
      width="22"
      height="32"
      viewBox="0 0 22 32"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Boss mode"
      className={className}
    >
      {/* White U-shaped outer form: two arms flaring outward at the top, curving into a rounded U at the bottom */}
      <path
        d="M2 2 L1 22 Q1 29 11 29 Q21 29 21 22 L20 2 L15 2 L15.5 21 Q15.5 24 11 24 Q6.5 24 6.5 21 L7 2 Z"
        fill="#FFFFFF"
      />
      {/* Red central elongated teardrop/spike pointing upward */}
      <path
        d="M11 0 L8.5 24 Q11 25.5 13.5 24 Z"
        fill="#CC0000"
      />
      {/* Small white dot below the U base */}
      <circle cx="11" cy="30.5" r="1.3" fill="#FFFFFF" />
    </svg>
  );
}
