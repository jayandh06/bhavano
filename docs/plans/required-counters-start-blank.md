# Bedrooms and bathrooms start blank on the posting forms

Status: deployed to India and the US on 2026-12-12 (`sha-a516cc2f`, web, bff and admin, no migration). The apps need a store release. Found while building the guided form
([post-ad-guided-conversation.md](post-ad-guided-conversation.md)).

## The problem

The bedrooms and bathrooms counters started at "0", and "0" passes the checks, because it is a real answer (studio, 1 RK). So the full
form let an apartment through with 0 bedrooms and 0 bathrooms the seller never chose, in India and the US, on the website and in the apps.

## The fix

- **Blank start.** Both fields are now `startsBlank` with no `defaultValue` in `categoryFields.ts` (India) and `usCategoryFields.ts` (US),
  as US parking already was. An untouched one is reported as "Bedrooms is required", like any other missing field. Optional counters
  (balconies, parking, half bathrooms) still start at 0. A test fails if a required number is ever pre-filled.
- **Answering 0.** The down button on a blank `startsBlank` counter now answers with the lowest value, so a studio needs no keyboard
  (website, admin and apps). On the website the empty bedrooms box says "0 for studio" for apartments and condos.
- **Saved drafts.** Drafts are kept for 7 days, and one saved before this change can hold a 0 nobody chose. Such a draft is asked again
  (`withoutUnaskedDefaults`, written for the guided form). Drafts saved since carry `countersAsked`, so a chosen 0 survives a reload.

## What did not change

- **Server checks.** "0" is still accepted, so installed apps that send it untouched keep working. The server cannot tell those from a real
  studio, so ads from old apps can still say 0 until people update.
- **Edits.** A stored 0 stays as it is and passes. Live ads with a wrong 0 were not looked for or changed.
- **Category changes by an admin** start the new category with blank bedrooms, and the admin has to fill them in.

## Rejected

- Refusing "0" in the shared checks: it breaks studios, old apps and edits of existing ads.
- Tracking which fields were touched in each form: more state in three forms for what a blank already says.

## With the guided form

It used to remove the pre-filled zeros itself. It now starts from the same blank counters as the full form, so a 0 chosen in one is kept when
the seller switches to the other.

## Checked

Unit tests for every category and deal in both countries; typecheck and tests for web, server, admin and mobile. In a browser against a
stand-in server (India, desktop and 360 px): both fields start blank and are listed as required, down gives 0, the 0 survives a reload, an
older draft is asked again.

Live on both sites after the deploy: both fields start blank and are listed as required, optional counters are unchanged, and a draft saved by
the previous version had its untouched 0 dropped. No ad was posted.

**Not checked:** the app on a device, the admin form in a browser.

**Found, not fixed:** the India and US websites share one saved draft (`bhavano:post-ad-draft`, same web address), so an ad started on `/us` is
offered on the India form, with its US city. The app already keeps one draft per country.
