import type { Kneipentyp } from "@/lib/types";

export type GlasArt = "bier" | "cocktail";

// Welcher Kneipentyp wird als Bier-, welcher als Cocktailglas dargestellt
export function glasArtFuerKneipentyp(typ: Kneipentyp | undefined): GlasArt {
  switch (typ) {
    case "pub":
    case "biergarten":
    case "brauereigaststaette":
    case "sportsbar":
    case "anderer_trinkspot":
      return "bier";
    default:
      return "cocktail";
  }
}

const UMRISS_VOLL = "#14100D";
const UMRISS_LEER = "#5A5048";
const FLUESSIGKEIT = "#C89B3C";
const SCHAUM = "#EDE6D6";

export default function GlassMarkerIcon({
  art,
  gefuellt,
  size = 30,
}: {
  art: GlasArt;
  gefuellt: boolean;
  size?: number;
}) {
  const stroke = gefuellt ? UMRISS_VOLL : UMRISS_LEER;
  const glasFlaeche = gefuellt ? "rgba(237,230,214,0.55)" : "rgba(255,255,255,0.6)";

  if (art === "bier") {
    return (
      <svg
        width={size}
        height={size * 1.08}
        viewBox="0 0 24 26"
        aria-hidden="true"
      >
        {/* Henkel */}
        <path
          d="M18 9 h2.5 a3.2 3.2 0 0 1 0 6.4 h-2.5"
          fill="none"
          stroke={stroke}
          strokeWidth="1.8"
        />
        {/* Glaskörper (leicht deckend, damit er auf der Karte lesbar bleibt) */}
        <rect
          x="4"
          y="6"
          width="14"
          height="17"
          rx="1.5"
          fill={glasFlaeche}
          stroke={stroke}
          strokeWidth="1.8"
        />
        {/* Füllstand */}
        {gefuellt && (
          <rect x="5.4" y="11" width="11.2" height="10.6" rx="0.6" fill={FLUESSIGKEIT} />
        )}
        {/* Schaumkrone */}
        <rect
          x="4"
          y="2.5"
          width="14"
          height="4.2"
          rx="2"
          fill={gefuellt ? SCHAUM : "rgba(255,255,255,0.6)"}
          stroke={stroke}
          strokeWidth="1.6"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size * 1.08}
      viewBox="0 0 24 26"
      aria-hidden="true"
    >
      {/* Kelch */}
      <path
        d="M3.5 5 L20.5 5 L12 14.5 Z"
        fill={glasFlaeche}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Füllstand */}
      {gefuellt && <path d="M6.2 7.2 L17.8 7.2 L12 13.6 Z" fill={FLUESSIGKEIT} />}
      {/* Stiel */}
      <path
        d="M12 14.5 V21"
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Fuß */}
      <path
        d="M7.5 21.8 H16.5"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Cocktailkirsche */}
      {gefuellt && (
        <>
          <path d="M16 4.4 V7.4" stroke={stroke} strokeWidth="1.1" strokeLinecap="round" />
          <circle cx="16" cy="8.6" r="1.7" fill={SCHAUM} stroke={stroke} strokeWidth="1" />
        </>
      )}
    </svg>
  );
}
