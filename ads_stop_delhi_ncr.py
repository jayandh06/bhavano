"""Stop the India owner ads in Delhi NCR (docs/plans/india-ads-city-tier-expansion.md, section 6).

Removes the seven NCR locations from the four Metro owner campaigns and lowers two daily budgets by what NCR was spending. One all-or-nothing batch.

Add --keep-budgets to change the locations only (used 2026-12-23; the budgets are then not in the backup, so --restore leaves them alone too).

Run: python ads_stop_delhi_ncr.py            read-only, prints what would change
     python ads_stop_delhi_ncr.py --validate Google checks the change, nothing is applied
     python ads_stop_delhi_ncr.py --apply    saves a backup, then applies
     python ads_stop_delhi_ncr.py --restore  puts the locations and the budgets back from the backup
"""
import json
import os
import sys

from google.api_core import protobuf_helpers

from ads_setup_conversions import make_client

CID = "4214066478"
BACKUP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ads_stop_delhi_ncr_backup_2026_12_23.json")
CAMPAIGNS = ["Metro-Rent Out Property (Owners)", "Metro-Sell Property (Owners/Agents)", "Metro-Lease Property", "Metro-Generic Post Ad Intent"]
NCR = {"Delhi", "New Delhi", "Noida", "Greater Noida", "Ghaziabad", "Gurugram", "Faridabad"}
BUDGETS = {"Metro-Rent Out Property (Owners)": 880, "Metro-Sell Property (Owners/Agents)": 550}

client = make_client()
ga = client.get_service("GoogleAdsService")
names = ", ".join(f"'{n}'" for n in CAMPAIGNS)


def q(query):
    return list(ga.search(customer_id=CID, query=query))


def state():
    crit = q("SELECT campaign.name, campaign.resource_name, campaign_criterion.resource_name, campaign_criterion.type, campaign_criterion.negative, "
             "campaign_criterion.bid_modifier, campaign_criterion.location.geo_target_constant FROM campaign_criterion "
             f"WHERE campaign.name IN ({names}) AND campaign_criterion.type = 'LOCATION'")
    ids = ", ".join(sorted({f"'{r.campaign_criterion.location.geo_target_constant}'" for r in crit}))
    geo = {r.geo_target_constant.resource_name: r.geo_target_constant.name for r in q(
        f"SELECT geo_target_constant.resource_name, geo_target_constant.name FROM geo_target_constant WHERE geo_target_constant.resource_name IN ({ids})")}
    locs = [{"campaign": r.campaign.name, "campaign_rn": r.campaign.resource_name, "rn": r.campaign_criterion.resource_name,
             "geo": r.campaign_criterion.location.geo_target_constant, "city": geo[r.campaign_criterion.location.geo_target_constant],
             "negative": r.campaign_criterion.negative, "bid_modifier": r.campaign_criterion.bid_modifier} for r in crit]
    buds = [{"campaign": r.campaign.name, "status": r.campaign.status.name, "rn": r.campaign_budget.resource_name, "rupees": r.campaign_budget.amount_micros / 1e6,
             "shared": r.campaign_budget.explicitly_shared} for r in q(
        "SELECT campaign.name, campaign.status, campaign_budget.resource_name, campaign_budget.amount_micros, campaign_budget.explicitly_shared "
        f"FROM campaign WHERE campaign.name IN ({names})")]
    return locs, buds


def show(locs, buds):
    for b in buds:
        print(b["campaign"], b["status"], "Rs", b["rupees"], "| cities:", sorted(x["city"] for x in locs if x["campaign"] == b["campaign"]))


def budget_op(rn, rupees):
    op = client.get_type("MutateOperation")
    b = op.campaign_budget_operation.update
    b.resource_name = rn
    b.amount_micros = int(rupees * 1_000_000)
    client.copy_from(op.campaign_budget_operation.update_mask, protobuf_helpers.field_mask(None, b._pb))
    return op


locs, buds = state()
show(locs, buds)
ops = []
if "--restore" in sys.argv:
    saved = json.load(open(BACKUP, encoding="utf-8"))
    have = {(x["campaign"], x["geo"]) for x in locs}
    for x in saved["locations"]:
        if (x["campaign"], x["geo"]) in have:
            continue
        op = client.get_type("MutateOperation")
        c = op.campaign_criterion_operation.create
        c.campaign = x["campaign_rn"]
        c.location.geo_target_constant = x["geo"]
        if x["bid_modifier"]:
            c.bid_modifier = x["bid_modifier"]
        ops.append(op)
    ops += [budget_op(b["rn"], b["rupees"]) for b in saved["budgets"]]
else:
    gone = [x for x in locs if x["city"] in NCR and not x["negative"]]
    keep = "--keep-budgets" in sys.argv
    change = [] if keep else [b for b in buds if b["campaign"] in BUDGETS]
    assert len(gone) == 28 and len(buds) == 4, (len(gone), len(buds))
    assert keep or len(change) == 2 and not any(b["shared"] for b in change), change
    print("remove", len(gone), "locations; budgets", {b["campaign"]: (b["rupees"], BUDGETS[b["campaign"]]) for b in change})
    for x in gone:
        op = client.get_type("MutateOperation")
        op.campaign_criterion_operation.remove = x["rn"]
        ops.append(op)
    ops += [budget_op(b["rn"], BUDGETS[b["campaign"]]) for b in change]
    if "--apply" in sys.argv:
        assert not os.path.exists(BACKUP), "backup already exists"
        json.dump({"locations": gone, "budgets": change}, open(BACKUP, "w", encoding="utf-8"), indent=1)
if "--validate" in sys.argv:
    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    request.mutate_operations.extend(ops)
    request.validate_only = True
    ga.mutate(request=request)
    print("validated only:", len(ops), "changes")
elif "--apply" in sys.argv or "--restore" in sys.argv:
    print("applied", len(ga.mutate(customer_id=CID, mutate_operations=ops).mutate_operation_responses))
    show(*state())
