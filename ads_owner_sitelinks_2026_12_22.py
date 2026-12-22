"""Gives the India owner campaigns owner-intent sitelinks in place of the seeker, mislabelled and blog ones
(docs/plans/competitor-ads-transparency-gaps-2026-12.md, "Owner sitelink fix").

On every enabled owner campaign: the current campaign and ad group sitelink links are PAUSED (not removed) and six new sitelinks are
linked at campaign level. Seeker campaigns and any campaign not matched by KIND are left alone.

Run: python ads_owner_sitelinks_2026_12_22.py             dry run (read-only): what would be paused and linked
     python ads_owner_sitelinks_2026_12_22.py --validate  Google validates the batch, nothing changes
     python ads_owner_sitelinks_2026_12_22.py --apply     make the change, writes the backup file
     python ads_owner_sitelinks_2026_12_22.py --rollback  re-enable the paused links, pause the new ones
"""
import argparse
import json
import os
import urllib.request

from google.ads.googleads.errors import GoogleAdsException

from ads_setup_conversions import make_client

CID = "4214066478"
BACKUP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ads_owner_sitelinks_2026_12_22_backup.json")
SITE = "https://www.bhavano.com"

# key: (link text <= 25, description 1 <= 35, description 2 <= 35, path)
LINKS = {
    "post": ("Post Your Property", "Sell, rent out or lease", "Add photos from your phone", "/post"),
    "plans": ("Plans For Owners", "3 active ads on the free plan", "Feature an ad to get more views", "/premium"),
    "checks": ("How Listings Are Checked", "Price and duplicate photo checks", "Sign-in needed to post an ad", "/trust"),
    "contact": ("Contact Us", "Help with posting your ad", "Email or WhatsApp support", "/contact"),
    "write": ("Write A Better Ad", "What to include in your listing", "Photos, title and details",
              "/blog/write-a-property-listing-that-gets-enquiries"),
    "sell": ("How To Sell Your Home", "Step-by-step guide for owners", "Papers, pricing and buyers",
             "/blog/how-to-sell-your-house-or-flat-online"),
    "tenants": ("Find Reliable Tenants", "A guide for owners renting out", "What to ask before you agree",
                "/blog/how-to-find-reliable-tenants"),
}
CORE = ["post", "plans", "checks", "contact"]
KIND = [  # campaign name substring -> sitelinks
    ("Sell Property", CORE + ["write", "sell"]),
    ("Rent Out Property", CORE + ["write", "tenants"]),
    ("Lease Property", CORE + ["write", "tenants"]),
    ("Generic Post Ad", CORE + ["sell", "tenants"]),
]


def keys_for(campaign_name):
    return next((keys for part, keys in KIND if part in campaign_name), None)


def check_links():
    for key, (text, d1, d2, path) in LINKS.items():
        if len(text) > 25 or len(d1) > 35 or len(d2) > 35:
            raise SystemExit("too long: %s (%d/%d/%d)" % (key, len(text), len(d1), len(d2)))
        req = urllib.request.Request(SITE + path, headers={"User-Agent": "sitelink-check"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            if resp.status != 200 or resp.geturl().rstrip("/") != SITE + path:
                raise SystemExit("bad landing page: %s -> %s %s" % (path, resp.status, resp.geturl()))


def current(ga):
    """Campaigns in scope, and their enabled sitelink links at campaign and ad group level."""
    camps = {}
    for r in ga.search(customer_id=CID, query="SELECT campaign.name, campaign.resource_name, campaign.status FROM campaign WHERE campaign.status = 'ENABLED'"):
        if keys_for(r.campaign.name):
            camps[r.campaign.name] = r.campaign.resource_name
    old = []
    for r in ga.search(customer_id=CID, query="""SELECT campaign.name, campaign.status, campaign_asset.resource_name, campaign_asset.status,
            asset.sitelink_asset.link_text, asset.final_urls FROM campaign_asset
            WHERE campaign_asset.field_type = 'SITELINK' AND campaign_asset.status = 'ENABLED' AND campaign.status = 'ENABLED'"""):
        if r.campaign.name in camps:
            old.append(dict(level="campaign", campaign=r.campaign.name, res=r.campaign_asset.resource_name,
                            text=r.asset.sitelink_asset.link_text, url=",".join(r.asset.final_urls)))
    for r in ga.search(customer_id=CID, query="""SELECT campaign.name, campaign.status, ad_group.name, ad_group.status, ad_group_asset.resource_name,
            ad_group_asset.status, asset.sitelink_asset.link_text, asset.final_urls FROM ad_group_asset
            WHERE ad_group_asset.field_type = 'SITELINK' AND ad_group_asset.status = 'ENABLED' AND ad_group.status = 'ENABLED'
            AND campaign.status = 'ENABLED'"""):
        if r.campaign.name in camps:
            old.append(dict(level="ad_group", campaign=r.campaign.name, group=r.ad_group.name, res=r.ad_group_asset.resource_name,
                            text=r.asset.sitelink_asset.link_text, url=",".join(r.asset.final_urls)))
    return camps, old


def status_op(client, level, res, status):
    op = client.get_type("MutateOperation")
    inner = op.campaign_asset_operation if level == "campaign" else op.ad_group_asset_operation
    inner.update.resource_name = res
    inner.update.status = client.enums.AssetLinkStatusEnum[status]
    inner.update_mask.paths.append("status")
    return op


def build_ops(client, camps, old):
    ops, temp = [], {}
    for i, key in enumerate(LINKS, 1):
        text, d1, d2, path = LINKS[key]
        op = client.get_type("MutateOperation")
        asset = op.asset_operation.create
        asset.resource_name = temp[key] = "customers/%s/assets/-%d" % (CID, i)
        asset.sitelink_asset.link_text = text
        asset.sitelink_asset.description1 = d1
        asset.sitelink_asset.description2 = d2
        asset.final_urls.append(SITE + path)
        ops.append(op)
    ops += [status_op(client, o["level"], o["res"], "PAUSED") for o in old]
    for name, res in sorted(camps.items()):
        for key in keys_for(name):
            op = client.get_type("MutateOperation")
            link = op.campaign_asset_operation.create
            link.campaign = res
            link.asset = temp[key]
            link.field_type = client.enums.AssetFieldTypeEnum.SITELINK
            ops.append(op)
    return ops


def mutate(client, ga, ops, validate_only):
    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    request.mutate_operations.extend(ops)
    request.validate_only = validate_only
    try:
        return ga.mutate(request=request)
    except GoogleAdsException as e:
        raise SystemExit("mutate failed:\n" + "\n".join("  %s" % er.message for er in e.failure.errors))


def main():
    ap = argparse.ArgumentParser()
    mode = ap.add_mutually_exclusive_group()
    for m in ("validate", "apply", "rollback"):
        mode.add_argument("--" + m, action="store_true")
    args = ap.parse_args()
    client = make_client()
    ga = client.get_service("GoogleAdsService")

    if args.rollback:
        with open(BACKUP, encoding="utf8") as f:
            b = json.load(f)
        ops = [status_op(client, "campaign", r, "PAUSED") for r in b["new"]]
        ops += [status_op(client, o["level"], o["res"], "ENABLED") for o in b["paused"]]
        mutate(client, ga, ops, False)
        print("rolled back: %d new links paused, %d old links re-enabled" % (len(b["new"]), len(b["paused"])))
        return

    check_links()
    camps, old = current(ga)
    print("new sitelinks:")
    for key, (text, d1, d2, path) in LINKS.items():
        print("  %-25s %s | %s -> %s" % (text, d1, d2, path))
    for name in sorted(camps):
        mine = [o for o in old if o["campaign"] == name]
        print("\n%s" % name)
        print("  link: %s" % ", ".join(LINKS[k][0] for k in keys_for(name)))
        for level in ("campaign", "ad_group"):
            rows = [o for o in mine if o["level"] == level]
            labels = sorted({"%s -> %s" % (o["text"], o["url"].replace(SITE, "") or "/") for o in rows})
            print("  pause %d %s links%s" % (len(rows), level, ":" if rows else ""))
            for label in labels:
                print("      " + label)
    new_links = sum(len(keys_for(n)) for n in camps)
    print("\n%d campaigns, %d links to pause, %d sitelinks to create, %d links to add" % (len(camps), len(old), len(LINKS), new_links))
    if not (args.validate or args.apply):
        return
    if args.apply and os.path.exists(BACKUP):
        raise SystemExit("backup already exists, this looks applied: " + BACKUP)

    ops = build_ops(client, camps, old)
    resp = mutate(client, ga, ops, args.validate)
    if args.validate:
        print("validated only, nothing changed (%d operations)" % len(ops))
        return
    new = [r.campaign_asset_result.resource_name for r in resp.mutate_operation_responses[-new_links:]]
    with open(BACKUP, "w", encoding="utf8") as f:
        json.dump(dict(new=new, paused=old), f, indent=1)
    print("applied. Backup: %s" % BACKUP)


if __name__ == "__main__":
    main()
