const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, isMobile: true, hasTouch: true, geolocation: { latitude: 52.531, longitude: 13.39 }, permissions: ["geolocation"] });
  const sitzung = { access_token: "tok", refresh_token: "ref", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: "u1", email: "test@tappy.de", aud: "authenticated", role: "authenticated" } };
  await ctx.addCookies([{ name: "sb-localhost-auth-token", value: "base64-" + Buffer.from(JSON.stringify(sitzung)).toString("base64"), domain: "localhost", path: "/" }]);
  const p = await ctx.newPage();
  p.on("pageerror", e => console.log("PAGEERROR", e.message));
  p.on("console", m => { if (m.type() === "error" && !/ERR_|tile|Failed to load/.test(m.text())) console.log("CONSOLE", m.text().slice(0, 200)); });
  await p.goto("http://localhost:3000/suche");
  await p.waitForSelector("h2", { timeout: 60000 });
  const karte = async (t) => console.log(t.padEnd(18), (await p.locator(".rounded-2xl").first().innerText()).replace(/\n+/g, " | ").slice(0, 230));
  await karte("1. Vorschlag");
  await p.screenshot({ path: "/tmp/vorschlag.png", fullPage: true });
  await p.getByRole("button", { name: /Passt!/ }).click(); await p.waitForTimeout(800);
  await karte("nach 👍");
  await p.getByRole("button", { name: /Eher nicht/ }).click(); await p.waitForTimeout(800);
  await karte("nach 👎");
  await p.getByRole("button", { name: /Anderer Vorschlag/ }).click(); await p.waitForTimeout(800);
  console.log("Ende:", (await p.locator("main, body").first().innerText()).includes("Keine weiteren") ? "Keine weiteren Vorschläge" : "noch Vorschläge");
  // Detailseite mit Etiketten
  await p.goto("http://localhost:3000/kneipen/k3"); await p.waitForSelector("h1");
  console.log("Detail Etiketten:", (await p.getByText("Charakter").locator("..").innerText()).replace(/\n/g, " · "));
  // Profil: Stammkneipe angezeigt, keine Getränke-Vorliebe
  await p.goto("http://localhost:3000/profil"); await p.waitForSelector("input[type=range]");
  console.log("Profil Stammkneipe:", await p.getByText("Stammpub Zur Linde").count(), "| Vorliebe noch da:", await p.getByText("Getränke-Vorliebe").count());
  await p.getByRole("button", { name: "Entfernen" }).click();
  await p.getByPlaceholder(/Kneipe bei Tappy suchen/).fill("Eck"); await p.waitForTimeout(1200);
  await p.getByRole("button", { name: /Eckkneipe Spielhölle/ }).click();
  await p.getByRole("button", { name: /^Speichern$/ }).click(); await p.waitForTimeout(1500);
  await p.screenshot({ path: "/tmp/profil.png", fullPage: true });
  await b.close();
})();
