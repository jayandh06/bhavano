# US listing fee: $5 per ad

Date: 2026-12-22. Status: **items 1 to 5 live in the US since 2026-12-22 (`sha-b56ad438`, bff and web; no migration), with the fee still at $0.**
The owner approved the Terms and refund wording that day. Checked live: "Free to post", and Preview says "Post ad" with nothing pre-selected. Deployed to India
2026-12-23 (`sha-43ec47df`), where nothing changes: the ₹99 fee, its page wording and the pre-selected Featured stay. Items 6 to 8 are open: do not set the fee before they are done.

> **Fee switched on 2026-12-23, 08:06 UTC, at $10, not $5** (owner, in the US admin), for property and for coworking, PG and storage; furniture stays $0. Where this
> document says $5, read $10. It is live before items 6 and 8 below were done. Checked the same day: the first posting screen says "$10 to post. No
> commission." and that you pay only when you publish. The minimum app version is 1.6.1 on both, the first that can pay the fee on iPhone, so item 7 is
> settled for the forced update. No US owner has saved or paid for an ad yet; the only US payment so far is one $5 Featured, 30 November.
>
> **Open:** (a) App Store Connect, US price: `listingfee.*` to $9.99 (iPhone charges Apple's price, not the admin's), and `publishfeature.*` on sale in the US at
> about the $10 fee plus Featured: $20 / $30 / $40 (property), $15 / $15 / $20 (other). (b) One real paid test on the website, Android and iPhone.

Asked by the owner: a US platform fee comparable to what competitors charge to post.

## The fee

- **$5, once per ad**, for every category the US offers: homes, land, commercial and storage. In admin that is the first two fees; the furniture fee
  stays $0, as the US has no furniture category.
- Paid at Publish, after Preview and sign-in. The ad goes live when the payment is confirmed.
- New ads only. Ads already live and imported listings are not charged.
- One price in all 15 cities, for rent and for sale. Admin has one fee per category group; a fee by city needs new code and is not planned.

$5 matches Craigslist, which charges it for apartment rentals in the Boston, Chicago and New York areas and lists no charge for rentals elsewhere.

| Site | An owner's first listing | Paid |
|---|---|---|
| Craigslist (read directly) | Free outside those three areas | $5 |
| Zillow rentals (secondary sources) | Free | About $9.99 a week for each extra listing; premium $39.99 for up to 90 days |
| Apartments.com (search summary) | Free up to 4 units | Packages for 5 units and up |
| Avail (review site) | Free | $9 per unit a month for extra tools |
| Furnished Finder (search summary) | None found | $199 a year per listing |

## The risk

Most direct competitors take the first listing free, and no US owner has posted yet even at $0. In India, 33% of ads saved at Preview were paid for at
Rs 50 and 23% at Rs 99 (small group, some could still pay): [fee-and-featured-payment-dropoff-2026-12.md](fee-and-featured-payment-dropoff-2026-12.md).
The fee does not pay for advertising: an ad-driven US post costs roughly $60 or more. Its value is showing whether owners will pay, and keeping out junk ads.

## What works already

- The fee setting (US admin, Settings, Plans), checkout in dollars, the hold until paid, and the server's refusal to publish an unpaid ad.
- "Free to post" disappears from the posting page and the landing card when a fee is set.
- Preview's "pay the platform fee only" button, now in the US build but not seen there with a fee.
- Payment reminders at 3, 24 and 72 hours (the second needs a US copy, below).

## What must change first

1. **Refund page.** The US page leaves the platform fee out because there was none. Show India's approved fee wording and move the page date.
2. **US Terms.** They must say that posting an ad can carry a fee and that the ad is not shown until it is paid. Owner approves the wording.
3. **Say the price at the start.** "$5 to post. No commission." on the first posting screen and the landing card, taken from the setting. In India the
   fee first appears at Preview, which reads as a surprise.
4. **Do not pre-select Featured in the US.** Otherwise the first total an owner sees is $25, not $5. India keeps its pre-selection, as the owner asked.
5. **Second payment reminder.** It tells the owner to try UPI and net banking. Add a US copy under `notification-templates/us/email/`: another card.
6. **iPhone prices.** Apple charges its own price, whatever Admin says.
   - `listingfee.property` and `listingfee.other` were created at Rs 49 with Apple's converted US price. Set both to $5.
   - The six `publishfeature.*` products are sold in India only. Add the US at $15 / $25 / $35 (property) and $10 / $10 / $15 (other), or the app falls
     back to two separate purchases.
7. **App versions.** Confirm which versions US users have. iPhone builds before 1.6.1 cannot pay the fee, and builds up to 1.6.0 (25) could not complete
   any US purchase. An owner on one of those would have an ad stuck unpublished. The owner sets the forced-update minimum.
8. **Android.** Make one real US purchase and check that it is reported to Google. This was still unconfirmed on 8 December.

## As built (2026-12-22)

- **Price at the start** (`postingFeeRange`, `postingFeeLabel`): the first screen and the US landing card say "$5 to post" or "Free to post" from the
  setting, for the categories the US offers. If fees differ it gives the range. If fees are set but not collected it says nothing. India's card still
  says only "free", never a fee. The first screen also says "You sign in and pay only when you publish" when there is a fee.
- **Featured** (`preselectFeatured`, off for the US): Preview opens without it, on the website and, from their next build, in the apps. This applies
  at a $0 fee too, so the button reads "Post ad" instead of "Pay $20 and publish".
- **Reminder 2**: US copy of the email, and of the phone notification, which had the same UPI wording. House rule: US emails do not name India or Featured.
- **Refund page and Terms**: dated 22 December 2026. The US refund page uses India's approved fee wording. New in the Terms: "Posting an ad may carry a
  platform fee, a one-time payment for each ad. Where one applies, you see the amount before you pay, and the ad is not shown to others until it is paid."
- **Checked in a browser on a local US site**: at $0 Preview says "Post ad"; at $5 it says "Pay $5 and publish", and with 7 days of Featured $15 plus
  "Post for $5 only". No payment was made.
- **Not built**: the apps do not name the fee before Preview.

## Order

| Step | Who |
|---|---|
| 1. Build items 1 to 5, test with a local fee of $5, deploy to the US with the fee still $0 | Claude |
| 2. Approve the Terms and refund wording | Owner |
| 3. Set the App Store prices (item 6) | Owner, or Claude with the owner's go-ahead |
| 4. Confirm the app versions and one paid test on each app | Owner |
| 5. Post one real ad on the website with the fee at $5, then check payment, publication, receipt and refund | Owner, with Claude checking the server |
| 6. Set both fees to $5 in the US admin. **Always last** | Owner |

The website cannot go first on its own: one setting covers the website and both apps.

## Measuring, and when to stop

There is no US baseline to compare with, so judge the fee on its own numbers: owners who reach Preview, press Pay, and pay.

- After **20 owners** reach Preview: fewer than 5 paid means set it back to $0. India's range is 23% to 33%.
- If fewer than 20 reach Preview in 30 days, the problem is earlier than the fee: look at the first-screen taps in admin, Post funnel.
- Do not publish unpaid ads by hand during the test, and leave automatic release off. Either one hides the result.

**Undo:** set the fees to $0. New ads are free at once. Ads still waiting then need the owner to press Publish again, or staff to publish them.

## Considered instead

- **Free first ad, $5 for each extra active one**, like Zillow. Lower risk while there are no owners, but needs new code, and accounts get 5 free slots today.
- **$5 only in Chicago, Boston and New York.** Closest to Craigslist, but needs a fee by city on the server, the website and both apps.
- **Weekly or monthly charge.** Needs renewals and expiry; listings do not leave the site by date today.

## Not verified

- The current US price of the two `listingfee.*` products, and which app versions US users run.
- The US Terms already warn that a card may add a foreign transaction fee, because the seller is an Indian company. How often US cards refuse or add
  one is unknown.
- Razorpay's charge on a $5 US card payment, and any US sales tax on the fee (ask the accountant).
