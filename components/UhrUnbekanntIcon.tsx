// Uhr mit Fragezeichen: Öffnungszeiten (für heute) unbekannt
export default function UhrUnbekanntIcon({
  size = 14,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Zifferblatt mit Zeigern */}
      <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth={2} />
      <path
        d="M10 5.5V10l3 2"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Fragezeichen-Plakette unten rechts */}
      <circle cx="18" cy="18" r="6" fill="currentColor" />
      <text
        x="18"
        y="21.6"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fontFamily="sans-serif"
        fill="#14100D"
      >
        ?
      </text>
    </svg>
  );
}
