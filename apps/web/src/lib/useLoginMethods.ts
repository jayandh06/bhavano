"use client";

import { useEffect, useState } from "react";
import type { EmailLoginMode, LoginMethodsDto, OtpChannel } from "@bhavano/types/loginSettings";
import { getLoginMethodsAction } from "@/app/actions/auth";
import { useMarket } from "@/lib/useMarket";

let cached: Promise<LoginMethodsDto> | null = null;

export interface LoginMethods {
  emailLogin: EmailLoginMode;
  /** The ways a sign-in code can be sent to a phone right now. Empty: the phone option is not shown. */
  phoneCodeChannels: readonly OtpChannel[];
}

/** What the login screens may offer: Google (set in Admin -> Settings -> Login methods) and the ways a sign-in code can be sent. Until the server answers (and if it
 * cannot, or is an older one that leaves the channels out), Google counts as open and the phone code is whatever the market has always had: India's, and nothing
 * for a market where the server has to say it can send one, so nothing flickers on the screen. The server enforces both regardless; this only decides what is shown.
 * One lookup per page load, shared by every user of it, and only made once `enabled` (the login dialog is open) so ordinary page views cost nothing extra. */
export function useLoginMethods(enabled = true): LoginMethods {
  const market = useMarket();
  const before: LoginMethods = { emailLogin: "all", phoneCodeChannels: market.phoneLoginPrimary ? market.otpChannels : [] };
  const [methods, setMethods] = useState<LoginMethods>(before);
  useEffect(() => {
    if (!enabled) return;
    cached ??= getLoginMethodsAction();
    let alive = true;
    void cached.then(
      (answer) =>
        alive &&
        setMethods({
          // The website's one identity button is Google: switched off, it reads as closed even while Apple (iPhone app only) is open.
          emailLogin: (answer.google ?? answer.emailLogin !== "off") ? answer.emailLogin : "off",
          phoneCodeChannels: answer.phoneCodeChannels ?? (market.phoneLoginPrimary ? market.otpChannels : []),
        }),
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  return methods;
}

/** Whether the login screens may offer Google. */
export function useEmailLoginMode(enabled = true): EmailLoginMode {
  return useLoginMethods(enabled).emailLogin;
}
