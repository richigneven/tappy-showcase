// Web-Push (Benachrichtigungen). Öffentlicher VAPID-Schlüssel – darf im Code
// stehen; der passende geheime Schlüssel liegt nur bei Vercel
// (Umgebungsvariable VAPID_PRIVATE_KEY).
export const PUSH_SCHLUESSEL_OEFFENTLICH =
  "BFaoYk7_0LOJnz-NplCBV7dCEoKwoY_LV3fxiPrum5dgDKYnoHC0OZAwzjnIoSGgl0b3XONcKxXOBW-gQDVzGQ8";

// Kann dieses Gerät überhaupt Benachrichtigungen empfangen? Auf dem iPhone
// nur in der installierten App (zum Home-Bildschirm hinzugefügt).
export function pushMoeglich(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}
