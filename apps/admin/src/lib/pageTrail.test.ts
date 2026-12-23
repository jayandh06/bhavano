import { describe, expect, it } from "vitest";
import {
  trailEntry,
  trailEntryHref,
  publicPath,
  trailKind,
  trailPageName,
  trailText,
} from "./pageTrail";

describe("trailEntry", () => {
  it("leaves ordinary paths untouched", () => {
    expect(trailEntry("/")).toEqual({ text: "/", isError: false });
  });

  it("decodes every wizard step arrival, with no entry suffix when `from` is absent", () => {
    expect(trailEntry("/post/category")).toEqual({ text: "Reached Category step", isError: false });
    expect(trailEntry("/post/transaction-type")).toEqual({ text: "Reached Transaction type step", isError: false });
    expect(trailEntry("/post/details")).toEqual({ text: "Reached Details step", isError: false });
    expect(trailEntry("/post/preview")).toEqual({ text: "Reached Preview step", isError: false });
  });

  it("appends the decoded entry source when `from` is present", () => {
    expect(trailEntry("/post/category?from=header_desktop")).toEqual({
      text: "Reached Category step — from main header",
      isError: false,
    });
    expect(trailEntry("/post/details?from=requirements_feed")).toEqual({
      text: "Reached Details step — from requirements feed",
      isError: false,
    });
  });

  it("falls back to the raw slug for an unrecognised `from` value", () => {
    expect(trailEntry("/post/preview?from=something_new")).toEqual({
      text: "Reached Preview step — from something_new",
      isError: false,
    });
  });

  it("decodes the login wall shown at a given step", () => {
    expect(trailEntry("/post/login-required?step=review")).toEqual({
      text: "Login wall shown (at Preview)",
      isError: false,
    });
    expect(trailEntry("/post/login-required?step=details")).toEqual({
      text: "Login wall shown (at Details)",
      isError: false,
    });
  });

  it("decodes a wizard error into a readable, flagged entry", () => {
    const path = `/post/error?stage=publish&reason=${encodeURIComponent("Failed to upload a photo — too large")}`;
    expect(trailEntry(path)).toEqual({
      text: "Error on publish — Failed to upload a photo — too large",
      isError: true,
    });
  });

  it("still flags an error path with no reason", () => {
    expect(trailEntry("/post/error?stage=checkout")).toEqual({ text: "Error on checkout", isError: true });
  });

  it("decodes a boost recovery dialog shown via the idle timer", () => {
    expect(trailEntry("/post/boost-recovery?event=shown&trigger=idle")).toEqual({
      text: "Boost recovery shown (60s idle)",
      isError: false,
    });
  });

  it("decodes a boost recovery dialog shown via the submit intercept", () => {
    expect(trailEntry("/post/boost-recovery?event=shown&trigger=submit")).toEqual({
      text: "Boost recovery shown (tapped Post ad)",
      isError: false,
    });
  });

  it("decodes accepting and dismissing the boost recovery dialog, neither as an error", () => {
    expect(trailEntry("/post/boost-recovery?event=accepted")).toEqual({
      text: "Boost recovery — added Boost",
      isError: false,
    });
    expect(trailEntry("/post/boost-recovery?event=dismissed")).toEqual({
      text: "Boost recovery — skipped",
      isError: false,
    });
  });

  it("decodes the fee-only offer on leaving Preview, each trigger and outcome", () => {
    expect(trailEntry("/post/fee-only-nudge?event=shown&trigger=back")).toEqual({
      text: "Fee-only offer shown, Featured taken off (pressed Back)",
      isError: false,
    });
    expect(trailEntry("/post/fee-only-nudge?event=shown&trigger=exit").text).toBe(
      "Fee-only offer shown, Featured taken off (mouse left the window)",
    );
    expect(trailEntry("/post/fee-only-nudge?event=shown&trigger=return").text).toBe(
      "Fee-only offer shown, Featured taken off (came back to the tab)",
    );
    expect(trailEntry("/post/fee-only-nudge?event=paid&trigger=return").text).toBe("Fee-only offer \u2014 tapped Pay fee and publish");
    expect(trailEntry("/post/fee-only-nudge?event=kept_featured&trigger=exit").text).toBe("Fee-only offer \u2014 put Featured back");
    expect(trailEntry("/post/fee-only-nudge?event=closed&trigger=exit").text).toBe("Fee-only offer \u2014 closed, stayed on Preview");
    expect(trailEntry("/post/fee-only-nudge?event=back&trigger=back").text).toBe("Fee-only offer \u2014 went back to edit");
  });

  it("decodes the callback request steps and logged-out contact taps", () => {
    expect(trailEntry("/callback-request?event=tapped&kind=pg")).toEqual({ text: "Tapped Request a callback (PG ad)", isError: false });
    expect(trailEntry("/callback-request?event=sent&kind=sell").text).toBe("Callback request sent to the owner (sale ad)");
    expect(trailEntry("/callback-request?event=contact_login").text).toBe("Tapped View contact while logged out");
  });

  it("decodes the login-nudge card's shown/logged-in/dismissed events", () => {
    expect(trailEntry("/login-nudge?event=shown&surface=web_prompt")).toEqual({
      text: "Login nudge shown (card)",
      isError: false,
    });
    expect(trailEntry("/login-nudge?event=login&surface=web_prompt")).toEqual({
      text: "Login nudge — logged in (card)",
      isError: false,
    });
    expect(trailEntry("/login-nudge?event=dismissed&surface=web_prompt")).toEqual({
      text: "Login nudge — dismissed (card)",
      isError: false,
    });
  });

  it("decodes Google One Tap's shown/logged-in/dismissed events", () => {
    expect(trailEntry("/login-nudge?event=shown&surface=one_tap")).toEqual({
      text: "Login nudge shown (One Tap)",
      isError: false,
    });
    expect(trailEntry("/login-nudge?event=login&surface=one_tap")).toEqual({
      text: "Login nudge — logged in (One Tap)",
      isError: false,
    });
    expect(trailEntry("/login-nudge?event=dismissed&surface=one_tap")).toEqual({
      text: "Login nudge — dismissed (One Tap)",
      isError: false,
    });
  });

  it("labels homepage choice taps, which are not pages to open", () => {
    expect(trailEntry("/home-intent/rent")).toEqual({ text: "Homepage choice — tapped Rent", isError: false });
    expect(trailEntryHref("/home-intent/rent", null)).toBeNull();
  });

  it("labels web get-the-app taps and dismissals", () => {
    expect(trailEntry("/get-app?event=click&placement=strip&to=listing%2Fabc").text).toBe(
      "Get app — tapped Open app (bottom bar) → listing/abc",
    );
    expect(trailEntry("/get-app?event=click&placement=post_success&to=my-listings").text).toBe(
      "Get app — tapped Open app (ad-posted screen) → my-listings",
    );
    expect(trailEntry("/get-app?event=dismiss&placement=strip").text).toBe("Get app — dismissed (bottom bar)");
    expect(trailEntry("/get-app?event=click&placement=footer").text).toBe("Get app — tapped Google Play (footer)");
    expect(trailEntry("/get-app?event=click&placement=header").text).toBe("Get app — tapped Google Play (header)");
    expect(trailEntry("/get-app?event=click&placement=header_mobile").text).toBe(
      "Get app — tapped Google Play (phone header icon)",
    );
    expect(trailEntry("/get-app?event=click&placement=post_success").text).toBe(
      "Get app — tapped Google Play (ad-posted screen)",
    );
    expect(trailEntry("/get-app?event=click&placement=contact&to=messages%2Fabc").text).toBe(
      "Get app — tapped Open app (message thread) → messages/abc",
    );
    expect(trailEntry("/get-app?event=click&placement=saved_search&to=%2F").text).toBe(
      "Get app — tapped Open app (saved search) → /",
    );
  });

  it("labels the app's first launch by its Play install referrer", () => {
    expect(trailEntry("/app-install?source=bhavano_web&medium=qr&campaign=post_success").text).toBe(
      "App installed — from QR code (post_success)",
    );
    expect(trailEntry("/app-install?source=bhavano_web&medium=open_in_app_strip&campaign=listing").text).toBe(
      "App installed — from website bottom bar (listing)",
    );
    expect(trailEntry("/app-install?source=google-play&medium=organic").text).toBe(
      "App installed — Play Store search/browse",
    );
    expect(trailEntry("/app-install").text).toBe("App installed — source unknown");
  });
});

describe("trailEntryHref", () => {
  it("links an ordinary path to the live site", () => {
    expect(trailEntryHref("/post/preview")).toBe("https://www.bhavano.com/post/preview");
    expect(trailEntryHref("/")).toBe("https://www.bhavano.com/");
  });

  it("has no link for a boost-recovery, error, or login-nudge marker — none are real pages", () => {
    expect(trailEntryHref("/post/boost-recovery?event=shown&trigger=idle")).toBeNull();
    expect(trailEntryHref("/post/error?stage=checkout")).toBeNull();
    expect(trailEntryHref("/post/fee-only-nudge?event=shown&trigger=back")).toBeNull();
    expect(trailEntryHref("/login-nudge?event=shown&surface=one_tap")).toBeNull();
    expect(trailEntryHref("/get-app?event=click&placement=strip")).toBeNull();
    expect(trailEntryHref("/app-install?source=google-play&medium=organic")).toBeNull();
  });
});

describe("trailEntry — the Featured prompt", () => {
  it("reads as shown / clicked / dismissed with where it appeared", () => {
    expect(trailEntry("/post/action?screen=preview&event=pay_fee_only")).toEqual({ text: "Preview \u2014 tapped Post for the fee only", isError: false });
    expect(trailEntry("/post/action?screen=upsell&event=shown&surface=my_listings")).toEqual({ text: "Featured prompt \u2014 shown (My listings)", isError: false });
    expect(trailEntry("/post/action?screen=upsell&event=clicked&surface=listing_page")).toEqual({ text: "Featured prompt \u2014 tapped Make it Featured (their listing page)", isError: false });
    expect(trailEntry("/post/action?screen=upsell&event=dismissed&surface=my_listings")).toEqual({ text: "Featured prompt \u2014 dismissed (Not now) (My listings)", isError: false });
  });
});

describe("trailEntry — an owner sharing their ad", () => {
  it("reads the channel and which page it was tapped on", () => {
    expect(trailEntry("/post/action?screen=share&event=share_whatsapp&surface=listing_page")).toEqual({ text: "Owner share \u2014 shared on WhatsApp (their listing page)", isError: false });
    expect(trailEntry("/post/action?screen=share&event=share_facebook&surface=my_listings")).toEqual({ text: "Owner share \u2014 shared on Facebook (My listings)", isError: false });
  });
});

describe("trailEntry — the slots-full notice", () => {
  it("reads where it was shown and which way the owner went", () => {
    expect(trailEntry("/post/action?screen=slotcap&event=shown&surface=category")).toEqual({ text: "Slots full — notice shown (before filling in the form)", isError: false });
    expect(trailEntry("/post/action?screen=slotcap&event=shown&surface=review")).toEqual({ text: "Slots full — notice shown (on Publish)", isError: true });
    expect(trailEntry("/post/action?screen=slotcap&event=clicked&surface=review_pack")).toEqual({ text: "Slots full — tapped Seller pack (on Publish)", isError: false });
    expect(trailEntry("/post/action?screen=slotcap&event=clicked&surface=category_pro")).toEqual({ text: "Slots full — tapped Agent Pro (before filling in the form)", isError: false });
    expect(trailEntry("/post/action?screen=slotcap&event=clicked&surface=review_manage")).toEqual({ text: "Slots full — tapped Close an ad (on Publish)", isError: false });
    expect(trailEntry("/post/action?screen=slotcap&event=check_again&surface=review")).toEqual({ text: "Slots full — tapped \"I closed one, try again\"", isError: false });
  });
});

describe("trailEntry — the interested list", () => {
  it("reads unlocking a number and the Featured link", () => {
    expect(trailEntry("/post/action?screen=upsell&event=unlock_tapped&surface=interest_contact")).toEqual({ text: "Interested list \u2014 tapped Unlock contact", isError: false });
    expect(trailEntry("/post/action?screen=upsell&event=clicked&surface=interest_contact")).toEqual({ text: "Interested list \u2014 tapped Make it Featured", isError: false });
  });
});

describe("trailEntry — /post/action clicks", () => {
  it("reads a Featured upgrade from My listings, outside the post flow", () => {
    expect(trailEntry("/post/action?screen=boost&event=opened")).toEqual({ text: "Featured upgrade — opened the Featured screen", isError: false });
    expect(trailEntry("/post/action?screen=boost&event=pay_tapped&days=30")).toEqual({ text: "Featured upgrade — tapped Pay (30 days)", isError: false });
    expect(trailEntry("/post/action?screen=boost&event=paid&days=30")).toEqual({ text: "Featured upgrade — paid (30 days)", isError: false });
    expect(trailEntry("/post/action?screen=boost&event=closed")).toEqual({ text: "Featured upgrade — closed it without buying", isError: false });
  });

  it("reads a Featured-offer click as a sentence", () => {
    expect(trailEntry("/post/action?screen=offer&event=pay_tapped&days=15")).toEqual({
      text: "Featured offer \u2014 tapped Pay (15 days)",
      isError: false,
    });
    expect(trailEntry("/post/action?screen=offer&event=skipped")).toEqual({
      text: "Featured offer \u2014 tapped No thanks",
      isError: false,
    });
    expect(trailEntry("/post/action?screen=offer&event=cancelled")).toEqual({
      text: "Featured offer \u2014 closed the payment window",
      isError: false,
    });
  });

  it("reads a live-screen click, and flags a checkout error", () => {
    expect(trailEntry("/post/action?screen=live&event=share_facebook")).toEqual({
      text: "Ad live \u2014 shared on Facebook",
      isError: false,
    });
    expect(trailEntry("/post/action?screen=offer&event=error").isError).toBe(true);
  });

  it("shows an unknown event as-is and has no link for the marker", () => {
    expect(trailEntry("/post/action?screen=live&event=something_new").text).toBe("Ad live \u2014 something_new");
    expect(trailEntryHref("/post/action?screen=live&event=view_ad")).toBeNull();
  });
});

describe("trailEntry: /post/field events", () => {
  it("names first-screen taps and exits", () => {
    expect(trailEntry("/post/field?event=start_tap&field=category%3Amulti_family&ms=3100").text).toBe("First screen \u2014 tapped Multi family (after 3s)");
    expect(trailEntry("/post/field?event=start_exit&ms=9000").text).toBe("First screen \u2014 left, nothing tapped (after 9s)");
    expect(trailEntry("/post/field?event=start_exit&field=intent%3Arent&ms=9000").text).toBe("First screen \u2014 left, last tapped Rent (after 9s)");
  });

  it("reads a blocked Preview with the field and how many were left", () => {
    expect(trailEntry("/post/field?event=preview_blocked&field=attr%3AcarpetAreaSqft&category=apartment&left=3")).toEqual({
      text: "Details — tapped Preview, blocked by carpetAreaSqft (3 left)",
      isError: true,
    });
  });

  it("reads first touch and leaving, and has no page to link to", () => {
    expect(trailEntry("/post/field?event=first_touch&field=location&ms=4200").text).toContain("started filling in (location, after 4s)");
    expect(trailEntry("/post/field?event=details_exit&field=photos&ms=61000").text).toContain("last touched photos after 61s");
    expect(trailEntryHref("/post/field?event=first_touch")).toBeNull();
  });

  it("reads how the map pin was set, and how much was left on leaving", () => {
    expect(trailEntry("/post/field?event=pin_set&field=search&ms=21400")).toEqual({
      text: "Details — set the map pin from search (after 21s)",
      isError: false,
    });
    expect(trailEntry("/post/field?event=pin_set&field=tap").text).toBe("Details — set the map pin by tapping the map");
    expect(trailEntry("/post/field?event=details_exit&field=location&ms=39000&left=9").text).toContain(
      "last touched location after 39s (9 left)",
    );
  });
});

describe("trailEntry: the guided questions", () => {
  it("reads each step of the conversation", () => {
    expect(trailEntry("/post/field?event=question_done&field=rooms&ms=6200&left=7").text).toBe("Guided \u2014 answered rooms (6s), 7 left");
    expect(trailEntry("/post/field?event=question_skipped&field=photos").text).toBe("Guided \u2014 skipped photos");
    expect(trailEntry("/post/field?event=question_back&field=price").text).toBe("Guided \u2014 went back to price");
    expect(trailEntry("/post/field?event=switched_to_form&field=location").text).toBe("Guided \u2014 switched to the full form at location");
  });
});

describe("trailEntry: the post form's exit question and the Finish your ad prompt", () => {
  it("reads the exit question's events", () => {
    expect(trailEntry("/post/exit-reason?event=shown&trigger=idle").text).toBe("Exit question shown (a minute idle)");
    expect(trailEntry("/post/exit-reason?event=shown&trigger=leave").text).toBe("Exit question shown (heading to leave)");
    expect(trailEntry("/post/exit-reason?event=answered&reason=location").text).toBe("Exit question — the location / map");
    expect(trailEntry("/post/exit-reason?event=answered&reason=photos").text).toBe("Exit question — photos");
    expect(trailEntry("/post/exit-reason?event=dismissed").text).toBe("Exit question — closed without answering");
    expect(trailEntry("/post/exit-reason?event=post_for_me").text).toBe("Exit question — tapped Let us post it for you");
  });

  it("reads the Finish your ad prompt's events", () => {
    expect(trailEntry("/post/finish-prompt?event=shown").text).toBe('"Finish your ad" prompt — shown');
    expect(trailEntry("/post/finish-prompt?event=clicked").text).toBe('"Finish your ad" prompt — tapped Finish it');
    expect(trailEntry("/post/finish-prompt?event=dismissed").text).toBe('"Finish your ad" prompt — hidden');
  });

  it("gives neither a link, since they aren't real pages", () => {
    expect(trailEntryHref("/post/exit-reason?event=shown&trigger=idle")).toBeNull();
    expect(trailEntryHref("/post/finish-prompt?event=shown")).toBeNull();
  });
});

describe("paths on the US admin", () => {
  it("link to and read as the US site, where India's stay as they are", () => {
    expect(trailEntryHref("/premium", null, "us")).toBe("https://www.bhavano.com/us/premium");
    expect(trailEntryHref("/", null, "us")).toBe("https://www.bhavano.com/us");
    expect(trailEntryHref("/austin-tx/rent-lease/apartment", "bedrooms=2", "us")).toBe(
      "https://www.bhavano.com/us/austin-tx/rent-lease/apartment?bedrooms=2",
    );
    expect(trailEntryHref("/premium")).toBe("https://www.bhavano.com/premium");
    expect(publicPath("/help", "us")).toBe("/us/help");
    expect(publicPath("/help")).toBe("/help");
  });

  it("writes a page with the prefix and leaves an event's words alone", () => {
    expect(trailText({ path: "/austin-tx" }, "us")).toBe("/us/austin-tx");
    expect(trailText({ path: "/austin-tx" })).toBe("/austin-tx");
    const event = { path: "/post/error" };
    expect(trailText(event, "us")).toBe(trailText(event));
    expect(trailEntryHref(event.path, null, "us")).toBeNull();
  });
});


describe("trailKind: who caused an entry", () => {
  const kind = (path: string, query?: string) => trailKind({ path, query });

  it("separates pages opened from taps, prompts and problems", () => {
    expect(kind("/my-listings")).toBe("page");
    expect(kind("/bengaluru/buy", "bedrooms=2")).toBe("page");
    expect(kind("/post/details?from=footer")).toBe("page");
    expect(kind("/post/action?screen=offer&event=pay_tapped&days=15")).toBe("action");
    expect(kind("/login-nudge?event=dismissed&surface=one_tap")).toBe("action");
    expect(kind("/post/success/share-whatsapp")).toBe("action");
    expect(kind("/login-nudge?event=shown&surface=one_tap")).toBe("shown");
    expect(kind("/post/fee-only-nudge?event=shown&trigger=back")).toBe("shown");
    expect(kind("/post/login-required?step=review")).toBe("shown");
    expect(kind("/post/error?stage=publish&reason=x")).toBe("problem");
    expect(kind("/post/field?event=preview_blocked&field=photos&left=2")).toBe("problem");
  });

  it("marks what our server wrote, and staff's publish apart from the seller's", () => {
    expect(kind("/post/success", "by=seller")).toBe("action");
    expect(kind("/post/success", "by=payment")).toBe("system");
    expect(kind("/post/success")).toBe("system");
    expect(kind("/post/success", "by=staff")).toBe("staff");
    expect(kind("/requirement/success")).toBe("system");
    expect(kind("/app-install?source=google-play&medium=organic")).toBe("system");
  });
});

describe("an ad going live", () => {
  const text = (query?: string) => trailText({ path: "/post/success", query });

  it("says who published it, and says so when that was never recorded", () => {
    expect(text("by=seller")).toBe("Ad went live — the seller posted it");
    expect(text("by=payment")).toBe("Ad went live — payment received");
    expect(text("by=schedule")).toBe("Ad went live — at its scheduled time");
    expect(text("by=staff")).toBe("Ad went live — published by staff");
    expect(text()).toBe("Ad went live (who published it wasn't recorded)");
  });

  it("is not a page anyone can open", () => {
    expect(trailEntryHref("/post/success", "by=staff")).toBeNull();
    expect(trailEntryHref("/requirement/success")).toBeNull();
  });
});

describe("trailPageName", () => {
  it("names the pages staff see most", () => {
    expect(trailPageName("/")).toBe("Home");
    expect(trailPageName("/my-listings/abc/edit")).toBe("Edit an ad");
    expect(trailPageName("/bengaluru/buy/apartment")).toBe("Search results");
    expect(trailPageName("/bengaluru/hsr-layout/buy/apartment/2-bhk-cmrkwg8gk00004qquau1sbbim")).toBe("Listing");
  });

  it("leaves unknown pages, form steps and events to their own text", () => {
    expect(trailPageName("/bengaluru")).toBeNull();
    expect(trailPageName("/post/details?from=footer")).toBeNull();
    expect(trailPageName("/login-nudge?event=shown&surface=one_tap")).toBeNull();
  });
});

describe("refused photos", () => {
  it("says why a photo was unreadable, and still reads events from before causes were recorded", () => {
    const text = (path: string) => trailEntry(`/post/field?event=${path}`).text;
    expect(text("photo_rejected&field=unreadable")).toBe("Photo refused (unreadable)");
    expect(text("photo_rejected&field=unreadable%3Aread_NotReadableError")).toBe(
      "Photo refused (unreadable: the browser could not read the file, NotReadableError)",
    );
    expect(text("photo_files_used&field=worked")).toContain("worked");
    expect(trailEntry("/post/field?event=photo_files_used&field=failed").isError).toBe(true);
  });
});
