# Revenue per visitor: current numbers and ideas (2026-12-21)

## Status: analysis only; nothing changed

India only. Production database read-only (psql through the app host) and Google Ads (read-only script), read 2026-12-21.
Builds on [`traffic-and-paid-subscriptions-plan-2026-12.md`](traffic-and-paid-subscriptions-plan-2026-12.md) and
[`break-even-and-organic-forecast-2026-12.md`](break-even-and-organic-forecast-2026-12.md). "Human visits" are visits with
JavaScript confirmed and not flagged as bots. Revenue is paid, non-zero rupee payments in the week.

## Weekly figures

| Week from | Revenue | Human visits | Revenue per visit | Ad spend | Revenue / spend | New user ads | Revenue per new ad |
|---|---|---|---|---|---|---|---|
| 16 Nov | ₹5,667 | 3,348 | ₹1.69 | ₹14,569 | 39% | 136 | ₹42 |
| 23 Nov | ₹4,051 | 3,025 | ₹1.34 | ₹15,592 | 26% | 134 | ₹30 |
| 30 Nov | ₹4,060 | 3,487 | ₹1.16 | ₹14,729 | 28% | 169 | ₹24 |
| 7 Dec | ₹12,443 | 3,359 | ₹3.70 | ₹17,962 | 69% | 191 | ₹65 |
| 14 Dec | ₹17,689 | 4,230 | ₹4.18 | ₹27,709 | 64% | 264 | ₹67 |

- `listing_publish` payments went from 10 (week of 30 Nov) to 54 and 85, averaging about ₹190 to ₹205. Boost payments fell to 2
  in the week of 14 Dec. The cause of the change was not checked here.
- Ad spend rose by about ₹10,000 in the week of 14 Dec (₹17,962 to ₹27,709); the cause was not checked here.
- Paid human visits were 1,057 (week of 7 Dec) and 1,823 (week of 14 Dec). All revenue divided by paid visits gives at most
  ₹11.8 and ₹9.7 a paid visit, against ₹17.0 and ₹15.2 of spend per paid human visit.

## Other measures

- **Featured bought after the first hour:** 1 a week (28 of 29 in the week of 14 Dec were within an hour of posting).
- **Featured share of user-posted ads:** 11% to 15% in December (29 of 264, 28 of 191); 4% to 12% in November.
- **Repeat Featured:** 1 listing of 199 with a paid boost has bought twice.
- **Active subscriptions:** 2.
- **Owner opened the seeker's number:** 28 of 509 interests in the last 30 days (5.5%), 21 of them within 24 hours; 1 of 263 in the
  30 days before. Interests roughly doubled.
- **Ads 7 to 37 days old that got an interest:** Featured 50 of 65 (77%); not Featured 151 of 602 (25%). Not proof of cause.
- **Featured share by category, last 60 days:** PG 30% (24 of 80); plot 11%; villa 11%; apartment 9%; house 7%; commercial 6%.

## Ideas, with rough sizing (assumptions, not forecasts)

| Idea | Size | Assumption |
|---|---|---|
| Per-ad proof in the offer | +5 points of Featured share on about 230 ads a week, about +₹15,000 a month | about ₹300 per Featured |
| Second-chance offer on day 2 to 3 | 3% of about 195 unfeatured ads a week, about +₹7,000 a month | about ₹300 each |
| Owner response nudges | Retention, not direct revenue | Opened rate 5.5% to 11% |
| PG and coworking operator plan | About ₹5,000 a month if 5 of 20 pilot operators sign | ₹1,000 a month each |
| Monthly auto-renewing Featured | Not sized; repeat Featured is 1 of 199 | |

## Why most new ads have no payment (read 2026-12-21)

Platform fee settings now: property ₹99, coworking/PG/storage ₹99, furniture/interiors ₹0; `allowLivePublishWithPendingPayment`
off (changed 2026-12-19 11:58). So an unpaid ad waits in `pending_checkout`. Ads created 14 to 20 Dec (user-posted):

| State | Ads |
|---|---|
| Live, paid publish | 84 |
| Live, no payment | 157 (plus 1 live with an unpaid attempt) |
| Held, saved at Preview only | 16 |
| Held, checkout started and unpaid | 6 |

All 157 unpaid live ads were put live by an admin account: the edit log shows `published_by_staff` for each, 14 to 31 hours
after posting, in batches (mostly around 07:00 to 08:00 India time, a few at 17:00 to 21:00). Paying publishes within about
1.5 minutes. None of the unpaid live ads has a zero-amount payment. So the fee is optional in practice: pay to go live at once,
or wait for a staff release. Who runs the releases, and whether it is a deliberate "free route with paid speed" (see
[`marketplace-strategy-like-99acres-nobroker-2026-12.md`](marketplace-strategy-like-99acres-nobroker-2026-12.md)), was not
checked. The 2026-12-19 setting change did not stop it: 18 unpaid ads posted after it went live the same way.

## Do owners who wait for a staff release get enquiries? (read 2026-12-21)

User-posted ads that went live 13 to 16 Dec, first 4 days after going live (small groups; owners chose whether to pay, so this
is not a controlled test):

| How it went live | Ads | Views per ad | Interests per ad | Share with any interest |
|---|---|---|---|---|
| Paid, with Featured | 19 | 10.1 | 0.63 | 53% |
| Paid, fee only | 29 | 7.4 | 0.07 | 7% |
| Released by staff, no payment | 94 | 3.8 | 0.09 | 6% |

- The same split for ads that went live 5 to 13 Dec, first 7 days: Featured 29 ads, 52% with an interest; fee only 35 ads,
  26%; released by staff 26 ads, 12%. A third group of 120 free ads (before staff releases were logged) got 16%.
- Apartments and houses only, 13 to 16 Dec: paid 27 ads, 30% with an interest; released 57 ads, 9%.
- Released owners waited about 19 hours on average (94 ads).
- Return: of 26 owners whose ads were all released, 1 posted again and none paid later; of 63 who only paid, 1 posted again
  and 1 paid later. Almost nobody returns either way.
- Owners opened the seeker's number on 1 interest in these groups.

The enquiries come mainly from Featured ads. Paying the fee alone did not clearly beat a staff release (7% against 6% in one
window, 26% against 12% in the other). Waiting is not shown to cost return visits, because very few come back anyway.

## Not known

- Revenue and return by campaign for December; not pulled.
- Whether staff pick which ads to release (for example after a quality check), which would bias the comparison.
