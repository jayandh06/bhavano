"""India owner ads, 2026-12-21: shared "Bhavano-TargetCPA" strategy from Rs 100 target / Rs 40 click cap to Rs 80 / Rs 30, and the two
Metro-Lease ad groups that carry their own target from Rs 85 to Rs 65 (first to Rs 80, then to Rs 65 minutes later, both on the owner's request).

Run: python ads_target_cpa_80_cpc_30_2026_12_21.py             read-only: shows current values, validated by Google
     python ads_target_cpa_80_cpc_30_2026_12_21.py --apply     applies all changes in one all-or-nothing batch
     python ads_target_cpa_80_cpc_30_2026_12_21.py --restore   puts Rs 100 / Rs 40 and Rs 85 back
"""
import sys

from google.api_core import protobuf_helpers

from ads_setup_conversions import make_client

CID = "4214066478"
STRATEGY = "customers/4214066478/biddingStrategies/12257987260"
sys.stdout.reconfigure(encoding="utf-8")
client = make_client()
ga = client.get_service("GoogleAdsService")
OLD, NEW = {"cpa": 100, "cap": 40, "lease": 85}, {"cpa": 80, "cap": 30, "lease": 65}
want, expect = (OLD, NEW) if "--restore" in sys.argv else (NEW, OLD)
if "--lease-only" in sys.argv:  # used once: the strategy was already at the new values and the ad groups at Rs 80
    expect = {**NEW, "lease": 80}


def read():
    b = next(iter(ga.search(customer_id=CID, query=f"SELECT bidding_strategy.name, bidding_strategy.target_cpa.target_cpa_micros, bidding_strategy.target_cpa.cpc_bid_ceiling_micros FROM bidding_strategy WHERE bidding_strategy.resource_name = '{STRATEGY}'"))).bidding_strategy
    groups = [r for r in ga.search(customer_id=CID, query="SELECT campaign.name, ad_group.name, ad_group.resource_name, ad_group.target_cpa_micros FROM ad_group "
              "WHERE campaign.status = 'ENABLED' AND ad_group.status != 'REMOVED'") if r.ad_group.target_cpa_micros]
    print(b.name, "target", b.target_cpa.target_cpa_micros / 1e6, "click cap", b.target_cpa.cpc_bid_ceiling_micros / 1e6)
    for r in groups:
        print("  own target:", r.campaign.name, "|", r.ad_group.name, r.ad_group.target_cpa_micros / 1e6)
    return b, groups


b, groups = read()
if "--check" in sys.argv:
    raise SystemExit
assert (b.target_cpa.target_cpa_micros, b.target_cpa.cpc_bid_ceiling_micros) == (expect["cpa"] * 10**6, expect["cap"] * 10**6), "strategy is not at the expected values"
assert len(groups) == 2 and all(r.campaign.name == "Metro-Lease Property" and r.ad_group.target_cpa_micros == expect["lease"] * 10**6 for r in groups), "ad group targets changed"
ops = []
op = client.get_type("MutateOperation")
s = op.bidding_strategy_operation.update
s.resource_name = STRATEGY
s.target_cpa.target_cpa_micros = want["cpa"] * 10**6
s.target_cpa.cpc_bid_ceiling_micros = want["cap"] * 10**6
client.copy_from(op.bidding_strategy_operation.update_mask, protobuf_helpers.field_mask(None, s._pb))
ops.append(op)
for r in groups:
    op = client.get_type("MutateOperation")
    g = op.ad_group_operation.update
    g.resource_name = r.ad_group.resource_name
    g.target_cpa_micros = want["lease"] * 10**6
    client.copy_from(op.ad_group_operation.update_mask, protobuf_helpers.field_mask(None, g._pb))
    ops.append(op)
req = client.get_type("MutateGoogleAdsRequest")
req.customer_id = CID
req.mutate_operations.extend(ops)
req.validate_only = not ({"--apply", "--restore"} & set(sys.argv))
ga.mutate(request=req)
print("validated only" if req.validate_only else "applied", len(ops))
if not req.validate_only:
    read()
