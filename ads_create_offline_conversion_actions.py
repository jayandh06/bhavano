"""Creates the two UPLOAD_CLICKS conversion actions the Data Manager API upload targets.

Part B of docs/plans/server-side-google-ads-conversion-upload.md. The existing "New
registration"/"Post ad success" actions are type WEBPAGE (tag-based) — type is fixed at
creation, so they can't be repurposed for events:ingest, which requires productDestinationId to
be a conversion action with type UPLOAD_CLICKS ("Website (Import from clicks)" in the UI).

The old WEBPAGE actions are left alone — once their GTM tags are paused (gtm_disable_ads_tags.py)
they simply stop receiving new hits, so there's no double-counting risk from leaving them in
place. See the plan doc for why that's an acceptable, non-blocking state rather than something
this script also needs to clean up.

Idempotent: an existing conversion action with the same name is left alone and its id read back,
so re-running is safe and is also the way to just fetch the ids.

Run: python ads_create_offline_conversion_actions.py --dry-run
     python ads_create_offline_conversion_actions.py
"""

import sys

from ads_setup_conversions import make_client
from google.ads.googleads.errors import GoogleAdsException
from google.api_core import protobuf_helpers

CID = "4214066478"
DRY = "--dry-run" in sys.argv

# name -> category
# Names must match what is actually in the account, or skip-if-exists silently creates a
# duplicate. These two were renamed in the Ads UI after creation: the UPLOAD_CLICKS actions took
# the plain names and the superseded WEBPAGE ones were suffixed "_removed". A --dry-run on
# 2026-09-20 still listed them as "(offline)" and would have created a second copy of each.
ACTIONS = [
    ("New registration", "SIGNUP"),
    ("Post ad success", "SUBMIT_LEAD_FORM"),
    # Purchases, added 2026-09-20. The client-side WEBPAGE tags only fire in a browser, so every
    # in-app purchase was invisible to Ads — 9 boost payments from google/cpc clicks recorded as
    # zero conversions. These are uploaded from the Razorpay webhook instead, which sees the
    # purpose, the exact amount and the buyer's stored gclid regardless of platform or ad blocker.
    # Renamed to the plain names on 2026-09-21 (rename_retire_offline_actions.py); "Instant alerts
    # purchase" removed 2026-10-05 (ads_fix_purchase_conversions.py).
    ("Boost purchase", "PURCHASE"),
    ("Contact reveal credits purchase", "PURCHASE"),
    ("Subscription purchase", "PURCHASE"),
    # Added 2026-12-22. A posting fee paid with no Featured; it was being uploaded as "Boost purchase". Primary like the other
    # purchases: the owner campaigns count the PURCHASE goal, and these sales are already in it.
    ("Platform fee purchase", "PURCHASE"),
    # Added 2026-11-21. A seeker unlocks an owner's phone number (a ContactReveal): the closest
    # thing to "the loop closed". Created SECONDARY (not used in bidding) so the poster campaigns
    # are unaffected; flip it to primary only once a seeker campaign bids on it.
    ("Seeker unlocked owner contact", "CONTACT"),
]

# Reported in "All conversions" but never used for bidding.
SECONDARY = {"Seeker unlocked owner contact"}


def main():
    client = make_client()
    ga = client.get_service("GoogleAdsService")
    conv_action_svc = client.get_service("ConversionActionService")

    existing = {
        r.conversion_action.name: r.conversion_action.resource_name
        for r in ga.search(customer_id=CID, query="""
            SELECT conversion_action.name, conversion_action.resource_name
            FROM conversion_action
        """)
    }

    for name, category in ACTIONS:
        if name in existing:
            print("  ok     %-30s already exists -> %s" % (name, existing[name]))
            continue

        if DRY:
            print("  WOULD  create %-30s category=%s type=UPLOAD_CLICKS" % (name, category))
            continue

        op = client.get_type("ConversionActionOperation")
        op.create.name = name
        op.create.type_ = client.enums.ConversionActionTypeEnum.UPLOAD_CLICKS
        op.create.category = getattr(client.enums.ConversionActionCategoryEnum, category)
        op.create.status = client.enums.ConversionActionStatusEnum.ENABLED
        if name in SECONDARY:
            op.create.primary_for_goal = False
        # Purchases count every one (a second boost from the same ad click is real revenue);
        # leads/signups count one per click.
        op.create.counting_type = (
            client.enums.ConversionActionCountingTypeEnum.MANY_PER_CLICK
            if category == "PURCHASE"
            else client.enums.ConversionActionCountingTypeEnum.ONE_PER_CLICK
        )
        # A purchase keeps the uploaded amount; "always use default" would replace every one with 0.
        op.create.value_settings.always_use_default_value = category != "PURCHASE"
        op.create.value_settings.default_value = 0.0
        if category == "PURCHASE":
            # Google's default is 30 days; the other purchase actions use 90.
            op.create.click_through_lookback_window_days = 90

        try:
            res = conv_action_svc.mutate_conversion_actions(customer_id=CID, operations=[op])
            rn = res.results[0].resource_name
            print("  done   created %-30s -> %s" % (name, rn))
        except GoogleAdsException as e:
            msg = e.failure.errors[0].message if e.failure.errors else str(e)
            print("  FAILED create %-30s -> %s" % (name, msg))


if __name__ == "__main__":
    main()
