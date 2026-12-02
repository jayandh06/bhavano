import { describe, expect, it } from "vitest";
import { MARKETS } from "@bhavano/types/market";
import { OTP_CHANNELS } from "@bhavano/types/loginSettings";

/** Which ways a sign-in code may be sent in each market. The US has WhatsApp only until it has an SMS service. */
describe("a market's sign-in code channels", () => {
  it("India keeps WhatsApp first and SMS as the fallback", () => {
    expect(MARKETS.in.otpChannels).toEqual(["whatsapp", "sms"]);
  });

  it("the US sends on WhatsApp only", () => {
    expect(MARKETS.us.otpChannels).toEqual(["whatsapp"]);
  });

  it("only names channels the server knows", () => {
    for (const market of Object.values(MARKETS)) for (const channel of market.otpChannels) expect(OTP_CHANNELS).toContain(channel);
  });

  it("India shows the phone login before the server answers, and the US waits to be told", () => {
    // The screens start from `phoneLoginPrimary ? otpChannels : []` (useLoginMethods).
    expect(MARKETS.in.phoneLoginPrimary).toBe(true);
    expect(MARKETS.us.phoneLoginPrimary).toBe(false);
  });
});
