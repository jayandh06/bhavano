"""One extra responsive ad in the six House/Apartment, Villa and Commercial ad groups of the two Rent Out campaigns, with headlines for the
keywords still rated below average on ad relevance (docs/plans/google-ads-keyword-audit-2026-10.md, "Rent Out ad relevance, 2026-12-23").

The ads of 2026-12-22 cover the biggest weak keywords. These cover the rest: "post apartment / flat / my property for rent", "how to put house
on rent online", "find tenants for ...", "put my house on rent", "rent my shop", "rent out my commercial property". Existing ads are untouched.

Run: python ads_rent_out_relevance_2026_12_23.py             read-only: prints the drafts, Google validates them, nothing is created
     python ads_rent_out_relevance_2026_12_23.py --apply     creates the ads (enabled)
     python ads_rent_out_relevance_2026_12_23.py --status    approval, strength and impressions of these ads
     python ads_rent_out_relevance_2026_12_23.py --rollback  pauses these ads (display path ends in list-online)
"""
import re
import sys

from google.ads.googleads.errors import GoogleAdsException

from ads_setup_conversions import make_client

CID = "4214066478"
PATH2 = "list-online"
CITY = "{LOCATION(City):Your City}"  # the searcher's own city, or "Your City" when unknown or too long
UNBACKED = re.compile(r"\b(thousands|trusted|verified|genuine|serious|free|zero|best)\b", re.I)

HOME = (["Post Property For Rent", "Rent My Property Online", "Post Apartment For Rent", "Post My Property For Rent", "Post Flat For Rent",
         "Put House On Rent Online", "How To Post Property For Rent", "Find Tenants For Your Property", "Property Listing For Rent",
         "Post House For Rent", "Rent My House Online", "Give Your Flat On Rent", "Rent Out Your Property", "Post Rental In " + CITY,
         "Tenants Contact You Directly"],
        ["Post your property for rent on Bhavano. No broker, tenants contact you directly.",
         "Put your house, flat or apartment on rent online. Add photos and details in minutes.",
         "Want to find tenants for your rental property? Reach renters searching in your city.",
         "No commission, no brokerage. Go Featured for more views."])
HOUSE = (["Put My House On Rent", "Give My House On Rent", "Post House For Rent", "Post House Rental Ad", "Rent Out My House", "List My House For Rent",
          "Independent House For Rent", "List Independent House", "Rent Out Your Villa", "List Villa For Rent", "Find Tenants For My House",
          "Put House On Rent Online", "Rent Out In " + CITY, "Reach Tenants In Your City", "Tenants Contact You Directly"],
         ["Put your house on rent with Bhavano. No broker, tenants contact you directly.",
          "Post your independent house, villa or bungalow for rent. Add photos in minutes.",
          "Want to give your house on rent? Reach tenants searching in your city.",
          "No commission, no brokerage. Go Featured for more views."])
COMMERCIAL = (["Rent Out Commercial Property", "Rent My Commercial Property", "I Want To Rent My Property", "Renting My Property?", "Rent Your Property Online",
               "Rent My Shop", "Rent Out My Shop", "Post Shop For Rent", "Rent My Office Space", "Rent Out Office Or Showroom",
               "List Commercial Space For Rent", "Find Commercial Tenants", "Rent Out Your Property", "Rent Out In " + CITY, "Tenants Contact You Directly"],
              ["Post your commercial property for rent on Bhavano. Tenants contact you directly.",
               "Rent out your shop, office, showroom or warehouse. Add photos and details in minutes.",
               "Want to rent your property? Reach tenants searching in your city.",
               "No commission, no brokerage. Go Featured for more views."])

METRO, OTHER = "Metro-Rent Out Property (Owners)", "Other-Metro-Rent Out Property (Owners)"
TARGETS = [(METRO, 199595834373, HOME), (OTHER, 198875640405, HOME), (METRO, 201241519122, HOUSE), (OTHER, 198875640445, HOUSE),
           (METRO, 199363402229, COMMERCIAL), (OTHER, 198875640645, COMMERCIAL)]
OURS = f"campaign.name IN ('{METRO}', '{OTHER}') AND ad_group_ad.ad.responsive_search_ad.path2 = '{PATH2}'"


def shown_length(t):
    return len(re.sub(r"\{LOCATION\(City\):([^}]*)\}", r"\1", t))


def problems(heads, descs):
    return ([f"too long: {h}" for h in heads if shown_length(h) > 30] + [f"too long: {d}" for d in descs if len(d) > 90]
            + [f"unbacked claim: {t}" for t in heads + descs if UNBACKED.search(t)]
            + (["duplicate headline"] if len({h.lower() for h in heads}) != len(heads) else [])
            + (["wrong number of lines"] if len(heads) > 15 or len(descs) > 4 else []))


def main():
    apply, rollback = "--apply" in sys.argv, "--rollback" in sys.argv
    sys.stdout.reconfigure(encoding="utf-8")
    client = make_client()
    ga = client.get_service("GoogleAdsService")
    if "--status" in sys.argv:
        for r in ga.search(customer_id=CID, query="SELECT campaign.name, ad_group.name, ad_group_ad.ad.id, ad_group_ad.status, ad_group_ad.ad_strength, "
                           f"ad_group_ad.policy_summary.approval_status, ad_group_ad.policy_summary.review_status, metrics.impressions FROM ad_group_ad WHERE {OURS}"):
            a = r.ad_group_ad
            print(f"{r.campaign.name[:22]:22} {r.ad_group.name[:44]:44} {a.ad.id} {a.status.name} {a.policy_summary.review_status.name} "
                  f"{a.policy_summary.approval_status.name} strength {a.ad_strength.name} impressions {r.metrics.impressions}")
        return
    ops = []
    if rollback:
        for r in ga.search(customer_id=CID, query=f"SELECT ad_group_ad.resource_name FROM ad_group_ad WHERE ad_group_ad.status = 'ENABLED' AND {OURS}"):
            op = client.get_type("MutateOperation")
            u = op.ad_group_ad_operation.update
            u.resource_name = r.ad_group_ad.resource_name
            u.status = client.enums.AdGroupAdStatusEnum.PAUSED
            op.ad_group_ad_operation.update_mask.paths.append("status")
            ops.append(op)
    for camp, group_id, (heads, descs) in [] if rollback else TARGETS:
        bad = problems(heads, descs)
        if bad:
            raise SystemExit(f"not sending anything, {group_id}: {bad}")
        rows = list(ga.search(customer_id=CID, query=f"""
            SELECT ad_group.name, ad_group.resource_name, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.path1,
                   ad_group_ad.ad.responsive_search_ad.path2 FROM ad_group_ad
            WHERE ad_group.id = {group_id} AND campaign.name = '{camp}' AND ad_group.status = 'ENABLED' AND ad_group_ad.status = 'ENABLED'"""))
        if not rows or len(rows) >= 3 or any(r.ad_group_ad.ad.responsive_search_ad.path2 == PATH2 for r in rows):
            print(f"SKIP {camp} / {group_id}: {'no enabled ad' if not rows else 'already has this ad, or 3 enabled ads'}")
            continue
        url = rows[0].ad_group_ad.ad.final_urls[0]
        print(f"{camp} / {rows[0].ad_group.name} -> {url} ({len(rows)} enabled now)\n  " + " | ".join(heads))
        op = client.get_type("MutateOperation")
        aga = op.ad_group_ad_operation.create
        aga.ad_group = rows[0].ad_group.resource_name
        aga.status = client.enums.AdGroupAdStatusEnum.ENABLED
        aga.ad.final_urls.append(url)
        rsa = aga.ad.responsive_search_ad
        for texts, field in ((heads, rsa.headlines), (descs, rsa.descriptions)):
            for text in texts:
                asset = client.get_type("AdTextAsset")
                asset.text = text
                field.append(asset)
        rsa.path1, rsa.path2 = "rent", PATH2
        ops.append(op)
    if not ops:
        print("nothing to do")
        return
    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    request.mutate_operations.extend(ops)
    request.validate_only = not (apply or rollback)
    try:
        ga.mutate(request=request)
    except GoogleAdsException as e:
        raise SystemExit("mutate failed:\n" + "\n".join(f"  {er.message} {er.trigger.string_value}" for er in e.failure.errors))
    print(f"{'validated only, nothing changed' if request.validate_only else 'applied'} ({len(ops)} operations)")


if __name__ == "__main__":
    main()
