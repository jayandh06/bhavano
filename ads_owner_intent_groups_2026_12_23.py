"""Splits weak owner keywords (Rent Out, Sell, Generic) into tighter ad groups, each with an ad written for one intent, and adds one better-matched
ad to the groups too small to split (docs/plans/google-ads-keyword-audit-2026-10.md, "Owner ad groups split by intent, 2026-12-23"). Owner asked for it.

Only keywords rated below average on ad relevance, and close relatives, move. Well-rated keywords stay where their history is. A move is a copy
in the new group (same text and match type) plus a pause of the original; nothing is removed. Groups are created paused.

Run: python ads_owner_intent_groups_2026_12_23.py --validate   Google validates the new groups, nothing is created
     python ads_owner_intent_groups_2026_12_23.py --create     creates missing groups PAUSED (keywords, negatives, one ad), and the extra ads ENABLED
     python ads_owner_intent_groups_2026_12_23.py --status     ids, ad approval, and how many originals are still enabled
     python ads_owner_intent_groups_2026_12_23.py --switch     one batch: enables the groups and pauses the originals (needs every ad approved;
                                                                  first put the ids in adLandingCard.ts and deploy web)
     python ads_owner_intent_groups_2026_12_23.py --rollback   one batch: pauses the groups and extra ads, re-enables the originals
Add --dry-run to --switch or --rollback to have Google validate it only.
"""
import re
import sys

from google.ads.googleads.errors import GoogleAdsException

from ads_setup_conversions import make_client

CID = "4214066478"
PATH2 = "owners"
CITY = "{LOCATION(City):Your City}"
UNBACKED = re.compile(r"\b(thousands|trusted|verified|genuine|serious|free|zero|best)\b", re.I)
METRO, OTHER = "Metro-Rent Out Property (Owners)", "Other-Metro-Rent Out Property (Owners)"
SELL_M, SELL_O = "Metro-Sell Property (Owners/Agents)", "Other-Metro-Sell Property (Owners/Agents)"
GENERIC, LEASE = "Metro-Generic Post Ad Intent", "Metro-Lease Property"
SELL_HOME, SELL_FLAT, GENERIC_GROUP = {SELL_M: 200702632978, SELL_O: 200422013973}, 205333958048, 198419903663
HOME, HOUSE, COMMERCIAL = {METRO: 199595834373, OTHER: 198875640405}, {METRO: 201241519122, OTHER: 198875640445}, {METRO: 199363402229, OTHER: 198875640645}
# each campaign's new groups get the negatives of the group most of their keywords come from
RENT_NEGATIVES = [("house rent", "PHRASE"), ("rent house", "PHRASE"), ("lease house", "PHRASE"), ("olx rent for house", "EXACT")]
SELL_NEGATIVES = [("noida property rates", "PHRASE"), ("noida property rates", "EXACT")]
NEGATIVES = {METRO: RENT_NEGATIVES, OTHER: RENT_NEGATIVES, SELL_M: SELL_NEGATIVES, SELL_O: SELL_NEGATIVES,
             GENERIC: [("property 24", "EXACT"), ("99 acres", "EXACT"), ("99acres rent house", "EXACT")]}
TAIL = ["Tenants Contact You Directly", "No Brokerage, Direct Tenants"]
BUYERS = ["Buyers Contact You Directly", "No Brokerage, Direct Buyers"]
FEATURED = "No commission, no brokerage. Go Featured for more views."

ADS = {
    "post": (["Post Property For Rent", "Property Post For Rent", "Property Listing For Rent", "Advertise Property For Rent", "Post Flat For Rent",
              "Post Apartment For Rent", "Post House For Rent", "Post My Property For Rent", "How To Post Property For Rent", "Post Your Property For Rent",
              "Post Rental Ad Online", "Post Rental In " + CITY, "Add Photos From Your Phone"] + TAIL,
             ["Post your property for rent on Bhavano. No broker, tenants contact you directly.",
              "Post a flat, house or apartment for rent. Add photos and details in minutes.",
              "Advertise your property for rent and reach tenants searching in your city.", FEATURED]),
    "mine": (["Rent My Property Online", "Renting My Property?", "I Want To Rent My Property", "Rent Out My Property", "Rent Your Property Online",
              "Give Property On Rent", "Give Your Flat On Rent", "Put My House On Rent", "Put House On Rent Online", "Rent My House Online",
              "Rent Out House Or Flat", "Rent Out In " + CITY, "Post Your Rental In Minutes"] + TAIL,
             ["Want to rent out your property? Post it on Bhavano and tenants contact you directly.",
              "Give your house, flat or property on rent. Add photos and details in minutes.",
              "Rent your property without a broker. Reach tenants searching in your city.", FEATURED]),
    "tenants": (["Find Tenants For Your Property", "Find Tenants For Your Rental", "How To Find Tenants", "Get Tenants For Your Property",
                 "Find Renters For Your House", "App To Find Tenants", "Find Tenants Online", "Find Tenants For Flat Or House", "Looking For Tenants?",
                 "Post Ad To Find Tenants", "Find Tenants In " + CITY, "Reach Tenants In Your City", "Add Photos From Your Phone"] + TAIL,
                ["Looking for tenants for your rental property? Post it on Bhavano in minutes.",
                 "Find tenants for your house or flat. No broker, they contact you directly.",
                 "Post your rental from the app or website and reach tenants in your city.", FEATURED]),
    "bangalore": (["Post Property In Bangalore", "Rent Out Property In Bangalore", "Post Property For Rent", "Post House For Rent", "Post Rental Ad In Bangalore",
                   "Rent Out House In Bangalore", "Rent Out Flat In Bangalore", "List Rental In Bangalore", "Find Tenants In Bangalore",
                   "Bangalore Owner? Post Rental", "Reach Bangalore Tenants", "Bangalore Rental Listing", "Add Photos From Your Phone"] + TAIL,
                  ["Post your property for rent in Bangalore. No broker, tenants contact you directly.",
                   "Rent out your Bangalore house or flat. Add photos and details in minutes.",
                   "Reach tenants searching for homes in Bangalore on Bhavano.", FEATURED]),
    "rent_ad": (["Post Your Property For Rent", "Post Ad For House Rent", "Post Property For Rent Online", "Post House Rent Ad", "Post Your House For Rent",
                 "Post Your Flat For Rent", "Post Property For Rent", "House Rent Ad Posting", "Post Rental Ad Online", "Advertise House For Rent",
                 "Post Rental In " + CITY, "Post Ad In Minutes", "Add Photos From Your Phone"] + TAIL,
                ["Post your property for rent online with Bhavano. Tenants contact you directly.",
                 "Post an ad for house rent in minutes. Add photos and details from your phone.",
                 "Reach tenants searching for homes in your city. No broker in between.", FEATURED]),
    "list_sale": (["List Property For Sale", "Post Property For Sale", "Advertise Property For Sale", "List Your Property For Sale", "List My Property For Sale",
                   "Post Your Property For Sale", "Advertise My Property For Sale", "Owner? List Your Property", "List House For Sale", "List Flat For Sale",
                   "List Property In " + CITY, "Post Sale Ad In Minutes", "Add Photos From Your Phone"] + BUYERS,
                  ["List your property for sale on Bhavano. No broker, buyers contact you directly.",
                   "Post a house, flat or plot for sale. Add photos and details in minutes.",
                   "Advertise your property for sale and reach buyers searching in your city.", FEATURED]),
    "flat_bangalore": (["Sell My Flat In Bangalore", "Sell Flat In Bangalore", "Sell My Flat In Bengaluru", "Sell Apartment In Bangalore", "Post Flat For Sale",
                        "List Bangalore Flat For Sale", "Sell Your Bangalore Flat", "Sell Bengaluru Apartment", "Reach Bangalore Flat Buyers",
                        "Bangalore Flat Owner? Post Ad", "Sell Flat Online", "Post Sale Ad In Minutes", "Add Photos From Your Phone"] + BUYERS,
                       ["Sell your flat in Bangalore on Bhavano. No broker, buyers contact you directly.",
                        "Post your Bengaluru apartment for sale. Add photos and details in minutes.",
                        "Reach buyers searching for flats in Bangalore.", FEATURED]),
    # extra ads for groups that are not split
    "sell_home": (["Sell My Property Fast", "How To Sell My House Fast", "I Want To Sell My Property", "Sell My House Online", "Sell My Home Online",
                   "Sell Property Online", "Sell My Property", "Advertise My House For Sale", "How To Sell My Property", "Sell My House",
                   "Sell In " + CITY, "Post House For Sale", "Post Sale Ad In Minutes"] + BUYERS,
                  ["Want to sell your property fast? Post it on Bhavano and buyers contact you directly.",
                   "Sell your house, home or property online. Add photos and details in minutes.",
                   "Reach buyers searching in your city. No broker in between.", FEATURED]),
    "sell_flat": (["Sell My Flat Online", "I Want To Sell My Flat", "Post Apartment For Sale", "Post Flat For Sale", "Sell My Flat", "Sell Your Flat",
                   "Sell My Apartment Online", "List My Flat For Sale", "How To Sell My Flat", "Sell My Flat Fast", "Sell Flat In " + CITY,
                   "Apartment Sale Ad", "Post Sale Ad In Minutes"] + BUYERS,
                  ["Want to sell your flat? Post it on Bhavano and buyers contact you directly.",
                   "Post your apartment or flat for sale online. Add photos and details in minutes.",
                   "Reach flat buyers searching in your city. No broker in between.", FEATURED]),
    "sell_plot": (["Post Land For Sale", "Sell My Land Urgently", "I Want To Sell My Land", "Sale Plot Online", "Online Plot Selling Site", "Online Land Sale Website",
                   "Sell My Land", "Sell My Plot", "List My Land For Sale", "Sell Plot Online", "Sell Residential Plot", "Sell Agricultural Land",
                   "Sell Land In " + CITY] + BUYERS,
                  ["Post your land or plot for sale on Bhavano. No broker, buyers contact you directly.",
                   "Want to sell your land? Add photos, size and price in minutes.",
                   "Reach plot and land buyers searching in your city.", FEATURED]),
    "pg": (["Paying Guest Advertisement", "Post PG Ad", "Post PG For Rent", "List My PG", "Rent My PG", "List PG Online", "App For PG Owners", "PG Listing Website",
            "Advertise Your PG", "Post Paying Guest Ad", "PG Owner? Post Your Ad", "List PG In " + CITY, "Add Photos From Your Phone",
            "Tenants Contact You Directly", "No Brokerage On PG Rooms"],
           ["Post your PG ad on Bhavano. No broker, tenants contact you directly.",
            "Paying guest advertisement in minutes. Add room photos, rent and details.",
            "List your PG and reach people searching for rooms in your city.", FEATURED]),
    "lease": (["Post Property For Lease", "Want To Rent Out My Property", "Rent My Commercial Property", "Lease My Shop", "Lease Out My Warehouse",
               "List Office Space For Lease", "Post Commercial Lease Ad", "Lease Out Your Property", "Lease Commercial Property", "Post Shop For Lease",
               "Lease Out In " + CITY, "Post Lease Ad In Minutes", "Add Photos From Your Phone"] + TAIL,
              ["Post your property for lease on Bhavano. No broker, tenants contact you directly.",
               "Lease out your shop, office or warehouse. Add photos and details in minutes.",
               "Want to rent out commercial property? Reach tenants searching in your city.", FEATURED]),
}
E, P = "EXACT", "PHRASE"
MINE_HOME = [("i want to rent out my property", E), ("want to give property on rent", E), ("give flat on rent", E), ("i want to give my flat on rent", E),
             ("rent my house online", E), ("how to put house on rent online", E), ("best way to rent out property", E)]
# (campaign, new group name, ad, [(original group, [(keyword, match type)])])
GROUPS = [
    (METRO, "Ad Group 2.7 - Post Property For Rent", "post", [(HOME[METRO], [
        ("post property for rent", E), ("post property for rent", P), ("post apartment for rent", P), ("post flat for rent", E), ("post flat on rent", E),
        ("post my property for rent", E), ("post a property for rent", E), ("how to post property for rent", E), ("advertise property for rent", P),
        ("post property for rent in pune", E)])]),
    (METRO, "Ad Group 2.8 - Rent Out My Property", "mine", [(HOME[METRO], [("rent my property", P)] + MINE_HOME), (HOUSE[METRO], [("put my house on rent", P)]),
        (COMMERCIAL[METRO], [("renting my property", P), ("renting my property", E), ("i want to rent my property", E)])]),
    (METRO, "Ad Group 2.9 - Find Tenants", "tenants", [(HOME[METRO], [
        ("how to find tenants for rental property", E), ("how to get tenants for rental property", E), ("best app to find tenants", E),
        ("find tenants for my property", E), ("how to find a good tenant", E), ("how to find renters for my house", E)])]),
    (METRO, "Ad Group 2.10 - Post Property For Rent Bangalore", "bangalore", [(HOME[METRO], [
        ("post property for rent in bangalore", E), ("post property for rent in bangalore", P), ("post house for rent in bangalore", E),
        ("rent out property in bangalore", E)])]),
    (OTHER, "Ad Group 2.7 - Post Property For Rent", "post", [(HOME[OTHER], [
        ("property post for rent", P), ("property listing for rent", E), ("post house for rent", P), ("post apartment for rent", P), ("post flat for rent", E),
        ("post flat on rent", E), ("post my property for rent", E), ("how to post property for rent", E)])]),
    (OTHER, "Ad Group 2.8 - Rent Out My Property", "mine", [(HOME[OTHER], MINE_HOME), (HOUSE[OTHER], [("put my house on rent", P)]),
        (COMMERCIAL[OTHER], [("i want to rent my property", P), ("i want to rent my property", E), ("renting my property", E)])]),
    (SELL_M, "Ad Group 1.6 - List Property For Sale", "list_sale", [(SELL_HOME[SELL_M], [
        ("list property for sale", P), ("advertise property for sale", P), ("post property for sale", P), ("post property for sale", E),
        ("list your property for sale", E), ("list my property for sale", P), ("advertise my property for sale", P)])]),
    (SELL_O, "Ad Group 1.6 - List Property For Sale", "list_sale", [(SELL_HOME[SELL_O], [
        ("list property for sale", P), ("advertise property for sale", P), ("list my property for sale", P)])]),
    (SELL_M, "Ad Group 1.7 - Sell Flat Bangalore", "flat_bangalore", [(SELL_FLAT, [
        ("sell my flat in bangalore", P), ("sell my flat in bengaluru", P), ("sell flat in bangalore", E)]),
        (SELL_HOME[SELL_M], [("sell apartment in bangalore", E)])]),
    (GENERIC, "Ad group 2 - Post Property For Rent", "rent_ad", [(GENERIC_GROUP, [
        ("post your property for rent", P), ("post ad for house rent", E), ("post ad for house rent", P), ("post property for rent online", P)])]),
]
# (ad group id, ad): one more ad in a group whose weak keywords are too few to split off
EXTRA_ADS = [(SELL_HOME[SELL_M], "sell_home"), (SELL_HOME[SELL_O], "sell_home"), (SELL_FLAT, "sell_flat"), (200422014173, "sell_flat"),
             (201190284913, "sell_plot"), (200422013893, "sell_plot"), (201241143962, "pg"), (198875640685, "pg"), (198411059486, "lease")]
PATH1 = {"rent_ad": "rent", "list_sale": "sell", "flat_bangalore": "sell", "sell_home": "sell", "sell_flat": "sell", "sell_plot": "sell", "lease": "lease"}
CAMPAIGNS = "', '".join(sorted({g[0] for g in GROUPS}))
NAMES = "', '".join(sorted({g[1] for g in GROUPS}))


def shown(t):
    return len(re.sub(r"\{LOCATION\(City\):([^}]*)\}", r"\1", t))


def check():
    out = []
    for k, (heads, descs) in ADS.items():
        out += [f"{k}: too long: {t}" for t in heads if shown(t) > 30] + [f"{k}: too long: {t}" for t in descs if len(t) > 90]
        out += [f"{k}: unbacked claim: {t}" for t in heads + descs if UNBACKED.search(t)]
        if len({h.lower() for h in heads}) != len(heads) or len(heads) > 15 or len(descs) > 4:
            out.append(f"{k}: duplicate or too many lines")
    return out


def originals(ga):
    """{(campaign, group name): [(resource name, text, match type, status)]}; stops if a planned keyword is missing."""
    ids = sorted({gid for g in GROUPS for gid, _ in g[3]})
    found = {}
    for r in ga.search(customer_id=CID, query="SELECT ad_group.id, ad_group_criterion.resource_name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, "
                       "ad_group_criterion.status FROM ad_group_criterion WHERE ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE "
                       f"AND ad_group_criterion.status != 'REMOVED' AND ad_group.id IN ({', '.join(map(str, ids))})"):
        c = r.ad_group_criterion
        found[r.ad_group.id, c.keyword.text.lower(), c.keyword.match_type.name] = (c.resource_name, c.status.name)
    out, missing = {}, []
    for camp, name, _, sources in GROUPS:
        rows = out[camp, name] = []
        for gid, kws in sources:
            for text, match in kws:
                if (gid, text, match) in found:
                    rows.append((found[gid, text, match][0], text, match, found[gid, text, match][1]))
                else:
                    missing.append(f"{camp} / {gid}: {text} [{match}]")
    if missing:
        raise SystemExit("not sending anything, keywords not found:\n  " + "\n  ".join(missing))
    return out


def new_groups(ga):
    out = {}
    for r in ga.search(customer_id=CID, query="SELECT campaign.name, ad_group.id, ad_group.name, ad_group.resource_name, ad_group.status FROM ad_group "
                       f"WHERE campaign.name IN ('{CAMPAIGNS}') AND ad_group.name IN ('{NAMES}') AND ad_group.status != 'REMOVED'"):
        out[r.campaign.name, r.ad_group.name] = (r.ad_group.id, r.ad_group.resource_name, r.ad_group.status.name)
    return out


def approvals(ga):
    return {(r.campaign.name, r.ad_group.name): r.ad_group_ad.policy_summary.approval_status.name for r in ga.search(customer_id=CID, query=
            "SELECT campaign.name, ad_group.name, ad_group_ad.policy_summary.approval_status FROM ad_group_ad "
            f"WHERE campaign.name IN ('{CAMPAIGNS}') AND ad_group.name IN ('{NAMES}') AND ad_group_ad.status = 'ENABLED'")}


def build_ad(client, group, ad, url):
    op = client.get_type("MutateOperation")
    a = op.ad_group_ad_operation.create
    a.ad_group = group
    a.status = client.enums.AdGroupAdStatusEnum.ENABLED
    a.ad.final_urls.append(url)
    rsa = a.ad.responsive_search_ad
    for texts, field in zip(ADS[ad], (rsa.headlines, rsa.descriptions)):
        for text in texts:
            asset = client.get_type("AdTextAsset")
            asset.text = text
            field.append(asset)
    rsa.path1, rsa.path2 = PATH1.get(ad, "rent"), PATH2
    return op


def group_ads(ga, ids):
    """{ad group id: [(resource name, path2, approval, final url, campaign, group, group resource)]}, enabled ads only"""
    out = {i: [] for i in ids}
    for r in ga.search(customer_id=CID, query="SELECT campaign.name, ad_group.id, ad_group.name, ad_group.resource_name, ad_group_ad.resource_name, ad_group_ad.ad.final_urls, "
                       "ad_group_ad.ad.responsive_search_ad.path2, ad_group_ad.policy_summary.approval_status FROM ad_group_ad "
                       f"WHERE ad_group_ad.status = 'ENABLED' AND ad_group.id IN ({', '.join(map(str, ids))})"):
        a = r.ad_group_ad
        out[r.ad_group.id].append((a.resource_name, a.ad.responsive_search_ad.path2, a.policy_summary.approval_status.name, a.ad.final_urls[0],
                                   r.campaign.name, r.ad_group.name, r.ad_group.resource_name))
    return out


def send(client, ga, ops, validate_only):
    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    request.mutate_operations.extend(ops)
    request.validate_only = validate_only
    try:
        ga.mutate(request=request)
    except GoogleAdsException as e:
        raise SystemExit("mutate failed:\n" + "\n".join(f"  {er.message} {er.trigger.string_value}" for er in e.failure.errors))
    print(f"{'validated only, nothing changed' if validate_only else 'applied'} ({len(ops)} operations)")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    mode = next((m for m in ("--validate", "--create", "--status", "--switch", "--rollback") if m in sys.argv), None)
    if not mode:
        raise SystemExit(__doc__)
    if check():
        raise SystemExit("not sending anything:\n  " + "\n  ".join(check()))
    client = make_client()
    ga = client.get_service("GoogleAdsService")
    old, new = originals(ga), new_groups(ga)

    if mode == "--status":
        ok = approvals(ga)
        for key, rows in old.items():
            gid, _, status = new.get(key, ("-", "", "not created"))
            print(f"{gid} {key[0][:22]:22} {key[1]:50} {status}, ad {ok.get(key, '-')}, originals enabled {sum(r[3] == 'ENABLED' for r in rows)}/{len(rows)}")
        for gid, ads in group_ads(ga, [i for i, _ in EXTRA_ADS]).items():
            print(f"{gid} extra ad: " + (", ".join(f"{a[2]} ({a[4][:18]}, {a[5][:32]})" for a in ads if a[1] == PATH2) or "none"))
        return

    ops = []
    if mode in ("--validate", "--create"):
        off = [f"{r[1]} [{r[2]}]" for key, rows in old.items() if key not in new for r in rows if r[3] != "ENABLED"]
        if off:
            raise SystemExit("not sending anything, these originals are not enabled: " + ", ".join(off))
        sources = sorted({g[3][0][0] for g in GROUPS})
        urls = {i: ads[0][3] for i, ads in group_ads(ga, sources).items()}
        base = {r.ad_group.id: (r.campaign.resource_name, r.ad_group.cpc_bid_micros, urls[r.ad_group.id]) for r in ga.search(customer_id=CID, query=
                f"SELECT campaign.resource_name, ad_group.id, ad_group.cpc_bid_micros FROM ad_group WHERE ad_group.id IN ({', '.join(map(str, sources))})")}
        for n, (camp, name, ad, srcs) in enumerate(GROUPS, 1):
            if (camp, name) in new:
                continue
            src = srcs[0][0]
            res = client.get_service("AdGroupService").ad_group_path(CID, -n)
            op = client.get_type("MutateOperation")
            g = op.ad_group_operation.create
            g.resource_name, g.name, g.campaign, g.cpc_bid_micros = res, name, base[src][0], base[src][1]
            g.status = client.enums.AdGroupStatusEnum.PAUSED
            g.type_ = client.enums.AdGroupTypeEnum.SEARCH_STANDARD
            ops.append(op)
            for text, match, negative in [(r[1], r[2], False) for r in old[camp, name]] + [(t, m, True) for t, m in NEGATIVES[camp]]:
                op = client.get_type("MutateOperation")
                k = op.ad_group_criterion_operation.create
                k.ad_group, k.negative = res, negative
                if not negative:
                    k.status = client.enums.AdGroupCriterionStatusEnum.ENABLED
                k.keyword.text = text
                k.keyword.match_type = client.enums.KeywordMatchTypeEnum[match]
                ops.append(op)
            ops.append(build_ad(client, res, ad, base[src][2]))
            print(f"{camp[:22]:22} {name}: {len(old[camp, name])} keywords")
        live = group_ads(ga, [i for i, _ in EXTRA_ADS])
        for gid, ad in EXTRA_ADS:
            ads = live[gid]
            if not ads or len(ads) >= 3 or any(a[1] == PATH2 for a in ads):
                print(f"SKIP extra ad, {gid}: no enabled ad, 3 enabled ads, or already added")
                continue
            ops.append(build_ad(client, ads[0][6], ad, ads[0][3]))
            print(f"{ads[0][4][:22]:22} {ads[0][5]}: extra ad ({len(ads)} enabled now)")
        return send(client, ga, ops, mode == "--validate") if ops else print("nothing to do")

    if len(new) != len(GROUPS):
        raise SystemExit("run --create first")
    on = mode == "--switch"
    if on:
        ok = approvals(ga)
        waiting = [k[1] for k in old if ok.get(k) != "APPROVED"]
        if waiting:
            raise SystemExit("not switching, ads not approved yet: " + ", ".join(waiting))
    for _, res, _ in new.values():
        op = client.get_type("MutateOperation")
        op.ad_group_operation.update.resource_name = res
        op.ad_group_operation.update.status = client.enums.AdGroupStatusEnum["ENABLED" if on else "PAUSED"]
        op.ad_group_operation.update_mask.paths.append("status")
        ops.append(op)
    for rows in old.values():
        for r in rows:
            op = client.get_type("MutateOperation")
            op.ad_group_criterion_operation.update.resource_name = r[0]
            op.ad_group_criterion_operation.update.status = client.enums.AdGroupCriterionStatusEnum["PAUSED" if on else "ENABLED"]
            op.ad_group_criterion_operation.update_mask.paths.append("status")
            ops.append(op)
    if not on:
        for a in (a for ads in group_ads(ga, [i for i, _ in EXTRA_ADS]).values() for a in ads if a[1] == PATH2):
            op = client.get_type("MutateOperation")
            op.ad_group_ad_operation.update.resource_name = a[0]
            op.ad_group_ad_operation.update.status = client.enums.AdGroupAdStatusEnum.PAUSED
            op.ad_group_ad_operation.update_mask.paths.append("status")
            ops.append(op)
    send(client, ga, ops, "--dry-run" in sys.argv)


if __name__ == "__main__":
    main()
