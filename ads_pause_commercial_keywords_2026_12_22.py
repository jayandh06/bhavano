"""India owner ads, 2026-12-22: pause three weak commercial keywords found in the 30-day search-term review
('rent out my warehouse' in the three Rent Out campaigns, 'sell my office' in the two Sell campaigns, 'lease my office space' in Metro-Lease).

Run: python ads_pause_commercial_keywords_2026_12_22.py             read-only plan, validated by Google
     python ads_pause_commercial_keywords_2026_12_22.py --apply     saves what it paused to a .json file, then applies in one batch
     python ads_pause_commercial_keywords_2026_12_22.py --rollback  re-enables what the .json file lists
"""
import json
import os
import sys

from google.api_core import protobuf_helpers

from ads_setup_conversions import make_client

CID = "4214066478"
LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ads_pause_commercial_keywords_2026_12_22_backup.json")
TARGET = {("rent out my warehouse", "Rent Out Property"), ("sell my office", "Sell Property"), ("lease my office space", "Metro-Lease Property")}
client = make_client()
ga = client.get_service("GoogleAdsService")


def wanted(text, camp):
    return any(text == t and (key in camp) for t, key in TARGET)


if "--rollback" in sys.argv:
    names, status = json.load(open(LOG, encoding="utf-8"))["paused"], client.enums.AdGroupCriterionStatusEnum.ENABLED
else:
    rows = list(ga.search(customer_id=CID, query=(
        "SELECT campaign.name, ad_group.name, ad_group_criterion.resource_name, ad_group_criterion.status, ad_group_criterion.keyword.text, "
        "ad_group_criterion.keyword.match_type FROM ad_group_criterion WHERE ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE "
        "AND ad_group_criterion.status = 'ENABLED' AND campaign.status = 'ENABLED' AND ad_group.status = 'ENABLED'")))
    hit = [r for r in rows if r.ad_group_criterion.keyword.match_type.name == "PHRASE"
           and wanted(r.ad_group_criterion.keyword.text.lower(), r.campaign.name)]
    for r in hit:
        print("pause", r.campaign.name, "|", r.ad_group.name, "|", r.ad_group_criterion.keyword.text)
    assert len(hit) == 6, len(hit)
    names, status = [r.ad_group_criterion.resource_name for r in hit], client.enums.AdGroupCriterionStatusEnum.PAUSED
ops = []
for n in names:
    op = client.get_type("MutateOperation")
    c = op.ad_group_criterion_operation.update
    c.resource_name = n
    c.status = status
    client.copy_from(op.ad_group_criterion_operation.update_mask, protobuf_helpers.field_mask(None, c._pb))
    ops.append(op)
req = client.get_type("MutateGoogleAdsRequest")
req.customer_id = CID
req.mutate_operations.extend(ops)
req.validate_only = "--apply" not in sys.argv and "--rollback" not in sys.argv
if "--apply" in sys.argv:
    json.dump({"paused": names}, open(LOG, "w", encoding="utf-8"), indent=1)
res = ga.mutate(request=req)
print("validated only" if req.validate_only else "applied", len(ops), len(res.mutate_operation_responses))
