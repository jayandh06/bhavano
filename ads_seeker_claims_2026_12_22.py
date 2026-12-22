"""Replaces seeker sitelink descriptions that claim "verified" listings or "property experts" (neither is backed by the product).

Google Ads cannot edit sitelink text, so this works in two phases:
  1. (--apply) create replacement sitelinks and link them wherever the old ones are linked. Old links stay.
  2. (--finish) once Google approves a replacement, PAUSE the old link (never removed).

Run with no flag for a read-only dry run; --validate, --apply, --status, --finish, --rollback (removes the replacement links, re-enables paused old ones).
"""

import argparse
import json
import os

from ads_setup_conversions import make_client

CID = "4214066478"
BACKUP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ads_seeker_claims_2026_12_22_backup.json")

# old description1 -> (new description1, new description2 or None to keep)
NEW = {
    "Talk to our property experts": ("Questions about your search?", "Write to the Bhavano team"),
    "Browse Verified Rental": ("Browse Homes For Rent", None),
    "Explore Verified Apartments & Flats": ("Explore Apartments & Flats", None),
    "Browse Verified Single And Shared": ("Browse Single And Shared Rooms", None),
}

# link table -> (operation field, attribute naming the parent)
LEVELS = {
    "campaign_asset": ("campaign_asset_operation", "campaign"),
    "ad_group_asset": ("ad_group_asset_operation", "ad_group"),
}


def old_links(ga):
    for table, (_, parent) in LEVELS.items():
        extra = ", ad_group.status, ad_group.resource_name" if table == "ad_group_asset" else ""
        for r in ga.search(customer_id=CID, query=f"""
            SELECT campaign.name, campaign.status, campaign.resource_name{extra}, {table}.status, {table}.resource_name,
                   asset.resource_name, asset.final_urls, asset.sitelink_asset.link_text, asset.sitelink_asset.description1, asset.sitelink_asset.description2
            FROM {table} WHERE {table}.field_type = 'SITELINK' AND {table}.status = 'ENABLED' AND campaign.status = 'ENABLED'"""):
            s = r.asset.sitelink_asset
            if s.description1 not in NEW:
                continue
            d1, d2 = NEW[s.description1]
            yield dict(table=table, campaign=r.campaign.name, parent=getattr(r, parent).resource_name, old_link=getattr(r, table).resource_name,
                       old_asset=r.asset.resource_name, urls=list(r.asset.final_urls), text=s.link_text, old_d1=s.description1, d1=d1, d2=d2 or s.description2)


def mutate(client, ga, ops, validate=False):
    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    request.mutate_operations.extend(ops)
    request.validate_only = validate
    return ga.mutate(request=request)


def create(client, ga, links, validate):
    assets = client.get_service("AssetService")
    ops, made = [], {}
    for x in links:
        if x["old_asset"] not in made:
            made[x["old_asset"]] = assets.asset_path(CID, -(len(made) + 1))
            op = client.get_type("MutateOperation")
            a = op.asset_operation.create
            a.resource_name = made[x["old_asset"]]
            a.final_urls.extend(x["urls"])
            a.sitelink_asset.link_text = x["text"]
            a.sitelink_asset.description1 = x["d1"]
            a.sitelink_asset.description2 = x["d2"]
            ops.append(op)
    first_link = len(ops)
    for x in links:
        field, parent = LEVELS[x["table"]]
        op = client.get_type("MutateOperation")
        link = getattr(op, field).create
        setattr(link, parent, x["parent"])
        link.asset = made[x["old_asset"]]
        link.field_type = client.enums.AssetFieldTypeEnum.SITELINK
        ops.append(op)
    resp = mutate(client, ga, ops, validate)
    if validate:
        print("validated only - nothing created (%d operations)" % len(ops))
        return
    new_assets = {old: resp.mutate_operation_responses[i].asset_result.resource_name for i, old in enumerate(made)}
    for x, r in zip(links, resp.mutate_operation_responses[first_link:]):
        x["new_link"] = getattr(r, x["table"] + "_result").resource_name
        x["new_asset"] = new_assets[x["old_asset"]]
        x["paused"] = False
    save(links)
    print("created %d sitelinks on %d links; old links untouched. Run --status, then --finish." % (len(made), len(links)))


def save(links):
    with open(BACKUP, "w", encoding="utf8") as f:
        json.dump(links, f, indent=1)


def approval(ga, resource):
    rows = ga.search(customer_id=CID, query=f"SELECT asset.policy_summary.approval_status, asset.policy_summary.review_status FROM asset WHERE asset.resource_name = '{resource}'")
    p = next(iter(rows)).asset.policy_summary
    return p.approval_status.name, p.review_status.name


def set_status(client, x, key, status):
    field, _ = LEVELS[x["table"]]
    op = client.get_type("MutateOperation")
    u = getattr(op, field).update
    u.resource_name = x[key]
    u.status = client.enums.AssetLinkStatusEnum[status]
    getattr(op, field).update_mask.paths.append("status")
    return op


def main():
    ap = argparse.ArgumentParser()
    mode = ap.add_mutually_exclusive_group()
    for m in ("validate", "apply", "status", "finish", "rollback"):
        mode.add_argument("--" + m, action="store_true")
    args = ap.parse_args()
    client = make_client()
    ga = client.get_service("GoogleAdsService")

    if args.status or args.finish or args.rollback:
        with open(BACKUP, encoding="utf8") as f:
            links = json.load(f)
        states = {x["new_asset"]: approval(ga, x["new_asset"]) for x in links}
        for x in links:
            print("%s | %s | %s | old paused: %s" % (x["text"], x["d1"], "/".join(states[x["new_asset"]]), x["paused"]))
        if args.status:
            return
        if args.finish:
            ready = [x for x in links if not x["paused"] and states[x["new_asset"]][0] in ("APPROVED", "APPROVED_LIMITED")]
            if ready:
                mutate(client, ga, [set_status(client, x, "old_link", "PAUSED") for x in ready])
                for x in ready:
                    x["paused"] = True
                save(links)
            print("paused %d old links; %d still waiting" % (len(ready), sum(not x["paused"] for x in links)))
        else:
            ops = [set_status(client, x, "old_link", "ENABLED") for x in links if x["paused"]]
            for x in links:
                field, _ = LEVELS[x["table"]]
                op = client.get_type("MutateOperation")
                getattr(op, field).remove = x["new_link"]
                ops.append(op)
            mutate(client, ga, ops)
            print("rolled back: %d operations" % len(ops))
        return

    if args.apply and os.path.exists(BACKUP):
        raise SystemExit("already applied (backup exists); use --status / --finish")
    links = list(old_links(ga))
    for x in links:
        print("%s | %s | %s: %s -> %s / %s" % (x["table"], x["campaign"], x["text"], x["old_d1"], x["d1"], x["d2"]))
    too_long = [t for x in links for t in (x["d1"], x["d2"]) if len(t) > 35]
    if too_long:
        raise SystemExit("too long: %s" % too_long)
    if links and (args.validate or args.apply):
        create(client, ga, links, args.validate)


if __name__ == "__main__":
    main()
