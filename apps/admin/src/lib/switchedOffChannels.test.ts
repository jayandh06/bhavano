import { describe, expect, it } from "vitest";
import { switchedOffChannelsText } from "./switchedOffChannels";

describe("switchedOffChannelsText", () => {
  it("names the switched-off channels", () => {
    expect(switchedOffChannelsText(["whatsapp", "email"])).toBe("WhatsApp, Email");
  });

  it("says none when everything is on", () => {
    expect(switchedOffChannelsText([])).toBe("none (WhatsApp, SMS and email all on)");
  });

  it("shows nothing when the server does not send the field", () => {
    expect(switchedOffChannelsText(undefined)).toBeNull();
  });
});
