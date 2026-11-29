// Lade-Icon fürs Kartenladen: aus dem Tappy-"T" (als Zapfhahn) läuft Bier in
// ein Glas darunter, das sich in einer Endlosschleife füllt. Animation via
// CSS-Klassen in globals.css (tappy-lade-strahl / tappy-lade-fuellstand).
export default function TappyLadeSymbol({
  size = 56,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size * (104 / 64)}
      viewBox="0 0 64 104"
      className={className}
      aria-hidden="true"
    >
      {/* Tappy-T als Zapfhahn */}
      <rect x="16" y="4" width="32" height="6" rx="3" fill="#D9B166" />
      <rect x="29" y="10" width="6" height="14" rx="2" fill="#D9B166" />

      {/* Bierstrahl */}
      <rect
        className="tappy-lade-strahl"
        x="30"
        y="24"
        width="4"
        height="16"
        fill="#C89B3C"
      />

      {/* Schaum */}
      <rect
        x="14"
        y="40"
        width="36"
        height="6"
        rx="3"
        fill="#EDE6D6"
        stroke="#D9B166"
        strokeWidth="2"
      />

      {/* Henkel */}
      <path
        d="M52 56 h6 a8 8 0 0 1 0 16 h-6"
        fill="none"
        stroke="#D9B166"
        strokeWidth="2.2"
      />

      {/* Füllstand, an den Glasumriss geclippt */}
      <clipPath id="tappy-lade-glas-clip">
        <rect x="14" y="48" width="36" height="42" rx="2" />
      </clipPath>
      <g clipPath="url(#tappy-lade-glas-clip)">
        <rect
          className="tappy-lade-fuellstand"
          x="14"
          y="48"
          width="36"
          height="42"
          fill="#C89B3C"
        />
      </g>

      {/* Glas-Umriss */}
      <rect
        x="12"
        y="46"
        width="40"
        height="46"
        rx="3"
        fill="none"
        stroke="#D9B166"
        strokeWidth="2.2"
      />
    </svg>
  );
}
