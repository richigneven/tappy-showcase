import { getServerDictionary } from "@/lib/i18n/server";

// Kurzer Startbildschirm der installierten App (PWA): "Tappy" in unserer
// Schrift und das Motto, blendet nach gut einer Sekunde aus. Erscheint nur
// im App-Modus (display-mode: standalone, siehe globals.css), nicht im
// Browser, und nur einmal je App-Start (sessionStorage). Das System zeigt
// davor noch seinen eigenen Bildschirm (Icon + Name in Systemschrift) -
// den können wir nicht gestalten, nur farblich angleichen (manifest.ts).
const MERKER = `try{if(!matchMedia("(display-mode: standalone)").matches){}else if(sessionStorage.getItem("tappy-start")){document.documentElement.classList.add("startbild-gesehen")}else{sessionStorage.setItem("tappy-start","1")}}catch(e){}`;

export default function StartBildschirm() {
  const dict = getServerDictionary();
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: MERKER }} />
      <div className="startbild" aria-hidden="true">
        <span className="startbild-name font-display font-black text-brass-500 tracking-tight">
          Tappy
        </span>
        <span className="startbild-motto font-display text-cream/80">
          {dict.start.motto}
        </span>
      </div>
    </>
  );
}
