export default function TappyLogo({ className = "" }: { className?: string }) {
  return (
    <span
      className={`font-display font-black text-2xl tracking-tight ${className}`}
    >
      Tappy
    </span>
  );
}
