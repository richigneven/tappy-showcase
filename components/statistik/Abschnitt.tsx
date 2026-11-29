// Überschrift + optionaler Hinweis + Inhalt, einheitlich für alle Statistik-Bereiche
export default function Abschnitt({
  titel,
  hinweis,
  children,
}: {
  titel: string;
  hinweis?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-10">
      <h2 className="font-display font-bold text-xl text-cream mb-1">{titel}</h2>
      {hinweis && <p className="text-xs opacity-60 mb-3">{hinweis}</p>}
      <div className={hinweis ? "" : "mt-3"}>{children}</div>
    </section>
  );
}
