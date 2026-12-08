# Traffic and paid subscriptions: analysis and 90-day plan (2026-12-05)

## Status: proposal. Action 1 (renewal reminders: results, email, after-expiry message) deployed to India 2026-12-05, WhatsApp not built; nothing else changed

The figures below are from before that deploy.

Follows [`growth-and-monetization-analysis-2026-10.md`](growth-and-monetization-analysis-2026-10.md). India only.

Sources, all read on 2026-12-05: production database (read-only), Google Ads (`ads_campaign_value_30d.py`, last 30 days),
the live `/premium` page and the notes in this folder. Semrush was not available (no API units), so keyword positions come from
[`semrush-snapshot-2026-11.md`](semrush-snapshot-2026-11.md) (17 Nov). Meta Ads Manager and Search Console were not opened.

## 1. Where it stands

| Measure | Now | Before |
|---|---|---|
| Revenue per month (rupee payments) | Nov ₹18,467 | Sept ₹2,575; Oct ₹13,851 |
| Google Ads spend, last 30 days | ₹51,014 (453 conversions) | about ₹80K in Oct |
| Revenue as a share of ad spend | about 36% | about 15% in Oct |
| Sign-ups, week of 30 Nov | 206, of which 173 (84%) from Google Ads | |
| Google organic visits per week (JS-confirmed) | about 200 | 72 in the week of 2 Nov |
| Interests recorded, week of 30 Nov | 112 | 45 in the week of 2 Nov |
| Active paid subscriptions | **1** (Agent Pro) | |

Progress is real: less spend, more revenue. Almost all of it is one-off Featured purchases. Subscriptions are close to zero.

## 2. Findings

### Money
1. **Featured is almost never bought twice.** Of 108 ads whose paid Featured period has ended, **1** bought again. In 30 days the app sent
   91 expiry reminders and about 890 Feature promotion/follow-up messages in-app; **no payment is tagged to the expiry reminder** or any
   other message (tags seen: `post_success` 37 paid, `my_listings` 3, untagged 20).
2. **The sale happens at posting or not at all.** 101 of 108 Featured purchases were made within an hour of posting.
3. **Featured share of new property ads fell** from 12% (Oct) to 7.5% (Nov) after the 50% code `BHAVANO-OCT` ended on 30 Oct.
   The average price rose, so revenue per posted property ad stayed about flat (roughly ₹30). Do not simply bring the discount back.
4. **PG, coworking and storage ads buy Featured far more often:** 12 of 44 (27%) in Nov. Small sample, but it supports an operator plan.
5. **The subscription products do not match a need.** 95% of posters have posted once (1,180 of 1,248), so slot packs and Agent Pro (which
   sell more slots) rarely apply. Live prices: Seller pack ₹500, Agent Pro ₹1,000, Bhavano Plus ₹200 a month. Plus offers a badge, inbox
   priority and early alerts. Web subscriptions are prepaid and do not auto-renew.
6. **Contact credits cannot sell yet:** 5 free reveals per account, so few people reach the paywall.

### Value delivered to owners
7. Ads posted 7 to 37 days ago:

   | | Ads | Average views | Got an interest | Got a contact reveal |
   |---|---|---|---|---|
   | Not Featured | 399 | 9.2 | 20% | 15% |
   | Featured | 41 | 15.2 | 78% | 39% |

   Owners who pay may post better ads, so this is not proof of cause. It is still the strongest sales evidence available.
8. **Owners rarely act on leads:** since 21 Nov, an owner opened the seeker's number on 13 of 193 interests (7%).

### Traffic and inventory
9. **Stale inventory:** 1,831 live ads, of which **1,307 (71%) are past their 30 days** (ads stay up until closed) and 522 (29%) are
   unclaimed imports. Only 14 ads have ever been claimed.
10. **Paid visitors:** 4,099 sessions in 30 days, 1,129 (28%) reached `/post`, 389 (9.5%) created an ad.
11. **Sharing barely happens:** 470 sessions reached "posted", 14 tapped WhatsApp share. Share links still brought about 190 visits.
12. **Facebook referrals (about 1,900 visits, none signed in)** are probably link crawlers; do not count them as audience.

### Ads
13. Conversion value against cost, 30 days:

    | Campaign | Cost | Purchase value | Return |
    |---|---|---|---|
    | Metro-Rent Out | ₹22,836 | ₹5,903 | 26% |
    | Metro-Sell | ₹9,499 | ₹1,547 | 16% |
    | Other-Metro-Rent Out | ₹6,427 | ₹3,421 | 53% |
    | Other-Metro-Sell | ₹4,908 | ₹1,598 | 33% |
    | Metro-Lease | ₹3,297 | ₹2,146 | 65% |
    | Metro-Seeker Intent | ₹1,968 | ₹0 | 0% (1 conversion) |
    | Metro-Generic | ₹1,618 | ₹0 | 0% |

    Purchases were only added to these campaigns' goals on 28 Oct, so treat small differences with care.
14. **Metro-Seeker Intent is ENABLED**, although the notes record it as paused on 10 Nov. Confirm that is intended.
15. Search impression share is 10 to 32%, lost mostly to ad rank (53 to 89%), not budget.

## 3. Plan

### Phase 1: weeks 1 to 3, sell more to people already here
| # | Action | Why | Measure |
|---|---|---|---|
| 1 | **Fix renewal.** Checked 2026-12-05: reminders are in-app only and 90% go unread ([measured result](featured-expiry-reminder.md)). Add email and WhatsApp, show the ad's results, and message once after it ends. | 1 of 109 renew; 0 of 72 reminded ads started checkout | Renewal rate; target 15% (ambitious) |
| 2 | **Proof in the post-ad offer and My listings:** "Featured ads got more enquiries", with honest wording, and per-ad numbers ("9 views, 0 enquiries"). | Findings 2, 7 | Featured share of property ads, 7.5% to 12% |
| 3 | **Second-chance offer** on day 2 to 3 for ads with views but no enquiry, with a time-limited code for that owner only. | Only 7 of 108 buy after the first hour | Purchases outside `post_success` |
| 4 | **Ads:** pause Metro-Seeker and Metro-Generic; move about ₹3 to 5K toward Lease and Other-Metro Rent Out in steps of 15 to 20%. | Finding 13 | Return, 29% to 45% |

### Phase 2: weeks 3 to 8, recurring revenue
6. **"Featured Monthly" auto-renewing subscription** (Razorpay Subscriptions; Apple already supports renewal), priced below a one-off
   30-day Feature. Offer it as the default beside the one-off. This is the shortest path from today's product to a subscription.
7. **Operator plan for PG and coworking**, as in [`pg-coworking-operator-plan-implementation.md`](pg-coworking-operator-plan-implementation.md):
   run the 20-operator pilot first, starting with the operators who already bought Featured.
8. **Brokers:** sell leads (matched requirements and seeker numbers), not slots. Call the posters with 2 or more ads (68).
9. **Do not promote Bhavano Plus** until it has a benefit seekers want. Test 3 free reveals instead of 5 after enquiry volume is steady.

### Phase 3: weeks 1 to 12, traffic that is not bought
10. **Clean stale inventory:** ask owners of ads past 30 days "still available?" by WhatsApp; close the ones confirmed gone; show
    "confirmed on <date>". Better enquiries, fewer dead ends. **SEO impact:** closing ads removes indexed pages, so keep their URLs resolving.
11. **Owner response:** nudge owners with an unopened interest after 24 hours; tell seekers when an owner is responsive. Target 7% to 30%.
12. **SEO:** push locality pages that rank 11 to 30 (list in the Semrush snapshot) with real area content and internal links; keep
    checking Search Console. Organic is the fastest growing free channel.
13. **Sharing:** make WhatsApp share the main action on the success screen after the Feature choice, and send a share link on day 2.
14. **Claim campaign** for the 522 unclaimed imports, PG and coworking first.
15. **Backlinks and answers:** continue [`backlink-action-kit.md`](backlink-action-kit.md) (ten outreach messages a week, Quora).
16. **App:** only 181 users have push. Keep the Android prompts at high-intent moments.

## 4. 90-day targets (estimates, not forecasts)
| Measure | Now | Target |
|---|---|---|
| Revenue per month | ₹18.5K | ₹40K |
| of which recurring | under ₹1K | ₹12K (about 25 subscribers) |
| Ad spend per month | ₹51K | ₹45 to 50K |
| Featured renewal | 1% | 15% |
| Featured share of new property ads | 7.5% | 12% |
| Non-paid share of sign-ups | about 16% | 30% |
| Owner opens an interested seeker's number | 7% | 30% |

## 5. Check weekly
Revenue by purpose and by `Payment.source`; renewals; active subscriptions; cost per paying user; enquiries per live ad; sign-ups by
source.

## 6. Noticed on the way
- The site footer and meta copy still say **"Verified listings"** (`apps/web/src/lib/marketCopy.ts`), although "verified" was removed from
  the ads. Changing it affects SEO copy, so decide before editing.
- Unfinished Feature checkouts look like a small leak: in 30 days only 5 users started one and never paid for anything.
