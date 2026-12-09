import { describe, expect, it } from "vitest";
import { LEGAL_ENTITY, SUPPORT_WHATSAPP_GREETING, supportWhatsAppUrl } from "@bhavano/types/legalEntity";

describe("supportWhatsAppUrl", () => {
  it("links to the WhatsApp number as bare digits with the country code", () => {
    expect(LEGAL_ENTITY.supportWhatsApp).toBe("+91 86674 96339");
    expect(supportWhatsAppUrl()).toBe("https://wa.me/918667496339");
  });

  it("pre-fills the message, encoded", () => {
    expect(supportWhatsAppUrl(SUPPORT_WHATSAPP_GREETING)).toBe(
      `https://wa.me/918667496339?text=${encodeURIComponent("Hi Bhavano, I need help with ")}`,
    );
  });
});
