"""India owner ads, 2026-12-22: phrase negatives from the 30-day search-term review (airbnb/facebook/housing/justdial everywhere except Seeker;
brand and tenant-company words on the two Generic Post Ad Intent campaigns).

Run: python ads_search_term_negatives_2026_12_22.py            validate only
     python ads_search_term_negatives_2026_12_22.py --apply    saves what it adds to a .json file, then applies in one all-or-nothing batch
"""
import json
import os
import sys

from ads_setup_conversions import make_client

CID = "4214066478"
LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ads_search_term_negatives_2026_12_22_backup.json")
ALL = ["airbnb", "facebook", "housing", "justdial"]
BRAND = ["brands", "reliance", "jiomart", "franchise", "flipkart", "blinkit", "zepto", "amazon"]
client = make_client()
ga = client.get_service("GoogleAdsService")
q = lambda x: list(ga.search(customer_id=CID, query=x))
camps = {r.campaign.name: r.campaign.resource_name for r in q("SELECT campaign.name, campaign.resource_name FROM campaign WHERE campaign.status = 'ENABLED'")}
have = {(r.campaign.name, r.campaign_criterion.keyword.text.lower()) for r in q(
    "SELECT campaign.name, campaign_criterion.keyword.text FROM campaign_criterion WHERE campaign_criterion.type = 'KEYWORD' AND campaign_criterion.negative = TRUE")}
adds = [(c, n) for c in sorted(camps) if "Seeker" not in c
        for n in ALL + (BRAND if "Generic Post Ad Intent" in c else []) if (c, n) not in have]
ops = []
for camp, n in adds:
    op = client.get_type("MutateOperation")
    k = op.campaign_criterion_operation.create
    k.campaign = camps[camp]
    k.negative = True
    k.keyword.text = n
    k.keyword.match_type = client.enums.KeywordMatchTypeEnum.PHRASE
    ops.append(op)
req = client.get_type("MutateGoogleAdsRequest")
req.customer_id = CID
req.mutate_operations.extend(ops)
req.validate_only = "--apply" not in sys.argv
if not req.validate_only:
    json.dump({"negatives": adds}, open(LOG, "w", encoding="utf-8"), indent=1)
res = ga.mutate(request=req)
print("validated only" if req.validate_only else "applied", len(ops), len(res.mutate_operation_responses))
