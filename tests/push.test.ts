import { describe, expect, it } from "vitest";
import { PUSH_SCHLUESSEL_OEFFENTLICH } from "@/lib/push";

describe("Push-Schlüssel", () => {
  it("ist ein gültiger öffentlicher VAPID-Schlüssel (65 Bytes, Base64url)", () => {
    expect(PUSH_SCHLUESSEL_OEFFENTLICH).toMatch(/^[A-Za-z0-9_-]+$/);
    const bytes = Buffer.from(PUSH_SCHLUESSEL_OEFFENTLICH, "base64url");
    expect(bytes.length).toBe(65);
    expect(bytes[0]).toBe(4); // unkomprimierter Punkt
  });
});
