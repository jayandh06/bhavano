"""Replaces claims the product cannot back in live ad copy: "thousands of active ...", "Trusted by / India's trusted ...", "genuine" and "serious"
buyers or tenants, "Best Site to Post Property" (docs/plans/google-ads-keyword-audit-2026-10.md, "Unbacked claims, 2026-12-22").

Why: like "verified" (ads_remove_verified_claims.py) these imply numbers or vetting we do not have, and can be disapproved as misleading. "Best Place To List ..." headlines are
left alone on purpose: they echo a converting keyword ("best place to list apartment for rent").

Google cannot edit an ad's text, so, as for "verified", replacement ads are created and the old ones paused only once the replacement is approved. An ad group may have 3
enabled ads: where a group is full, ONE claim-bearing ad per run is paused at the same time its replacement is created (the group's other ads keep serving).
Rerun the default mode after --finish to replace the rest. Old ads are paused, never removed. Pins, URL and paths are copied.

Run: python ads_remove_unbacked_claims.py --dry-run     read-only: every replacement, and which groups are full
     python ads_remove_unbacked_claims.py --validate    Google validates the batch, nothing is created
     python ads_remove_unbacked_claims.py               create replacements (and swap in full groups)
     python ads_remove_unbacked_claims.py --status      approval of the replacements
     python ads_remove_unbacked_claims.py --finish      pause the old ads whose replacement is APPROVED
     python ads_remove_unbacked_claims.py --rollback     pause the replacements and re-enable old ads this script paused
"""
import argparse
import json
import os
import re
from collections import Counter, defaultdict

from google.ads.googleads.errors import GoogleAdsException

from ads_setup_conversions import make_client

CID = "4214066478"
BACKUP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ads_remove_unbacked_claims_backup.json")
CLAIM = re.compile(r"thousand|trusted|genuine|serious|best site", re.I)

HEADLINES = {
    "Best Site to Post Property": "Easy Site To Post Property",
    "India's Trusted Listing Site": "Listing Site For Owners",
    "India's Trusted Lease Site": "Lease Listing Site For Owners",
    "Get Genuine Leads Fast": "Get Direct Leads Fast",
    "Post Ad, Get Genuine Leads": "Post Ad, Get Direct Leads",
    "Get Genuine Tenant Leads": "Get Tenant Leads Directly",
    "Reach Genuine House Buyers": "Reach House Buyers Directly",
}
SENTENCES = [  # (pattern, replacement), applied in order to descriptions
    (r"India's trusted real estate classifieds site\.", "Real estate classifieds for owners across India."),
    (r"Zero platform fees, genuine leads only\.", "Zero platform fees, direct inquiries."),
    (r"Zero platform fees, no broker, genuine leads\.", "Zero platform fees, no broker, direct leads."),
    (r"Trusted by [a-z ]+?\.? Create your (lease )?listing now and start getting (buyer|tenant) calls( instantly)?\.?",
     lambda m: "Create your %slisting now. %ss message you directly." % (m.group(1) or "", m.group(2).capitalize())),
    (r"Reach thousands of active ([a-z ]+?) searching in your area today\.", r"Reach \1 searching in your city today."),
    (r"Reach thousands of active ([a-z ]+?) searching today\.", r"Reach \1 searching in your city today."),
    (r"Reach thousands of active ([a-z ]+?) today\.", r"Reach \1 in your city today."),
    (r"\b(genuine|serious) ", ""),
]


def fix_headline(t):
    return HEADLINES.get(t) or re.sub(r"\b(Genuine|Serious) ", "", t)


def fix_description(t):
    for pat, rep in SENTENCES:
        t = re.sub(pat, rep, t)
    return re.sub(r"\s{2,}", " ", t).strip()


def load():
    if os.path.exists(BACKUP):
        with open(BACKUP, encoding="utf8") as f:
            return json.load(f)
    return dict(ads=[])


def save(b):
    with open(BACKUP, "w", encoding="utf8") as f:
        json.dump(b, f, indent=1)


def plan(ga):
    done = {x["old"] for x in load()["ads"]}
    impr = {r.ad_group_ad.resource_name: r.metrics.impressions for r in ga.search(customer_id=CID, query="""
        SELECT ad_group_ad.resource_name, metrics.impressions FROM ad_group_ad WHERE segments.date DURING LAST_30_DAYS""")}
    groups = defaultdict(list)
    for r in ga.search(customer_id=CID, query="""
        SELECT campaign.name, ad_group.name, ad_group.resource_name, ad_group_ad.resource_name, ad_group_ad.ad.final_urls,
               ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions,
               ad_group_ad.ad.responsive_search_ad.path1, ad_group_ad.ad.responsive_search_ad.path2
        FROM ad_group_ad WHERE campaign.status = 'ENABLED' AND ad_group.status = 'ENABLED' AND ad_group_ad.status = 'ENABLED'"""):
        a = r.ad_group_ad.ad.responsive_search_ad
        groups[r.ad_group.resource_name].append(dict(
            camp=r.campaign.name, group=r.ad_group.name, group_res=r.ad_group.resource_name, res=r.ad_group_ad.resource_name,
            url=list(r.ad_group_ad.ad.final_urls)[0], path1=a.path1, path2=a.path2, impr=impr.get(r.ad_group_ad.resource_name, 0),
            heads=[(h.text, h.pinned_field.name) for h in a.headlines], descs=[(d.text, d.pinned_field.name) for d in a.descriptions]))
    steps, blocked = [], []
    for g, ads in groups.items():
        todo = sorted((a for a in ads if a["res"] not in done and any(CLAIM.search(t) for t, _ in a["heads"] + a["descs"])), key=lambda a: a["impr"])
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
            seen, heads = set(), []
            for t, pin in a["heads"]:
                t = fix_headline(t)
                if t.lower() not in seen:
                    seen.add(t.lower())
                    heads.append((t, pin))
            descs = [(fix_description(t), pin) for t, pin in a["descs"]]
            a["new_heads"], a["new_descs"] = heads, descs
            steps.append(a)
    return steps, blocked


def main():
    ap = argparse.ArgumentParser()
    mode = ap.add_mutually_exclusive_group()
    for m in ("dry-run", "validate", "status", "finish", "rollback"):
        mode.add_argument("--" + m, action="store_true")
    args = ap.parse_args()
    client = make_client()
    ga = client.get_service("GoogleAdsService")
    if args.status or args.finish or args.rollback:
        return phase2(client, ga, args)

    steps, blocked = plan(ga)
    problems = []
    for s in steps:
        lab = "%s / %s" % (s["camp"], s["group"][:28])
        problems += ["%s: headline too long (%d): %s" % (lab, len(t), t) for t, _ in s["new_heads"] if len(t) > 30]
        problems += ["%s: description too long (%d): %s" % (lab, len(t), t) for t, _ in s["new_descs"] if len(t) > 90]
        problems += ["%s: still has a claim: %s" % (lab, t) for t, _ in s["new_heads"] + s["new_descs"] if CLAIM.search(t) and "best place" not in t.lower()]
        if len(s["new_heads"]) < 3 or len(s["new_descs"]) < 2:
            problems.append("%s: too few headlines or descriptions" % lab)
    if problems:
        raise SystemExit("not sending anything:\n  " + "\n  ".join(sorted(set(problems))))

    changed = Counter()
    for s in steps:
        for (o, _), (n, _) in zip(s["heads"], s["new_heads"]):
            if o != n:
                changed["H: %s -> %s" % (o, n)] += 1
        for (o, _), (n, _) in zip(s["descs"], s["new_descs"]):
            if o != n:
                changed["D: %s -> %s" % (o, n)] += 1
    for k, v in sorted(changed.items()):
        print("%2d x %s" % (v, k))
    print("\nads to replace now: %d (%d by swap in a full group); left for a later run: %d" % (len(steps), sum(s["swap"] for s in steps), len(blocked)))
    if args.dry_run or not steps:
        return

    ops = []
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
        rsa.path1, rsa.path2 = s["path1"], s["path2"]
        ops.append(op)
    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    request.mutate_operations.extend(ops)
    request.validate_only = args.validate
    try:
        resp = ga.mutate(request=request)
    except GoogleAdsException as e:
        raise SystemExit("mutate failed:\n" + "\n".join("  %s" % er.message for er in e.failure.errors))
    if args.validate:
        print("validated only, nothing created (%d operations)" % len(ops))
        return
    b = load()
    new_results, i = [], 0
    for s in steps:
        i += 1 if s["swap"] else 0
        new_results.append(resp.mutate_operation_responses[i].ad_group_ad_result.resource_name)
        i += 1
    for s, new in zip(steps, new_results):
        b["ads"].append(dict(old=s["res"], new=new, swapped=s["swap"], campaign=s["camp"], group=s["group"]))
    save(b)
    print("created %d ads, %d old ads paused by swap. Backup: %s" % (len(steps), sum(s["swap"] for s in steps), BACKUP))


def phase2(client, ga, args):
    b = load()

    def status(res):
        r = next(iter(ga.search(customer_id=CID, query=f"""
            SELECT ad_group_ad.policy_summary.approval_status, ad_group_ad.status FROM ad_group_ad WHERE ad_group_ad.resource_name = '{res}'""")), None)
        return (r.ad_group_ad.policy_summary.approval_status.name, r.ad_group_ad.status.name) if r else ("MISSING", "MISSING")

    st = [(x, status(x["new"]), status(x["old"])) for x in b["ads"]]
    if args.status:
        print("replacements:", dict(Counter(s[0] for _, s, _ in st)), "| swapped:", sum(x["swapped"] for x, _, _ in st))
        return
    ops = []

    def pause(res, status_name):
        op = client.get_type("MutateOperation")
        u = op.ad_group_ad_operation.update
        u.resource_name = res
        u.status = client.enums.AdGroupAdStatusEnum[status_name]
        op.ad_group_ad_operation.update_mask.paths.append("status")
        ops.append(op)

    for x, new, old in st:
        if args.rollback:
            pause(x["new"], "PAUSED")
            if x["swapped"]:
                pause(x["old"], "ENABLED")
        elif new == ("APPROVED", "ENABLED") and old[1] == "ENABLED":
            pause(x["old"], "PAUSED")
        elif old[1] == "ENABLED":
            print("keeping the old ad (replacement %s/%s): %s / %s" % (new[0], new[1], x["campaign"], x["group"][:30]))
    if not ops:
        print("nothing to do")
        return
    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    request.mutate_operations.extend(ops)
    ga.mutate(request=request)
    print("%s: %d operations" % ("rolled back" if args.rollback else "phase 2 done", len(ops)))


if __name__ == "__main__":
    main()
