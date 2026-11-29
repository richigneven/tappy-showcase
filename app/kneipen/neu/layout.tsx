import { seitenMetadaten } from "@/lib/seo";

// Nur für Titel/Beschreibung - die Seite selbst ist eine Client-Komponente
export function generateMetadata() {
  return seitenMetadaten("kneipeNeu", { privat: true });
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
