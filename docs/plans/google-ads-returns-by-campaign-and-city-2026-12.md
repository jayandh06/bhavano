# Google Ads: which India campaigns and cities lose money (2026-12-23)

## Status: Delhi NCR owner ads stopped 2026-12-23, 12:47 IST (recommendation 1); nothing else changed

Read-only, from the live database and the Google Ads API. 5 to 22 December 2026: the posting fee started on 5 December (Rs 50, Rs 99 from the 19th),
so earlier returns are not comparable. Sales are before refunds, payment fees and tax, and belong to the campaign that first brought the buyer.

**Late payers do not change the picture:** 286 of 306 payments by people from ads since September came on the day they signed up (93% of the money).

## By campaign

Range: 90% of results when the 18 days are resampled. A wide range means too few payments to judge.

| Campaign | Spend | Payments | Sales | Return | Range |
|---|---|---|---|---|---|
| Metro-Rent Out | 21,929 | 72 | 13,174 | 60% | 46 to 74% |
| Metro-Sell | 14,191 | 40 | 8,728 | 62% | 37 to 90% |
| Other-Metro-Rent Out | 6,574 | 21 | 5,493 | 84% | 49 to 122% |
| Other-Metro-Sell | 6,522 | 16 | 2,345 | 36% | 12 to 70% |
| Metro-Generic | 2,421 | 8 | 2,573 | 106% | 27 to 221% |
| Metro-Lease | 2,084 | 4 | 1,247 | 60% | 2 to 130% |
| Metro-Seeker | 1,760 | 3 | 150 | 9% | 0 to 20% |
| T3A-Rent Out (from 19 Dec) | 1,093 | 2 | 198 | 18% | 0 to 35% |
| T3A-Sell (from 19 Dec) | 686 | 1 | 99 | 14% | 0 to 44% |
| Other-Metro-Generic | 623 | 1 | 449 | 72% | 0 to 271% |
| **All** | **57,881** | **168** | **34,456** | **60%** | |

The seeker campaign brings searchers, not payers: 42 of its people opened 76 owner contacts in the period.

## By city (owner campaigns)

Spend is by where the person who clicked was; sales are for ads posted in that city by people from ads.

| City | Spend | Ads | Paid | With Featured | Sales | Return | 1 Oct to 4 Dec (Featured only, no fee) |
|---|---|---|---|---|---|---|---|
| Bengaluru | 12,759 | 125 | 43 | 19 | 12,053 | 94% | 29% |
| **Delhi NCR** | **9,959** | 78 | 17 | **0** | **997** | **10%** | 12% (spend 26,058) |
| Hyderabad | 5,453 | 34 | 10 | 6 | 2,994 | 55% | 32% |
| Chennai | 5,005 | 36 | 13 | 4 | 2,222 | 44% | 22% |
| Kolkata | 4,114 | 48 | 15 | 11 | 4,969 | 121% | 19% |
| Pune | 4,103 | 50 | 15 | 8 | 3,380 | 82% | 12% |
| Mumbai | 3,221 | 29 | 12 | 4 | 1,952 | 61% | 6% |
| Ahmedabad | 3,128 | 32 | 8 | 3 | 1,525 | 49% | 39% |
| Jaipur | 2,733 | 17 | 4 | 2 | 1,096 | 40% | 24% |
| Lucknow | 2,392 | 21 | 6 | 1 | 699 | 29% | 8% |
| Coimbatore | 1,321 | 18 | 4 | 0 | 200 | 15% | 38% |

- **Delhi NCR is the one clear loser:** 17% of the spend, 3% of the sales, and as weak in the two months before. Without it the owner campaigns
  would have returned about 72% instead of 61%.
- In Delhi 28 ads reached payment and 17 were paid. Eleven orders with Featured (Rs 179 to 749) were started and none was paid. On 19 December the nine
  owners who had done so by then were checked in Razorpay: they left without trying to pay, and nothing was declined.
- NCR ads were off for about a day inside this period (19 to 20 December), see [the city plan](india-ads-city-tier-expansion.md), section 6.

## Recommendation

1. **Stop owner ads in Delhi NCR**, by taking it out of the four Metro owner campaigns (done 2026-12-23). About Rs 16,600 a month less spend for about Rs 1,700 less sales, and about
   130 fewer ads posted a month there. Target CPA ignores bid adjustments by city, so a lower bid for Delhi alone would need its own campaign.
2. **Keep the rest unchanged until about 6 January.** The target dropped to Rs 80 (click cap Rs 30) on 21 December and ad groups are being split.
3. **Do not raise budgets:** the owner campaigns lose 56 to 86% of impressions to ad rank and about none to budget (T3A 14 to 19%).
4. **Look again on 6 January at** Other-Metro-Sell, Metro Rent Out Commercial (Rs 3,942 for Rs 1,276), Lucknow and Coimbatore, and T3A. Too few payments now.

## Why impressions fell on 23 December (read 2026-12-24, 10:33 IST, analysis only)

Owner campaigns: 1,922 impressions on 22 Dec, 1,209 on 23 Dec (-713, -37%). Spend Rs 3,213 to Rs 1,704. Shares below are estimates and overlap.

| Cause | Impressions lost | Evidence |
|---|---|---|
| Delhi NCR taken out at 12:47 (deliberate) | about 250 (35%) | NCR 329 to 82 |
| Fewer eligible auctions | about 260 (36%) | in the campaigns without NCR or its removal (Other-Metro and T3A Sell and Rent Out), eligible impressions fell 18% |
| Lower bids | about 160 (23%) | same campaigns: impression share 42% to 37%, all lost to rank; average click Rs 18.8 to Rs 15.6 |
| Owner keyword split at 13:05 | about 40 (5%) | moved keywords -47%, untouched ones -35% |

- **It started before the changes of 23 Dec:** 00:00 to 12:59 was already 32% below 22 Dec.
- **Why bids are lower:** the target went to Rs 80 and the click cap to Rs 30 on 21 Dec, and recorded cost per conversion was Rs 188 and Rs 227 on 20 and
  21 Dec, when unpaid ads had stopped going live. Which of the two weighs more cannot be separated. All nine owner campaigns also show "learning".
- **Fewer eligible auctions looks like Christmas, not proven:** unpaid Google visits fell too, 35 to 31, too few to be sure.
- **Not explained:** Metro-Seeker, 723 to 561. It has its own bidding and now loses to rank instead of budget.
- **24 Dec, 00:00 to 09:59:** 175 against 224 the day before, close to what losing NCR alone would give. The fall does not look to be deepening.
- **Advice:** no more bid, keyword or ad changes until the learning status clears and automatic release has run for some days (first ads 26 Dec);
  look again about 2027-01-02, with 6 January as planned. Compare without NCR.
