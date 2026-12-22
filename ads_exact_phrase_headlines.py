"""One extra responsive ad per owner ad group whose keywords rate below average on ad relevance, with the searchers' exact phrases as headlines.

Why (docs/plans/google-ads-keyword-audit-2026-10.md, "Exact-phrase headlines"): of Rs 13.4k spent in 30 days on keywords rated below
average, Rs 12.6k was on keywords that no headline in the ad group contains as a phrase. Nothing is paused or removed.

City phrases ("post property for rent in bangalore") are left out: one ad group serves several cities, so another city's searcher
would see them. Lines claiming "thousands" of users or "trusted" are not copied into the new ads.

Run: python ads_exact_phrase_headlines.py              read-only: prints the drafts, Google validates them, nothing is created
     python ads_exact_phrase_headlines.py --apply      creates the ads (enabled)
     python ads_exact_phrase_headlines.py --rollback   pauses the ads this script created (display path ends in kw-exact)
"""
import re
import sys

from google.ads.googleads.errors import GoogleAdsException

from ads_setup_conversions import make_client

CID = "4214066478"
PATH2 = "kw-exact"

RENT_D = ["Post your rental property on Bhavano.com. No broker, tenants message you directly.",
          "List your flat, house, PG or room for rent in 2 minutes. Add photos from your phone.",
          "Zero platform fees to post. Reach tenants searching for homes in your city.",
          "No commission, no broker. Go Featured for more views."]
SALE_D = ["Post your property sale ad on Bhavano.com. No broker, buyers message you directly.",
          "Sell your flat, house, villa or plot. Add photos and details in 2 minutes.",
          "Zero platform fees to post. Reach buyers searching in your city.",
          "No commission, no broker. Go Featured for more views."]
COMMERCIAL_D = ["List your office, shop or warehouse for rent. No broker, tenants message you directly.",
                "Post your rental ad in minutes. Add photos and details from your phone.",
                "Zero platform fees to post. Reach business tenants searching in your city.",
                "No commission, no broker. Go Featured for more views."]
LAND_D = ["List your plot or land on Bhavano.com. No broker, buyers message you directly.",
          "Post your land ad in minutes. Add photos and details from your phone.",
          "Zero platform fees to post. Reach plot buyers searching in your city.",
          "No commission, no broker. Go Featured for more views."]

METRO_RENT, OTHER_RENT = "Metro-Rent Out Property (Owners)", "Other-Metro-Rent Out Property (Owners)"
METRO_SELL, OTHER_SELL = "Metro-Sell Property (Owners/Agents)", "Other-Metro-Sell Property (Owners/Agents)"

# (campaign, ad group id, path1, exact-phrase headlines, descriptions or None to copy the group's ad)
TARGETS = [
    (METRO_RENT, 199595834373, "rent", ["Rent My Property", "Post Property For Rent", "Advertise Property For Rent", "Post Apartment For Rent",
                                        "Post My Property For Rent", "Post Flat For Rent", "How To Post Property For Rent", "Put House On Rent Online"], RENT_D),
    (OTHER_RENT, 198875640405, "rent", ["Property Post For Rent", "Property Listing For Rent", "Post House For Rent", "Rent My Property",
                                        "Post Flat For Rent", "Post My Property For Rent", "Rent My House Online"], RENT_D),
    (METRO_SELL, 200702632978, "sell", ["Advertise Property For Sale", "Post Property For Sale", "How To Sell My House Fast",
                                        "Sell My Property Fast", "List Your Property For Sale"], SALE_D),
    (OTHER_SELL, 200422013973, "sell", ["List Property For Sale", "How To Sell My House Fast", "Sell My Property Fast"], SALE_D),
    (METRO_RENT, 199363402229, "rent", ["Renting My Property?", "Rent My Commercial Property", "Rent Out My Warehouse", "I Want To Rent My Property",
                                        "Rent My Shop", "Rent My Office Space"], COMMERCIAL_D),
    (OTHER_RENT, 198875640645, "rent", ["I Want To Rent My Property", "Rent My Shop", "Rent My Commercial Property"], COMMERCIAL_D),
    (METRO_SELL, 201190284913, "sell", ["Sell My Land Urgently", "Post Land For Sale", "Sale Plot Online", "Online Plot Selling Site"], LAND_D),
    (METRO_RENT, 202031070856, "rent", ["List My Coworking Space"], None),
    (METRO_RENT, 201241519122, "rent", ["Put My House On Rent"], None),
    ("Metro-Lease Property", 198411059486, "lease", ["Want To Rent Out My Property", "Rent My Commercial Property"], None),
    ("Metro-Seeker Intent", 206491243652, "rent", ["House For Rent In Chennai", "Apartment For Rent In Chennai"], None),
]
# dropped when an existing headline or description is reused
UNBACKED = re.compile(r"\b(thousands|trusted|verified|free)\b", re.I)


def clean(texts):
    return [t for t in texts if not UNBACKED.search(t)]


def main():
    rollback, apply = "--rollback" in sys.argv, "--apply" in sys.argv
    sys.stdout.reconfigure(encoding="utf-8")
    client = make_client()
    ga = client.get_service("GoogleAdsService")
    ops = []

    if rollback:
        for r in ga.search(customer_id=CID, query="SELECT ad_group_ad.resource_name FROM ad_group_ad "
                           f"WHERE ad_group_ad.status = 'ENABLED' AND ad_group_ad.ad.responsive_search_ad.path2 = '{PATH2}'"):
            op = client.get_type("MutateOperation")
            u = op.ad_group_ad_operation.update
            u.resource_name = r.ad_group_ad.resource_name
            u.status = client.enums.AdGroupAdStatusEnum.PAUSED
            op.ad_group_ad_operation.update_mask.paths.append("status")
            ops.append(op)

    for camp, group_id, path1, exact, descs in [] if rollback else TARGETS:
        rows = list(ga.search(customer_id=CID, query=f"""
            SELECT ad_group.name, ad_group.resource_name, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.headlines,
                   ad_group_ad.ad.responsive_search_ad.descriptions, ad_group_ad.ad.responsive_search_ad.path2
            FROM ad_group_ad WHERE ad_group.id = {group_id} AND campaign.name = '{camp}' AND campaign.status = 'ENABLED'
                  AND ad_group.status = 'ENABLED' AND ad_group_ad.status = 'ENABLED'"""))
        label = f"{camp} / {rows[0].ad_group.name if rows else group_id}"
        if not rows or len(rows) >= 3 or any(r.ad_group_ad.ad.responsive_search_ad.path2 == PATH2 for r in rows):
            print(f"SKIP {label}: {'no enabled ad' if not rows else 'already has the ad or 3 enabled ads'}")
            continue
        heads = list(exact)
        have = {h.lower() for h in heads}
        # newest ad first (the current wording), then the others
        for r in reversed(rows):
            for h in clean([h.text for h in r.ad_group_ad.ad.responsive_search_ad.headlines]):
                if h.lower() not in have and len(heads) < 15:
                    heads.append(h)
                    have.add(h.lower())
        d = descs or clean([x.text for x in rows[-1].ad_group_ad.ad.responsive_search_ad.descriptions])
        bad = [h for h in heads if len(h) > 30] + [x for x in d if len(x) > 90] + [t for t in heads + d if UNBACKED.search(t)]
        if bad or len(d) < 2:
            raise SystemExit(f"not sending anything, check {label}: {bad or d}")
        url = rows[0].ad_group_ad.ad.final_urls[0]
        print(f"\n{label}  ->  {url}  (/{path1}/{PATH2}, group has {len(rows)} enabled)")
        print("  new headlines: " + " | ".join(exact))
        print("  reused:        " + " | ".join(heads[len(exact):]))
        print("  descriptions:  " + " | ".join(d))

        op = client.get_type("MutateOperation")
        aga = op.ad_group_ad_operation.create
        aga.ad_group = rows[0].ad_group.resource_name
        aga.status = client.enums.AdGroupAdStatusEnum.ENABLED
        aga.ad.final_urls.append(url)
        rsa = aga.ad.responsive_search_ad
        for texts, field in ((heads, rsa.headlines), (d, rsa.descriptions)):
            for text in texts:
                asset = client.get_type("AdTextAsset")
                asset.text = text
                field.append(asset)
        rsa.path1, rsa.path2 = path1, PATH2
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
        raise SystemExit("mutate failed:\n" + "\n".join(
            f"  op {er.location.field_path_elements[0].index if er.location.field_path_elements else '-'}: {er.message} {er.trigger.string_value}"
            for er in e.failure.errors))
    print(f"\n{'validated only, nothing created' if request.validate_only else 'applied'} ({len(ops)} operations)")


if __name__ == "__main__":
    main()
