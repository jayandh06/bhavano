"""Sets a Rs 85 target CPA (15% below the Rs 100 portfolio target) on Metro-Lease Property's two ad groups.

Metro-Lease shares the Bhavano-TargetCPA portfolio with six other campaigns, so the portfolio target is left alone
and the override is set per ad group. See docs/plans/google-ads-keyword-audit-2026-10.md ("Payments against spend, 2026-12-19").

Run: python ads_lease_adgroup_target_cpa_2026_12.py --validate   Google validates, nothing changes
     python ads_lease_adgroup_target_cpa_2026_12.py              applies
     python ads_lease_adgroup_target_cpa_2026_12.py --report     reads own and effective targets
     python ads_lease_adgroup_target_cpa_2026_12.py --rollback   clears the override (back to the portfolio target)
"""

import argparse

from ads_setup_conversions import make_client
from google.ads.googleads.errors import GoogleAdsException

CID = "4214066478"
CAMPAIGN = "Metro-Lease Property"
TARGET_RS = 85


def main():
    ap = argparse.ArgumentParser()
    mode = ap.add_mutually_exclusive_group()
    for flag in ("--validate", "--report", "--rollback"):
        mode.add_argument(flag, action="store_true")
    args = ap.parse_args()

    client = make_client()
    ga = client.get_service("GoogleAdsService")
    rows = list(ga.search(customer_id=CID, query=f"""
        SELECT ad_group.resource_name, ad_group.name, ad_group.target_cpa_micros, ad_group.effective_target_cpa_micros
        FROM ad_group WHERE campaign.name = '{CAMPAIGN}' AND ad_group.status = 'ENABLED'"""))

    if args.report:
        for r in rows:
            g = r.ad_group
            print("%s | own Rs %.0f | effective Rs %.0f" % (
                g.name.encode("ascii", "replace").decode(), g.target_cpa_micros / 1e6, g.effective_target_cpa_micros / 1e6))
        return

    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    for r in rows:
        op = client.get_type("MutateOperation")
        group = op.ad_group_operation.update
        group.resource_name = r.ad_group.resource_name
        if not args.rollback:
            group.target_cpa_micros = TARGET_RS * 1_000_000
        # Path set by hand: a mask derived from the message drops a field being cleared.
        op.ad_group_operation.update_mask.paths.append("target_cpa_micros")
        request.mutate_operations.append(op)
    request.validate_only = args.validate
    try:
        ga.mutate(request=request)
    except GoogleAdsException as e:
        raise SystemExit("mutate failed:\n%s" % "\n".join("  " + er.message for er in e.failure.errors))
    print("%s: %d ad groups" % ("validated only" if args.validate else "done", len(rows)))


if __name__ == "__main__":
    main()
