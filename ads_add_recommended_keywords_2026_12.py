"""Adds the seven owner-intent keywords picked from Google's "Add new keywords" recommendation, as EXACT match.

Plan and reasoning: docs/plans/google-ads-keyword-audit-2026-10.md ("Keywords picked from Google's recommendations, 2026-12-19").
Nothing is added that already exists (any status, any match type) in the target campaign or that a campaign,
ad group or shared-list negative would block.

Run: python ads_add_recommended_keywords_2026_12.py --dry-run    read-only
     python ads_add_recommended_keywords_2026_12.py --validate   Google validates, nothing is created
     python ads_add_recommended_keywords_2026_12.py              adds them
     python ads_add_recommended_keywords_2026_12.py --report     reads the seven back with approval status
     python ads_add_recommended_keywords_2026_12.py --remove     pauses the keywords this script added (rollback)
"""

import argparse
import json
import os
import re

from ads_setup_conversions import make_client
from google.ads.googleads.errors import GoogleAdsException
from google.api_core import protobuf_helpers

CID = "4214066478"
BACKUP = "ads_add_recommended_keywords_2026_12.json"

SELL = "Metro-Sell Property (Owners/Agents)"
OTHER_SELL = "Other-Metro-Sell Property (Owners/Agents)"
RENT = "Metro-Rent Out Property (Owners)"

# (campaign, ad group name prefix, keyword)
PLAN = [
    (SELL, "ad group 1.1", "sell a house"),
    (SELL, "ad group 1.4", "land selling websites"),
    (SELL, "ad group 1.4", "land selling sites"),
    (SELL, "ad group 1.4", "websites to sell land"),
    (OTHER_SELL, "ad group 1.1", "online home selling sites"),
    (RENT, "ad group 2.4", "list commercial property for rent"),
    (RENT, "ad group 2.1", "i want to rent my flat"),
]


def tokens(text):
    return re.findall(r"[a-z0-9.]+", text.lower())


def blocks(negative, match, text):
    n, t = tokens(negative), tokens(text)
    if match == "EXACT":
        return n == t
    if match == "PHRASE":
        return any(t[i:i + len(n)] == n for i in range(len(t) - len(n) + 1))
    return set(n) <= set(t)


def main():
    ap = argparse.ArgumentParser()
    mode = ap.add_mutually_exclusive_group()
    for flag in ("--dry-run", "--validate", "--report", "--remove"):
        mode.add_argument(flag, action="store_true")
    args = ap.parse_args()

    client = make_client()
    ga = client.get_service("GoogleAdsService")

    def search(query):
        return ga.search(customer_id=CID, query=query)

    def send(ops):
        request = client.get_type("MutateGoogleAdsRequest")
        request.customer_id = CID
        request.mutate_operations.extend(ops)
        request.validate_only = args.validate
        try:
            return ga.mutate(request=request)
        except GoogleAdsException as e:
            raise SystemExit("mutate failed:\n%s" % "\n".join("  " + er.message for er in e.failure.errors))

    if args.remove:
        with open(BACKUP) as f:
            created = json.load(f)
        ops = []
        for resource in created:
            op = client.get_type("MutateOperation")
            kw = op.ad_group_criterion_operation.update
            kw.resource_name = resource
            kw.status = client.enums.AdGroupCriterionStatusEnum.PAUSED
            client.copy_from(op.ad_group_criterion_operation.update_mask, protobuf_helpers.field_mask(None, kw._pb))
            ops.append(op)
        send(ops)
        print("paused %d keywords" % len(ops))
        return

    names = ",".join("'%s'" % c for c in sorted({c for c, _, _ in PLAN}))

    if args.report:
        wanted = {(c, k) for c, _, k in PLAN}
        for r in search(f"""
            SELECT campaign.name, ad_group.name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type,
                   ad_group_criterion.status, ad_group_criterion.approval_status, ad_group_criterion.system_serving_status
            FROM ad_group_criterion WHERE campaign.name IN ({names}) AND ad_group_criterion.type = 'KEYWORD'
              AND ad_group_criterion.negative = FALSE AND ad_group_criterion.status != 'REMOVED'"""):
            c = r.ad_group_criterion
            if (r.campaign.name, c.keyword.text.lower()) in wanted:
                print("%s | %s | [%s] %s %s %s %s" % (
                    r.campaign.name, r.ad_group.name.encode("ascii", "replace").decode(), c.keyword.text,
                    c.keyword.match_type.name, c.status.name, c.approval_status.name, c.system_serving_status.name))
        return

    groups = {}
    for r in search(f"""
        SELECT campaign.name, ad_group.name, ad_group.resource_name, ad_group.status FROM ad_group
        WHERE campaign.name IN ({names}) AND ad_group.status != 'REMOVED'"""):
        for c, prefix, _ in PLAN:
            if r.campaign.name == c and r.ad_group.name.lower().startswith(prefix):
                groups[(c, prefix)] = (r.ad_group.resource_name, r.ad_group.name, r.ad_group.status.name)

    have = {}  # (campaign, text) -> description
    for r in search(f"""
        SELECT campaign.name, ad_group.name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type,
               ad_group_criterion.status
        FROM ad_group_criterion WHERE campaign.name IN ({names}) AND ad_group_criterion.type = 'KEYWORD'
          AND ad_group_criterion.negative = FALSE AND ad_group_criterion.status != 'REMOVED'"""):
        c = r.ad_group_criterion
        have.setdefault((r.campaign.name, c.keyword.text.lower()), []).append(
            "%s, %s in %s" % (c.keyword.match_type.name, c.status.name, r.ad_group.name.encode("ascii", "replace").decode()))

    negatives = []  # (campaign, ad group name or None, text, match type)
    for r in search(f"""
        SELECT campaign.name, campaign_criterion.keyword.text, campaign_criterion.keyword.match_type FROM campaign_criterion
        WHERE campaign.name IN ({names}) AND campaign_criterion.type = 'KEYWORD' AND campaign_criterion.negative = TRUE"""):
        k = r.campaign_criterion.keyword
        negatives.append((r.campaign.name, None, k.text, k.match_type.name))
    for r in search(f"""
        SELECT campaign.name, ad_group.name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type
        FROM ad_group_criterion WHERE campaign.name IN ({names}) AND ad_group_criterion.type = 'KEYWORD'
          AND ad_group_criterion.negative = TRUE AND ad_group_criterion.status != 'REMOVED'"""):
        k = r.ad_group_criterion.keyword
        negatives.append((r.campaign.name, r.ad_group.name, k.text, k.match_type.name))
    shared = {}
    for r in search(f"""
        SELECT campaign.name, shared_set.resource_name FROM campaign_shared_set
        WHERE campaign.name IN ({names}) AND campaign_shared_set.status = 'ENABLED' AND shared_set.type = 'NEGATIVE_KEYWORDS'"""):
        shared.setdefault(r.shared_set.resource_name, []).append(r.campaign.name)
    for r in search("""
        SELECT shared_set.resource_name, shared_criterion.keyword.text, shared_criterion.keyword.match_type
        FROM shared_criterion WHERE shared_criterion.type = 'KEYWORD'"""):
        for campaign in shared.get(r.shared_set.resource_name, []):
            k = r.shared_criterion.keyword
            negatives.append((campaign, None, k.text, k.match_type.name))

    adds = []
    for campaign, prefix, text in PLAN:
        g = groups.get((campaign, prefix))
        if not g:
            print("MISSING ad group %r in %s - skipped %r" % (prefix, campaign, text))
            continue
        resource, full, status = g
        where = "%s / %s [%s]" % (campaign, full.encode("ascii", "replace").decode(), status)
        blocked = next((n for c, a, n, m in negatives if c == campaign and a in (None, full) and blocks(n, m, text)), None)
        exists = have.get((campaign, text))
        if blocked:
            print("SKIP %-36s %s: blocked by negative %r" % (text, where, blocked))
        elif exists:
            print("SKIP %-36s already there: %s" % (text, "; ".join(exists)))
        else:
            adds.append((resource, text))
            print("add  %-36s %s" % (text, where))
    print("\nkeywords to add: %d (exact match)" % len(adds))
    if args.dry_run or not adds:
        return

    ops = []
    for resource, text in adds:
        op = client.get_type("MutateOperation")
        kw = op.ad_group_criterion_operation.create
        kw.ad_group = resource
        kw.status = client.enums.AdGroupCriterionStatusEnum.ENABLED
        kw.keyword.text = text
        kw.keyword.match_type = client.enums.KeywordMatchTypeEnum.EXACT
        ops.append(op)
    response = send(ops)
    if args.validate:
        print("validated only - nothing changed (%d operations)" % len(ops))
        return
    created = [r.ad_group_criterion_result.resource_name for r in response.mutate_operation_responses]
    previous = []
    if os.path.exists(BACKUP):
        with open(BACKUP) as f:
            previous = json.load(f)
    with open(BACKUP, "w") as f:
        json.dump(previous + created, f, indent=1)
    print("done: %d keywords added" % len(created))


if __name__ == "__main__":
    main()
