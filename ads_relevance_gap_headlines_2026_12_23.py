"""Adds the few missing keyword headlines for owner ad groups rated below average on ad relevance, by editing one older ad in place.

A headline that matches no keyword of the group is swapped for each missing phrase. Only ads already APPROVED are edited (an edit sends
the ad back to review), pinned headlines stay, and the old headlines are kept in the backup file.

Run with no flag for a read-only dry run (Google validates); --apply, --status, --rollback.
"""

import json
import os
import re
import sys

from google.api_core import protobuf_helpers

from ads_setup_conversions import make_client

CID = "4214066478"
BACKUP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ads_relevance_gap_headlines_2026_12_23_backup.json")

# ad group id -> missing phrases (each at most 30 characters; no city names, no "best" claims)
TARGETS = {
    198419903663: ["Post Ad For House Rent", "Post Property For Rent Online"],  # Metro Generic
    199595834373: ["I Want To Rent Out My Property", "Want To Give Property On Rent", "Post A Property For Rent",
                   "I Want To Give My Flat On Rent", "Give Flat On Rent", "Post Flat On Rent"],  # Metro Rent Out house
    200702632978: ["Post Property For Sale", "List Your Property For Sale"],  # Metro Sell house
    206554643681: ["I Want To Rent My Property"],  # T3A Rent Out commercial
}


def norm(t):
    return " ".join(re.sub(r"[^a-z0-9 ]", " ", t.lower()).split())


def q(ga, query):
    return list(ga.search(customer_id=CID, query=query))


def ad_rows(ga, group_id):
    return q(ga, f"""SELECT campaign.name, ad_group.name, ad_group_ad.ad.id, ad_group_ad.ad.resource_name, ad_group_ad.status,
        ad_group_ad.policy_summary.approval_status, ad_group_ad.policy_summary.review_status, ad_group_ad.ad.responsive_search_ad.headlines
        FROM ad_group_ad WHERE ad_group.id = {group_id} AND ad_group_ad.status = 'ENABLED'""")


def update(client, resource, heads, validate):
    op = client.get_type("AdOperation")
    op.update.resource_name = resource
    for text, pin in heads:
        asset = client.get_type("AdTextAsset")
        asset.text = text
        if pin:
            asset.pinned_field = client.enums.ServedAssetFieldTypeEnum[pin]
        op.update.responsive_search_ad.headlines.append(asset)
    client.copy_from(op.update_mask, protobuf_helpers.field_mask(None, op.update._pb))
    request = client.get_type("MutateAdsRequest")
    request.customer_id = CID
    request.operations.append(op)
    request.validate_only = validate
    client.get_service("AdService").mutate_ads(request=request)


def main():
    apply, status, rollback = ("--apply" in sys.argv), ("--status" in sys.argv), ("--rollback" in sys.argv)
    sys.stdout.reconfigure(encoding="utf-8")
    client = make_client()
    ga = client.get_service("GoogleAdsService")

    if status or rollback:
        with open(BACKUP, encoding="utf8") as f:
            backup = json.load(f)
        for x in backup:
            r = next(r for r in ad_rows(ga, x["group"]) if r.ad_group_ad.ad.resource_name == x["ad"])
            p = r.ad_group_ad.policy_summary
            print(f"{x['label']}: {p.approval_status.name}/{p.review_status.name}")
            if rollback:
                update(client, x["ad"], x["old"], False)
                print("  restored")
        return

    backup = []
    if os.path.exists(BACKUP):
        with open(BACKUP, encoding="utf8") as f:
            backup = json.load(f)
    done = {x["group"] for x in backup}
    for group_id, wanted in TARGETS.items():
        if group_id in done:
            continue
        rows = sorted(ad_rows(ga, group_id), key=lambda r: r.ad_group_ad.ad.id)
        label = f"{rows[0].campaign.name} / {rows[0].ad_group.name}"
        keywords = [norm(r.ad_group_criterion.keyword.text) for r in q(ga, f"""SELECT ad_group_criterion.keyword.text FROM ad_group_criterion
            WHERE ad_group.id = {group_id} AND ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.status = 'ENABLED' AND ad_group_criterion.negative = FALSE""")]
        have = {norm(h.text) for r in rows for h in r.ad_group_ad.ad.responsive_search_ad.headlines}
        add = [w for w in wanted if not any(norm(w) in h for h in have)]
        ready = [r for r in rows if r.ad_group_ad.policy_summary.approval_status.name == "APPROVED"
                 and r.ad_group_ad.policy_summary.review_status.name == "REVIEWED"]
        if not add or not ready:
            print(f"SKIP {label}: {'nothing missing' if not add else 'no approved ad to edit (in review)'}")
            continue
        ad = ready[0].ad_group_ad.ad
        heads = [(h.text, h.pinned_field.name if h.pinned_field.name != "UNSPECIFIED" else "") for h in ad.responsive_search_ad.headlines]
        # drop from the end: unpinned lines that contain no keyword of the group
        free_slots = max(0, 15 - len(heads))
        droppable = [i for i in reversed(range(len(heads)))
                     if not heads[i][1] and "{" not in heads[i][0] and not any(k in norm(heads[i][0]) for k in keywords)]
        add = add[: free_slots + len(droppable)]
        drop = set(droppable[: max(0, len(add) - free_slots)])
        new = [h for i, h in enumerate(heads) if i not in drop] + [(t, "") for t in add]
        if any(len(t) > 30 for t in add):
            raise SystemExit(f"too long: {add}")
        print(f"\n{label} (ad {ad.id})\n  add:  {' | '.join(add)}\n  drop: {' | '.join(heads[i][0] for i in sorted(drop))}")
        update(client, ad.resource_name, new, not apply)
        if apply:
            backup.append(dict(group=group_id, label=label, ad=ad.resource_name, old=heads, added=add))
            with open(BACKUP, "w", encoding="utf8") as f:
                json.dump(backup, f, indent=1)
    print("\napplied" if apply else "\nvalidated only, nothing changed")


if __name__ == "__main__":
    main()
