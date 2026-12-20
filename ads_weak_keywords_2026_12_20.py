"""India owner ads, 2026-12-20: pause seven weak phrase keywords and add six phrase negatives (docs/plans/keyword-planner-by-city-2026-12.md).

Run: python ads_weak_keywords_2026_12_20.py            read-only plan, validated by Google
     python ads_weak_keywords_2026_12_20.py --apply    saves what it changed to a .json file, then applies in one all-or-nothing batch
"""
import json
import os
import sys

from google.api_core import protobuf_helpers

from ads_setup_conversions import make_client

CID = "4214066478"
LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ads_weak_keywords_2026_12_20_backup.json")
PAUSE = {
    ("Metro-Sell Property (Owners/Agents)", "sell plot online"), ("Other-Metro-Sell Property (Owners/Agents)", "sell my property"),
    ("Metro-Sell Property (Owners/Agents)", "sell my apartment"), ("Metro-Rent Out Property (Owners)", "i want to rent my property"),
    ("Other-Metro-Rent Out Property (Owners)", "renting my property"), ("Metro-Sell Property (Owners/Agents)", "sell my property in chennai"),
    ("Metro-Sell Property (Owners/Agents)", "sell my apartment in bangalore"),
}
RENT_NEG = ["brands", "franchise", "reliance", "jiomart", "instamart"]
sys.stdout.reconfigure(encoding="utf-8")
client = make_client()
ga = client.get_service("GoogleAdsService")


def q(x):
    return list(ga.search(customer_id=CID, query=x))


def wanted(name):
    if "Seeker" in name:
        return []
    return ["near me"] if "-Sell " in name else RENT_NEG if "-Rent Out" in name or "-Lease" in name else []


camps = {r.campaign.name: r.campaign.resource_name for r in q("SELECT campaign.name, campaign.resource_name FROM campaign WHERE campaign.status = 'ENABLED'")}
pos = q("SELECT campaign.name, ad_group.name, ad_group_criterion.resource_name, ad_group_criterion.status, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type "
        "FROM ad_group_criterion WHERE ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE AND ad_group_criterion.status != 'REMOVED' AND campaign.status = 'ENABLED'")
have = {(r.campaign.name, r.campaign_criterion.keyword.text.lower()) for r in q(
    "SELECT campaign.name, campaign_criterion.keyword.text FROM campaign_criterion WHERE campaign_criterion.type = 'KEYWORD' AND campaign_criterion.negative = TRUE")}
hit = [r for r in pos if (r.campaign.name, r.ad_group_criterion.keyword.text.lower()) in PAUSE and r.ad_group_criterion.keyword.match_type.name == "PHRASE"]
for r in hit:
    print("pause", r.campaign.name, "|", r.ad_group.name, "|", r.ad_group_criterion.keyword.text, r.ad_group_criterion.status.name)
adds = [(c, n) for c in sorted(camps) for n in wanted(c) if (c, n) not in have]
for c, n in adds:
    blocked = [r.ad_group_criterion.keyword.text for r in pos if r.campaign.name == c and r.ad_group_criterion.status.name == "ENABLED"
               and f" {n} " in f" {r.ad_group_criterion.keyword.text.lower()} "]
    print("block", c, "|", n, "| enabled keywords hit:", blocked)
if "--check" in sys.argv:
    raise SystemExit
assert len(hit) == 7 and all(r.ad_group_criterion.status.name == "ENABLED" for r in hit), len(hit)
ops = []
for r in hit:
    op = client.get_type("MutateOperation")
    c = op.ad_group_criterion_operation.update
    c.resource_name = r.ad_group_criterion.resource_name
    c.status = client.enums.AdGroupCriterionStatusEnum.PAUSED
    client.copy_from(op.ad_group_criterion_operation.update_mask, protobuf_helpers.field_mask(None, c._pb))
    ops.append(op)
for camp, n in adds:
    op = client.get_type("MutateOperation")
    c = op.campaign_criterion_operation.create
    c.campaign = camps[camp]
    c.negative = True
    c.keyword.text = n
    c.keyword.match_type = client.enums.KeywordMatchTypeEnum.PHRASE
    ops.append(op)
req = client.get_type("MutateGoogleAdsRequest")
req.customer_id = CID
req.mutate_operations.extend(ops)
req.validate_only = "--apply" not in sys.argv
if not req.validate_only:
    json.dump({"paused": [r.ad_group_criterion.resource_name for r in hit], "negatives": adds}, open(LOG, "w", encoding="utf-8"), indent=1)
res = ga.mutate(request=req)
print("applied" if not req.validate_only else "validated only", len(ops), len(res.mutate_operation_responses))
