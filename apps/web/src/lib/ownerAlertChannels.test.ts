import { describe, expect, it } from "vitest";
import {
  effectiveOwnerAlertChannel,
  normalizeOffChannels,
  ownerAlertChannelsFor,
  ownerAlertNoteFor,
  switchableChannelsFor,
} from "@bhavano/types/ownerAlerts";

// docs/plans/owner-channel-off-switches.md: the alert card in India (phone alerts) and the US (app and email only).
describe("owner alert channels by market", () => {
  it("offers all four channels and three switches where phone alerts exist", () => {
    expect(ownerAlertChannelsFor(true)).toEqual(["push", "whatsapp", "sms", "email"]);
    expect(switchableChannelsFor(true)).toEqual(["whatsapp", "sms", "email"]);
  });

  it("offers the app and email, and an email switch only, where they do not (US)", () => {
    expect(ownerAlertChannelsFor(false)).toEqual(["push", "email"]);
    expect(switchableChannelsFor(false)).toEqual(["email"]);
    expect(ownerAlertNoteFor(false)).toBe("App notifications and email are free.");
  });

  it("keeps the paid-channel note in India", () => {
    expect(ownerAlertNoteFor(true)).toContain("WhatsApp and SMS are included with Featured ads");
  });

  it("drops unknown and app entries from the switched-off list", () => {
    expect(normalizeOffChannels(["email", "push", "email", "bogus", "whatsapp"])).toEqual(["whatsapp", "email"]);
  });

  it("never picks a switched-off channel as the one an alert goes out on", () => {
    const available = { push: false, whatsapp: true, sms: true, email: true };
    expect(effectiveOwnerAlertChannel(["whatsapp", "email"], available, true)).toBe("whatsapp");
    expect(effectiveOwnerAlertChannel(["whatsapp", "email"], available, true, undefined, ["whatsapp", "sms"])).toBe("email");
  });
});
