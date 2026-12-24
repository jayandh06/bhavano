import { test as setup } from "@playwright/test";
import { DEMO_USER_PHONE, STORAGE_STATE_PATH } from "../support/constants";
import { signInAs } from "../support/signIn";

/** Mints a real BFF + NextAuth session for the seeded demo user and saves it as Playwright
 * storage state, so every authenticated spec starts already logged in — real OTP/Google login
 * can't be automated locally (see docs/plans/web-smoke-tests.md), so this bypasses the UI
 * entirely and constructs the exact session cookie a real login would leave behind. */
setup("authenticate as seeded demo user", async ({ context, baseURL }) => {
  await signInAs(context, DEMO_USER_PHONE, baseURL);
  await context.storageState({ path: STORAGE_STATE_PATH });
});
