"""Takes "Zero Fees" wording out of live India ads (posting costs Rs 99) and adds headlines for keywords with below-average ad relevance
(docs/plans/google-ads-keyword-audit-2026-10.md, "Zero Fees wording and ad relevance, 2026-12-22"). Owner approved 2026-12-22.

As in ads_remove_unbacked_claims.py: replacement ads are created and the old ones paused only once the replacement is approved. An ad group may
have 3 enabled ads, so a full group swaps one ad per run; rerun after --finish. Old ads are paused, never removed.

Run: python ads_zero_fee_headlines_2026_12_22.py --dry-run     read-only: every change
     python ads_zero_fee_headlines_2026_12_22.py --validate    Google validates the batch, nothing is created
     python ads_zero_fee_headlines_2026_12_22.py               create replacements and fix the "Plans For Owners" sitelink
     python ads_zero_fee_headlines_2026_12_22.py --status      approval of the replacements
     python ads_zero_fee_headlines_2026_12_22.py --finish      pause the old ads whose replacement is APPROVED
     python ads_zero_fee_headlines_2026_12_22.py --paths       edit, in place, the replacements whose display path says "free" (--paths --validate first)
     python ads_zero_fee_headlines_2026_12_22.py --rollback    pause the replacements and re-enable old ads this script paused
"""
import argparse
import os
import re
from collections import Counter, defaultdict

from google.ads.googleads.errors import GoogleAdsException

import ads_remove_unbacked_claims as base
from ads_setup_conversions import make_client

CID = base.CID
base.BACKUP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ads_zero_fee_headlines_2026_12_22_backup.json")
CLAIM = re.compile(r"zero fee|zero platform fee", re.I)

HEADLINES = {
    "Rent Property, Zero Fees": "Rent My Property Online",
    "Sell Property, Zero Fees": "List Property For Sale",
    "List Property, Zero Fees": "List Your Property Online",
    "Zero Fee Listing Site": "Owner Listing Site",
    "Rent Shop, Zero Fees": "List Your Shop For Rent",
    "Sell Shop, Zero Fees": "List Your Shop For Sale",
    "Lease Shop, Zero Fees": "List Your Shop For Lease",
    "Rent Villa, Zero Fees": "List Your Villa For Rent",
    "PG Rooms, Zero Fees": "List Your PG Rooms",
    "Sell Land, Zero Fees": "List Your Land For Sale",
    "Sell House, Zero Fees": "Post Your House For Sale",
    "Sell Apartment, Zero Fees": "List Your Flat For Sale",
    "Lease House, Zero Fees": "List Your House For Lease",
    "Zero Platform Fees": "Direct Owner Listings",
}
DESCRIPTIONS = [  # (pattern, replacement), applied in order
    (r"Zero platform fees — just real (tenant|buyer) inquiries\.", lambda m: "%ss contact you directly, no brokerage." % m.group(1).capitalize()),
    (r"Zero platform fees to post\.", "Post in minutes."),
    (r"Post your property ad on Bhavano\.com\. Zero platform fees, direct inquiries\.", "Post your property ad on Bhavano.com and get direct inquiries."),
    (r"Zero platform fees, no broker, direct leads\.", "No broker, direct leads."),
    (r" Zero platform fees\.", ""),
]
# (campaign prefixes, ad group number) -> headlines to add in priority order, and headlines that may be dropped to make room
RENT, SELL = ("Metro-Rent Out", "Other-Metro-Rent Out"), ("Metro-Sell", "Other-Metro-Sell")
RELEVANCE = {
    (RENT, "2.1"): (["Rent My Property Online", "Property Post For Rent", "Advertise Property For Rent", "Post Property For Rent", "Property Listing For Rent",
                     "Want To Rent Your Property?", "Rent Out In {LOCATION(City):Your City}"], ["Renting Made Simple", "Rental Listing In Minutes", "Find Tenants Fast"]),
    (RENT, "2.4"): (["Rent My Commercial Property", "Renting My Property? Post Ad", "I Want To Rent My Property"],
                    ["Commercial Renting Simplified", "Quick Commercial Ad Posting", "Post Ad, Get Real Inquiries"]),
    (RENT, "2.6"): (["List My Coworking Space"], ["Coworking Renting Made Simple"]),
    (SELL, "1.1"): (["List Property For Sale", "Advertise Property For Sale", "Sell Property In {LOCATION(City):Your City}"],
                    ["Sell Property in simple Steps", "Sell Smart, Sell Direct"]),
}
# display path (path2) that says "free" -> what it becomes; the landing page is unaffected
PATHS = {"free-ads": "property", "rent-free": "rent", "sale-free": "sale"}
SITELINK, OLD_LINE, NEW_LINE = "Plans For Owners", "3 active ads on the free plan", "Plans for more active ads"


def shown_length(t):
    return len(re.sub(r"\{LOCATION\(City\):([^}]*)\}", r"\1", t))


def new_headlines(camp, group, heads):
    seen, out = set(), []
    for t, pin in heads:
        t = HEADLINES.get(t, t)
        if t.lower() not in seen:
            seen.add(t.lower())
            out.append((t, pin))
    for (prefixes, num), (add, drop) in RELEVANCE.items():
        if not (camp.startswith(prefixes) and group.startswith("Ad Group %s " % num)):
            continue
        for new in add:
            if new.lower() in {t.lower() for t, _ in out}:
                continue
            if len(out) >= 15:
                victim = next((i for d in drop for i, (t, pin) in enumerate(out) if t == d and pin == "UNSPECIFIED"), None)
                if victim is None:
                    break
                out.pop(victim)
            out.append((new, "UNSPECIFIED"))
    return out


def new_description(t):
    for pat, rep in DESCRIPTIONS:
        t = re.sub(pat, rep, t)
    return t.strip()


def plan(ga):
    done = {x[k] for x in base.load()["ads"] for k in ("old", "new")}
    impr = {r.ad_group_ad.resource_name: r.metrics.impressions for r in ga.search(customer_id=CID, query="""
        SELECT ad_group_ad.resource_name, metrics.impressions FROM ad_group_ad WHERE segments.date DURING LAST_30_DAYS""")}
    groups = defaultdict(list)
    for r in ga.search(customer_id=CID, query="""
        SELECT campaign.name, ad_group.name, ad_group.resource_name, ad_group_ad.resource_name, ad_group_ad.ad.final_urls,
               ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions,
               ad_group_ad.ad.responsive_search_ad.path1, ad_group_ad.ad.responsive_search_ad.path2
        FROM ad_group_ad WHERE campaign.status = 'ENABLED' AND ad_group.status = 'ENABLED' AND ad_group_ad.status = 'ENABLED'"""):
        a = r.ad_group_ad.ad.responsive_search_ad
        ad = dict(camp=r.campaign.name, group=r.ad_group.name, group_res=r.ad_group.resource_name, res=r.ad_group_ad.resource_name,
                  url=list(r.ad_group_ad.ad.final_urls)[0], path1=a.path1, path2=a.path2, impr=impr.get(r.ad_group_ad.resource_name, 0),
                  heads=[(h.text, h.pinned_field.name) for h in a.headlines], descs=[(d.text, d.pinned_field.name) for d in a.descriptions])
        ad["new_heads"] = new_headlines(ad["camp"], ad["group"], ad["heads"])
        ad["new_descs"] = [(new_description(t), pin) for t, pin in ad["descs"]]
        ad["claim"] = any(CLAIM.search(t) for t, _ in ad["heads"] + ad["descs"])
        groups[r.ad_group.resource_name].append(ad)
    steps, blocked = [], []
    for ads in groups.values():
        todo = [a for a in ads if a["res"] not in done and (a["new_heads"] != a["heads"] or a["new_descs"] != a["descs"])]
        todo.sort(key=lambda a: (not a["claim"], a["impr"]))  # ads with the false claim first
        room, swapped = 3 - len(ads), False
        for a in todo:
            if room > 0:
                room -= 1
                a["swap"] = False
            elif not swapped and len(ads) >= 2:
                swapped, a["swap"] = True, True
            else:
                blocked.append(a)
                continue
            steps.append(a)
    return steps, blocked


def sitelink_ops(client, ga):
    ops = {}
    for r in ga.search(customer_id=CID, query="""
        SELECT asset.resource_name, asset.sitelink_asset.link_text, asset.sitelink_asset.description1, asset.sitelink_asset.description2
        FROM asset WHERE asset.type = 'SITELINK'"""):
        s = r.asset.sitelink_asset
        for field in ("description1", "description2"):
            if s.link_text == SITELINK and getattr(s, field) == OLD_LINE:
                op = client.get_type("MutateOperation")
                u = op.asset_operation.update
                u.resource_name = r.asset.resource_name
                setattr(u.sitelink_asset, field, NEW_LINE)
                op.asset_operation.update_mask.paths.append("sitelink_asset." + field)
                ops[r.asset.resource_name] = op
    return list(ops.values())


def fix_paths(client, ga, validate):
    ours = {x["new"] for x in base.load()["ads"]}
    ops = []
    for r in ga.search(customer_id=CID, query="""
        SELECT ad_group_ad.resource_name, ad_group_ad.ad.resource_name, ad_group_ad.ad.responsive_search_ad.path2
        FROM ad_group_ad WHERE ad_group_ad.status = 'ENABLED'"""):
        a = r.ad_group_ad
        path = a.ad.responsive_search_ad.path2
        if a.resource_name in ours and path in PATHS:
            op = client.get_type("AdOperation")
            op.update.resource_name = a.ad.resource_name
            op.update.responsive_search_ad.path2 = PATHS[path]
            op.update_mask.paths.append("responsive_search_ad.path2")
            ops.append(op)
    print("replacement ads with a 'free' display path: %d" % len(ops))
    if not ops:
        return
    request = client.get_type("MutateAdsRequest")
    request.customer_id = CID
    request.operations.extend(ops)
    request.validate_only = validate
    try:
        client.get_service("AdService").mutate_ads(request=request)
    except GoogleAdsException as e:
        raise SystemExit("mutate failed:\n" + "\n".join("  %s" % er.message for er in e.failure.errors))
    print("validated only, nothing changed" if validate else "edited %d ads" % len(ops))


def main():
    ap = argparse.ArgumentParser()
    mode = ap.add_mutually_exclusive_group()
    for m in ("dry-run", "validate", "status", "finish", "rollback"):
        mode.add_argument("--" + m, action="store_true")
    ap.add_argument("--paths", action="store_true")
    args = ap.parse_args()
    client = make_client()
    ga = client.get_service("GoogleAdsService")
    if args.paths:
        return fix_paths(client, ga, args.validate)
    if args.status or args.finish or args.rollback:
        return base.phase2(client, ga, args)

    steps, blocked = plan(ga)
    problems, changes = [], Counter()
    for s in steps:
        lab = "%s / %s" % (s["camp"], s["group"][:28])
        problems += ["%s: headline too long: %s" % (lab, t) for t, _ in s["new_heads"] if shown_length(t) > 30]
        problems += ["%s: description too long: %s" % (lab, t) for t, _ in s["new_descs"] if len(t) > 90]
        problems += ["%s: still has a fee claim: %s" % (lab, t) for t, _ in s["new_heads"] + s["new_descs"] if CLAIM.search(t)]
        if len(s["new_heads"]) > 15:
            problems.append("%s: more than 15 headlines" % lab)
        for kind, old, new in (("H", s["heads"], s["new_heads"]), ("D", s["descs"], s["new_descs"])):
            o, n = [t for t, _ in old], [t for t, _ in new]
            changes.update("%s - %s" % (kind, t) for t in o if t not in n)
            changes.update("%s + %s" % (kind, t) for t in n if t not in o)
    if problems:
        raise SystemExit("not sending anything:\n  " + "\n  ".join(sorted(set(problems))))
    for k, v in sorted(changes.items()):
        print("%2d x %s" % (v, k))
    links = sitelink_ops(client, ga)
    print("\nads to replace now: %d (%d by swap in a full group); left for a later run: %d (%d with the fee claim); sitelinks to edit: %d"
          % (len(steps), sum(s["swap"] for s in steps), len(blocked), sum(a["claim"] for a in blocked), len(links)))
    if args.dry_run:
        return

    ops, created_at = [], []
    for s in steps:
        if s["swap"]:
            op = client.get_type("MutateOperation")
            u = op.ad_group_ad_operation.update
            u.resource_name = s["res"]
            u.status = client.enums.AdGroupAdStatusEnum.PAUSED
            op.ad_group_ad_operation.update_mask.paths.append("status")
            ops.append(op)
        op = client.get_type("MutateOperation")
        aga = op.ad_group_ad_operation.create
        aga.ad_group = s["group_res"]
        aga.status = client.enums.AdGroupAdStatusEnum.ENABLED
        aga.ad.final_urls.append(s["url"])
        rsa = aga.ad.responsive_search_ad
        for texts, field in ((s["new_heads"], rsa.headlines), (s["new_descs"], rsa.descriptions)):
            for text, pin in texts:
                t = client.get_type("AdTextAsset")
                t.text = text
                if pin != "UNSPECIFIED":
                    t.pinned_field = client.enums.ServedAssetFieldTypeEnum[pin]
                field.append(t)
        rsa.path1, rsa.path2 = s["path1"], PATHS.get(s["path2"], s["path2"])
        created_at.append(len(ops))
        ops.append(op)
    ops += links
    if not ops:
        print("nothing to do")
        return
    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    request.mutate_operations.extend(ops)
    request.validate_only = args.validate
    try:
        resp = ga.mutate(request=request)
    except GoogleAdsException as e:
        raise SystemExit("mutate failed:\n" + "\n".join("  %s %s" % (er.message, er.trigger.string_value) for er in e.failure.errors))
    if args.validate:
        print("validated only, nothing changed (%d operations)" % len(ops))
        return
    b = base.load()
    for s, i in zip(steps, created_at):
        b["ads"].append(dict(old=s["res"], new=resp.mutate_operation_responses[i].ad_group_ad_result.resource_name, swapped=s["swap"], campaign=s["camp"], group=s["group"]))
    base.save(b)
    print("created %d ads, %d old ads paused by swap, %d sitelinks edited. Backup: %s" % (len(steps), sum(s["swap"] for s in steps), len(links), base.BACKUP))


if __name__ == "__main__":
    main()
