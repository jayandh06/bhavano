# Backlink action kit (2026-12-05)

Follows [`blog-outreach-list.md`](blog-outreach-list.md) (baseline and gap list) and
[`ai-visibility-backlinks-and-articles.md`](ai-visibility-backlinks-and-articles.md) (channels). This is the
copy-and-send material. The order of work, pitches and target are for India; the profile copy covers India and the US.

## Where things stand
- **Latest data is 2026-10-25:** Authority Score 9, 115 referring domains, almost all junk. The Semrush account had no
  API units on 2026-12-05, so nothing newer was pulled. Free substitute: Search Console → Links → "Top linking sites".
- **Built already:** blog guides, six calculators at `/tools`, `llms.txt`, IndexNow, and `sameAs` links in the
  Organization data (Facebook, Instagram, LinkedIn, Play Store, App Store).
- **Not known:** whether any of the outreach in the earlier docs was sent. Nothing in the repo records it.

## Search Console and Bing (2026-12-05)
- **Search Console → Links (property `bhavano.com`):** 14 external links. Top linking sites: chrome-stats.com 11,
  google.com 2, crunchbase.com 1. Linked pages: the home page 8, `/privacy` 6. This is the better baseline than the
  Semrush count of 115 junk domains; use it for the monthly check.
- **Crunchbase already links to the site,** so check for an existing profile before creating one.
- **Bing Webmaster Tools:** `https://www.bhavano.com/` imported from Search Console, which gave Bing view-only
  access to Search Console (remove it from the Google account's connected apps). Reports take up to 48 hours; the
  Sitemaps page was empty after the import, so both `https://www.bhavano.com/sitemap.xml` and
  `https://www.bhavano.com/us/sitemap.xml` were submitted by hand (both Processing). Check Backlinks and Sitemaps
  again after 2026-12-07.

### Check on 2026-12-21
- **Search Console → Links (`bhavano.com`):** 25 external links, up from 14. Linking sites shown: apple.com 13,
  chrome-stats.com 6, google.com 5, crunchbase.com 1. The new one is the App Store listing; no outreach link shows yet.
- **Outreach pages:** none of the contacted pages links to bhavano.com (Careers360 blocked the check).
- **Replies:** not checked. Chrome was signed in to another Zoho account, not info@bhavano.com. For the same reason the
  batch approved for 2026-12-12 (rows 21 to 30) could not be confirmed as sent or unsent.
- **Semrush:** still no API units.

## Company profiles (task 3)
Checked 2026-12-05:
| Site | State |
|---|---|
| Crunchbase | **Exists:** `https://www.crunchbase.com/organization/bhavano`. Now names India and the US. |
| Wellfound | **Created 2026-12-05:** `https://wellfound.com/company/bhavano`, with the pitch and description naming India and the US |
| AlternativeTo | **Submitted 2026-12-05** to the free queue (paid review declined); not reviewed. Alternatives: Craigslist, HotPads; the page also shows Zillow |
| Product Hunt | Account `@bhavano` (profile saved 2026-12-05 under a person's name); email verified. **Scheduled for 2026-12-08** (seen on the pre-launch dashboard on 2026-12-05): https://www.producthunt.com/posts/new/K5WXFGCHIWI7SZSVPWH7JNNQ6BLT4OW2ID Launch draft below |
| Tracxn | **Exists** (covered by Tracxn itself): Karur, unfunded, `www.bhavano.com`. Long description names India and the US (applied by 2026-12-06); short description edit to add "in India and the US" submitted 2026-12-06, under review. Claimed automatically for the signed-in account |

Crunchbase **updated on 2026-12-05** (short description and "About the Company", both checked on the public
page). The legal name there still reads "Finfolia technologies LLP" with a lowercase t.

Text to use (US and India):
- **Short, up to 60 characters:** Rent, buy and sell property in India and the US
- **One line:** the shared one line under "Profile copy"
- **Description:** the shared longer paragraph under "Profile copy"
- **Website:** `https://www.bhavano.com`. Location: Karur, Tamil Nadu, India (as on Crunchbase and LinkedIn)

The Wellfound page came with a recruiter (hiring) account; no job was posted. Not checked while signed out. Still
empty there: image, social links, company type, funding.

Tracxn applies edits after its team's review (Claim Profile → "View Data / Request Edits"). Both descriptions are
with the India and US wording **submitted on 2026-12-05**; Tracxn replies by email. Its public page
address is not known yet, so it is not in `SAME_AS`; do not use the signed-in `platform.tracxn.com` address.

Emails in info@bhavano.com (read 2026-12-05): Tracxn **approved the profile claim** and acknowledged the edit request
(#1158796), still under its review. AlternativeTo sent "Confirm your e-mail": the account is not fully active until that
link is clicked, which is left to the account owner. The owner reported confirming it on 2026-12-05; the submission is still to be reviewed.

AlternativeTo (checked 2026-12-05): its FAQ declines services targeted at particular nations (exceptions: the whole US
or whole Europe), so Bhavano is borderline. Its form says most of the free queue will not be looked at for a very long
time; review within days needs a one-time fee.

Until reviewed, `https://alternativeto.net/software/bhavano/` is visible only to the submitting account, so it is not in
`SAME_AS`. Status: "My submissions" in the AlternativeTo profile menu.

Product Hunt is a one-time launch with a date and images, so plan it rather than filing it as a profile.

`SAME_AS`: the Crunchbase and Wellfound URLs came in with pull request #160 (merged 2026-12-05) and are live in the
bhavano.com Organization JSON-LD (checked 2026-12-06). Add other profile URLs the same way.

### Product Hunt launch (scheduled for 2026-12-08)
Decided 2026-12-05: keep the date, with the US still empty. Before the day: replace the logo
avatar; on the day, someone answers comments; ask for feedback, never upvotes.
Saved on Product Hunt with the text below, tag Home, pricing "Free Options", role maker, and 5 links filled from the
site. Launch time 2026-12-08 12:01 AM PST (1:31 PM IST). The gallery now holds three Play screenshots (Bengaluru listings)
in place of the India-only share banner.
- **Name:** Bhavano
- **Tagline (60):** Rent, buy and sell property in India and the US
- **Description:** Browse homes, land and commercial space in India and the US without logging in. Message the owners and agents who post them, or add your own listing.
- **Links:** `https://www.bhavano.com`, Google Play, App Store
- **Topics:** Real estate, Marketplace (pick the closest the form offers)
- **Images:** app icon, and the public Play screenshots; US screenshots would be better for a US-heavy audience
- **First comment:**
  > Hi, I work on Bhavano. It is a property classifieds marketplace for India and the United States. You can browse
  > without logging in and message whoever posted a listing. There is currently no fee to publish; free accounts have
  > a limit on active listings. I would like to hear what is missing or confusing, especially from anyone who has
  > searched for a place recently.
- **Not yet (checked 2026-12-05):** the US site shows no listings (`https://www.bhavano.com/us`, and the US API
  returns a total of 0). Product Hunt visitors are largely outside India, so hold the launch until the US has listings.
- **Account rules (Product Hunt help, 2026-12-05):** company or brand accounts cannot post, vote or comment, so the
  account needs a person's full name and photo. A new account waits a week before posting (subscribing to their
  newsletter lifts the wait). See https://help.producthunt.com/en/articles/771527-personal-account-vs-company-account
- **Before posting:** check US listings are worth showing, pick a day when someone can answer comments, and do not
  ask anyone for upvotes.

### App directories (task 4)
AppBrain (2026-12-05): `www.appbrain.com` timed out from the browser and from a direct request, and a web search found
no page for `com.finfolia.bhavano`. Not checked; try again later. WebCatalog: was not listed; submission is free, needs a sign-in, then the app's name and URL,
and is reviewed (https://webcatalog.io/en/developers/app-listing).
**Submitted 2026-12-05** (organization Finfolia Technologies LLP, developer Bhavano, app URL `https://www.bhavano.com`);
waiting for their review, with updates by email.

### More profiles (2026-12-06)
- **SaaSHub:** not listed yet. Its submit page asks that a person submit, not an automated agent, so the owner submits at
  https://www.saashub.com/services/submit (register first). Needs: website `https://www.bhavano.com`, categories (Real
  Estate, Property Management or Classifieds, whatever the form offers) and competitors (99acres, MagicBricks, NoBroker,
  Housing.com, Zillow). Text: the shared one line and longer paragraph under "Profile copy". A listing is reviewed first.
- **BetaList:** its submission flow ends with choosing a plan and paying before anything is published, so it is the
  owner's call. Its criteria accept launched products that have had little exposure.
- **F6S:** needs an account (Google or email sign-in) before a company profile can be made. Not created yet.
- **Startup India:** sign-in now goes through a government registration portal. Lowest priority.
- **Medium:** the deposit guide is republished through Medium's import, which sets the canonical link to the original.
  The Medium account is `@bhavano`. Its "Originally published" date shows October 2026.

### Quora drafts (2026-12-06)
All three **posted 2026-12-06** (user approved each); links in the Log. Quora links are `nofollow`: these are for
reach and referral, not ranking. Disclose where there is a link.

**1. [What is the importance of visiting a PG accommodation before paying the booking amount?](https://www.quora.com/unanswered/What-is-the-importance-of-visiting-a-PG-accommodation-before-paying-the-booking-amount)** (no answers yet)
> Visiting is the only way to check the things that cause most PG regrets, and photos hide all of them:
>
> - **The actual bed.** Photos are often of the best room. Ask to see the exact bed and cupboard you would get.
> - **Bathrooms and water.** How many people share each bathroom, and whether water runs all day.
> - **Food.** If meals are included, eat one there, or at least see the kitchen.
> - **Safety and rules.** Locks, lighting on the stairs, who can enter, and the gate closing time. A 9 pm gate matters if you work late.
> - **The commute.** Walk or ride to your office or college at the time you would really travel.
> - **The people.** Ask a current resident how long they have stayed and what they would change.
>
> Paying a booking amount for a room you have not seen is also how most PG scams work: the place does not exist, or is not the one in the photos. If you truly cannot visit, ask a friend to go, or do a live video call where they walk you to the room, and pay only after that. Either way, get the rent, deposit, notice period and refund terms in writing, and pay by a traceable method.
>
> I work at Bhavano, a property listings site; we keep a fuller checklist here: https://www.bhavano.com/blog/pg-hunting-checklist

**2. [Do you prefer paying a higher monthly rent to avoid a large upfront security deposit?](https://www.quora.com/unanswered/Do-you-prefer-paying-a-higher-monthly-rent-to-avoid-a-large-upfront-security-deposit)** (no answers yet; no link)
> It depends on how long you will stay and what the deposit would otherwise earn, so it is worth doing the sum rather than going by feel.
>
> Take a flat at ₹25,000 a month. A 10-month deposit (still common in Bengaluru) is ₹2.5 lakh locked up. If the owner offers a 3-month deposit for ₹1,500 more a month, you free ₹1.75 lakh and pay ₹18,000 a year extra. At about 7% in a fixed deposit, ₹1.75 lakh earns roughly ₹12,000 a year, so the higher rent costs you more, unless you need that cash for something else (furniture, a loan, an emergency fund).
>
> Two things change the answer:
>
> - **Risk of not getting the deposit back.** A large deposit is money you have to recover from one person when you leave. If the owner seems careless with paperwork, a smaller deposit is worth some extra rent.
> - **How long you stay.** The extra rent adds up every month; the opportunity cost of the deposit is similar every year. For a stay under a year, a smaller deposit usually wins; for several years it usually loses.
>
> Whichever you choose, write the deposit amount, what can be deducted, and when it is returned in the agreement.

**3. [How can you protect yourself from unfair security deposit deductions when renting an apartment?](https://www.quora.com/How-can-you-protect-yourself-from-unfair-security-deposit-deductions-when-renting-an-apartment)** (6 answers)
> Most deposit disputes are won or lost on paperwork done at move-in, long before anyone argues about money. What works, wherever you rent:
>
> 1. **Agree what can be deducted, in writing.** Unpaid rent and bills, and damage beyond normal wear and tear. If the owner wants a fixed painting or cleaning charge, get the amount written in before you sign.
> 2. **Make an inventory and photograph everything on day one.** Every room, fittings, existing marks and stains, with dates. Send the photos to the owner by email or message so there is a timestamped copy on both sides.
> 3. **Pay traceably and keep receipts** for the deposit and every month's rent.
> 4. **Agree when and how the deposit comes back** (on handover, or within a set number of days) and to which account.
> 5. **At move-out, do a joint inspection** against the inventory, take the same photos again, and hand over keys against a written acknowledgement.
> 6. **If deductions look unfair, ask for an itemised list with bills.** A round-figure deduction with no breakdown is hard for an owner to justify. Reply in writing with what you accept and what you do not, and give a date.
>
> If that fails, the route depends on where you are: a legal notice and then the rent authority or court in India, small claims in many US states.
>
> I work at Bhavano, a property listings site; we wrote up the India specifics (caps, receipts, what counts as wear and tear) here: https://www.bhavano.com/blog/security-deposit-for-rent-in-india

## Order of work
| # | Task | Time | Notes |
|---|---|---|---|
| 1 | Website field and description on Facebook, Instagram, LinkedIn, Play Store, App Store | 30 min | Field by field under "Task 1" below |
| 2 | Bing Webmaster Tools: add the site (can import from Search Console) | 15 min | Also shows inbound links, free |
| 3 | Company profiles: Crunchbase, Wellfound, Tracxn, AlternativeTo, Product Hunt | half a day | Add each new profile URL to `SAME_AS` in `apps/web/src/app/layout.tsx` |
| 4 | App and web-app directories: AppBrain, WebCatalog | 1 hour | |
| 5 | Ten outreach messages a week | 2 hours a week | Pitches below |
| 6 | Two or three Reddit or Quora answers a week | 1 hour a week | Answer first, disclose |
| 7 | One new guest article a month | 1 day | New text, not a copy of a blog post |
| 8 | Data story, then a news pitch | 2-3 days | See the caution below |

Target (unchanged): 30 genuine referring domains within six months of 2026-10-25, so by late April 2027.

## Profile copy
Bhavano serves India and the United States. Pages shared by both countries name both; anything aimed at one country
uses that country's words and link.

**Shared one line (company profiles, LinkedIn tagline):**
> Bhavano: property listings to rent, buy and sell in India and the United States.

**Shared longer (LinkedIn About, Facebook, Crunchbase):**
> Bhavano is a property classifieds marketplace in India and the United States, operated by Finfolia Technologies LLP.
> People browse listings without logging in, and message the owners and agents who post them. In India it covers homes,
> plots, PG accommodation, coworking desks, storage and commercial space. In the United States it covers homes, condos,
> townhouses, manufactured homes, multi-family buildings, land, rooms, storage and commercial space.

**Instagram bio:**
> Rent, buy and sell property in India and the US. Browse without login.

**India only:**
> Bhavano is a property marketplace for buying, renting and leasing homes, plots, PG rooms, coworking desks, storage
> and commercial space across India.

**United States only (US spelling, no "PG", "plot" or "lease" wording):**
> Bhavano is a marketplace for renting, buying and selling homes, condos, townhouses, land, rooms, storage and
> commercial space across the United States, listed by owners and agents.

**Links:** shared and India pages use `https://www.bhavano.com`; US pages use `https://www.bhavano.com/us`.

### Task 1: field by field
These are shared by both countries. Website everywhere: `https://www.bhavano.com`. Limits are the platforms' as
last known; the form shows the current one.

| Platform | Field | Text |
|---|---|---|
| Facebook | Bio (about 101 characters) | Bhavano: property listings to rent, buy and sell in India and the United States. |
| Instagram | Bio (150) | Rent, buy and sell property in India and the US. Browse without login. |
| LinkedIn | Tagline (120) | Bhavano: property listings to rent, buy and sell in India and the United States. |
| LinkedIn | About | The shared longer paragraph above |
| Play Store | Short description (80) | Rent, buy and sell property. Message owners and agents directly. |
| Play Store | Full description | The shared longer paragraph, then the existing feature text |
| App Store | Subtitle (30) | Rent, buy and sell property |
| App Store | Promotional text (170) | Browse property without logging in, and message owners and agents directly. |

- Play Store can hold a separate listing per country, so India and US wording can differ there.
- App Store text is set per language, not per country, so keep it neutral. Description and URL changes go out with
  an app version; promotional text can change at any time.

### Task 1: status (2026-12-05)
- **Saved and checked:** Facebook bio, Instagram bio, LinkedIn tagline, and the first paragraph of the LinkedIn
  overview (now "in India and the United States"). The three already had a website link. The rest of the overview
  still lists India categories.
- **Play Store, left unchanged:** the main listing's India terms help India search. Add a separate US listing instead
  of using the Play rows in the table above.
- **App Store, not edited:** needs a sign-in to App Store Connect. The posting fee is currently 0, so the Play
  description's "a platform fee applies" is the wrong one. Corrected text for both stores:
  [`app-store-listing-text.md`](app-store-listing-text.md).
- **Also open:** Facebook "Bhavano App" is a personal profile, not a Page; the LinkedIn banner and Facebook cover
  still say India.

**Pitches below are for India.** For US readers, do not send the India calculators or moving checklist; offer a US
blog article instead.

## Pitches
This week's ten messages and their status: [`outreach-messages.md`](outreach-messages.md).

Replace the parts in `<>`. Send from a real person's address, one at a time.

**Relocation, HR, college and alumni pages**
> Subject: A moving checklist for <their audience>
>
> Hi <name>, your page on <topic> helps people moving to <city>. We wrote a free checklist for the same move:
> https://www.bhavano.com/moving-to-a-new-city. It needs no sign-up. If it is useful to your readers, a link would be
> welcome. I work at Bhavano, which publishes it. <your name>

**Personal finance and home loan blogs**
> Subject: Free rent vs buy calculator for your readers
>
> Hi <name>, I read your article on <topic>. We have a free rent vs buy calculator your readers can use to test their
> own numbers: https://www.bhavano.com/tools/rent-vs-buy-calculator. No sign-up. If it fits the article, feel free to
> link it. I work at Bhavano. <your name>

**Resident associations and tenant communities**
> Hi, we put together a free guide on rental security deposits and how to get them back:
> https://www.bhavano.com/blog/security-deposit-for-rent-in-india. Please share it if it helps your members. I work at
> Bhavano, which publishes it. <your name>

**Guest article**
> Subject: Article idea: <title>
>
> Hi <editor>, I would like to write an original article for <publication>: <title>. It covers <three points>. I work
> at Bhavano, an Indian property marketplace. May I send a draft? <your name>

- iPleaders: its contributor post (about four years old, so confirm first) asks for 1200 to 2000 words and an
  exclusive licence. Do not send an existing blog post there.
- LawBhoomi has a "Write for Us, Real Estate" page. Guidelines not checked.

**Reddit or Quora**

Drafts and their status: [`quora-reddit-answers.md`](quora-reddit-answers.md).
> <Answer the question completely, in your own words.>
> If it helps, there is a longer checklist here: <one guide URL>. Disclosure: I work at Bhavano, which publishes it.

Read each community's rules first; many ban company links.

## Data story: caution
A story on listing counts by city and category is the best chance of a news link, but some listings are bulk imports
(see `outreach-direct-listing-creation.md` and `admin-hide-bulk-imports-filter.md`). Do not describe the totals as
owner-posted or owner-direct. Count listings posted by users separately, and publish only if that set is large enough
to mean something.

## Not worth doing
- Buying links, bulk directory submission, link swaps: Google treats these as spam.
- An embeddable calculator widget as a link scheme: Google counts widely distributed widget links as link spam unless
  they are qualified (`rel="nofollow"`), so build one only for reach.
- Disavowing the junk domains: Google generally ignores such links; consider it only after a manual action.

## Log
| Date | Site or person | Page offered | Result | Link URL |
|---|---|---|---|---|
| 2026-12-05 | BackToIndia (email) | /blog/security-deposit-for-rent-in-india | Sent; waiting |  |
| 2026-12-05 | Expat Focus (email) | /blog/security-deposit-for-rent-in-india | Sent; waiting |  |
| 2026-12-05 | Study Abroad Guide (email) | /blog/pg-hunting-checklist | Sent; waiting |  |
| 2026-12-05 | Bangalore Orbit (email) | /moving-to-a-new-city | Sent; waiting |  |
| 2026-12-05 | Quora (answer) | /blog/verify-property-owner-before-paying-token | Posted; link is `nofollow` | https://www.quora.com/How-can-tenants-in-India-check-that-someone-asking-for-a-rental-advance-really-owns-the-flat/answer/Jayandhan-Rajasundaram-1 |
| 2026-12-05 | Quora (answer) | none (no link) | Posted | https://www.quora.com/What-questions-should-I-ask-a-PG-owner-before-paying-the-deposit/answer/Jayandhan-Rajasundaram-1 |
| 2026-12-05 | Quora (answer) | /blog/security-deposit-for-rent-in-india | Posted; link is `nofollow` | https://www.quora.com/How-can-landlords-and-tenants-avoid-disputes-over-rent-shared-expenses-and-security-deposits-in-India/answer/Jayandhan-Rajasundaram-1 |
| 2026-12-06 | Think Out Loud (contact form) | /tools/rent-vs-buy-calculator | Sent; waiting |  |
| 2026-12-06 | Expat Arrivals (contact form) | /blog/security-deposit-for-rent-in-india | Sent; waiting |  |
| 2026-12-06 | AssureShift (email) | /moving-to-a-new-city | Sent; waiting |  |
| 2026-12-06 | Immihelp (email) | /blog/verify-property-owner-before-paying-token | Sent; waiting |  |
| 2026-12-06 | CollegePune (email) | /blog/pg-hunting-checklist | Sent; waiting |  |
| 2026-12-06 | Nyaaya (email) | /blog/security-deposit-for-rent-in-india | Sent; waiting |  |
| 2026-12-06 | Citizen Matters (email) | guest article idea | Sent; waiting |  |
| 2026-12-06 | Cityfurnish (email) | guest article idea | Sent; waiting |  |
| 2026-12-06 | Careers360 (email) | /blog/pg-hunting-checklist | Sent; waiting |  |
| 2026-12-06 | Expat.com (contact form) | /blog/security-deposit-for-rent-in-india | Sent; waiting |  |
| 2026-12-06 | Belong (email) | /tools/rent-vs-buy-calculator | Sent; waiting |  |
| 2026-12-06 | Medium (import, account @bhavano) | /blog/security-deposit-for-rent-in-india | Published; canonical points to bhavano.com, links are `nofollow` | https://medium.com/@bhavano/security-deposit-for-rent-in-india-how-it-works-and-how-to-get-it-back-5e022443c28b |
| 2026-12-06 | Medium (import, account @bhavano) | /blog/pg-hunting-checklist | Published; canonical points to bhavano.com, links are `nofollow` | https://medium.com/@bhavano/pg-hunting-checklist-what-to-check-before-you-pay-c04eee561d01 |
| 2026-12-06 | Medium (import, account @bhavano) | /blog/verify-property-owner-before-paying-token | Published; canonical points to bhavano.com, links are `nofollow` | https://medium.com/@bhavano/how-to-verify-a-property-owner-before-you-pay-a-token-amount-b13e6656fcd8 |
| 2026-12-06 | Quora (answer) | /blog/pg-hunting-checklist | Posted; link is `nofollow` | https://www.quora.com/What-is-the-importance-of-visiting-a-PG-accommodation-before-paying-the-booking-amount/answer/Jayandhan-Rajasundaram-1 |
| 2026-12-06 | Quora (answer) | none (no link) | Posted | https://www.quora.com/Do-you-prefer-paying-a-higher-monthly-rent-to-avoid-a-large-upfront-security-deposit/answer/Jayandhan-Rajasundaram-1 |
| 2026-12-06 | Quora (answer) | /blog/security-deposit-for-rent-in-india | Posted; link is `nofollow` | https://www.quora.com/How-can-you-protect-yourself-from-unfair-security-deposit-deductions-when-renting-an-apartment/answer/Jayandhan-Rajasundaram-1 |
| 2026-12-06 | LawBhoomi (guest article by email) | /blog/security-deposit-for-rent-in-india | Sent; waiting (they say accepted articles go up within 24 hours) |  |
| 2026-12-10 | Univ. of San Francisco, Off-Campus Living (email) | /us/tools/rent-affordability-calculator, /us/blog/before-you-sign-a-lease | Sent; waiting |  |
| 2026-12-10 | Kansas State, Off-Campus Housing Support (email) | /us/blog/before-you-sign-a-lease | Sent; waiting |  |
| 2026-12-10 | Tufts, Off-Campus Housing (email) | /us/blog/rental-listing-scams-how-to-spot-them | Sent; waiting |  |
| 2026-12-10 | Salisbury Univ., Off-Campus Housing Services (email) | /us/blog/before-you-sign-a-lease | Sent; waiting |  |
| 2026-12-10 | Northwestern, Off-Campus Life (email) | /us/blog/rental-listing-scams-how-to-spot-them | Sent; waiting |  |
| 2026-12-07 | LawBhoomi (reply) | /blog/security-deposit-for-rent-in-india | Declined: they asked $100 for a paid post; article free to place elsewhere |  |
|  |  |  |  |  |
