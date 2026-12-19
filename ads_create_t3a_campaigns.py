"""Creates the two Tier 3A owner campaigns (PAUSED): 'T3A-Rent Out Property (Owners)' and 'T3A-Sell Property (Owners/Agents)'.

Plan: docs/plans/india-ads-city-tier-expansion.md. Everything is copied live from the Tier 2 campaigns, so the new tier behaves
like the part of the account that works:

  source                                       -> new
  Other-Metro-Rent Out Property (Owners)          T3A-Rent Out: ad groups 2.1 House/Apartment, 2.2 PG, 2.4 Commercial
  Other-Metro-Sell Property (Owners/Agents)       T3A-Sell:     ad group 1.1 House/Property Online

Copied per campaign: Search-only network, presence targeting, language, Final URL suffix, the shared "Negative Keywords" list,
the campaign's own negative keywords, the existing-users exclusion list, the observation audiences, and the campaign assets
(sitelinks, callouts, images, business name and logo). Per ad group: enabled phrase keywords, ad-group negatives, enabled
responsive search ads (with pins) and ad-group sitelinks.

Changed on purpose:
  - Bidding: the shared portfolio "Bhavano-TargetCPA" (Rs 100 target, Rs 40 click cap), the owner's choice 2026-12-18.
  - Own budgets: Rent Out Rs 350/day, Sell Rs 250/day.
  - Locations: the 12 T3A cities, plus Mohali and Panchkula next to Chandigarh.
  - Keywords: one naming a city (e.g. "sell my house in jaipur") is rewritten for every T3A city name people type
    ("sell my house in vizag"); Rent Out also gets the T1 owner city patterns (ads_add_owner_city_keywords.py), as T2 Rent Out
    has none. Generic keywords that cost more than Rs 180 per post over the last 60 days (with Rs 1,500+ spend) are left out.
  - Negatives naming a T1/T2 city are copied as they are and also rewritten for the T3A cities.
  - The negative brand list is not copied (the API refuses it on Search campaigns; see ads_create_other_metro_seeker_campaign.py).
  - Labels: "Tier 3A" on the new campaigns; "Tier 1" / "Tier 2" on the existing owner campaigns (no effect on serving).

Run: python ads_create_t3a_campaigns.py --dry-run     read-only, prints what would be created
     python ads_create_t3a_campaigns.py --validate    Google validates the whole batch, nothing is created
     python ads_create_t3a_campaigns.py               creates it (one batch: all or nothing), campaigns PAUSED
"""

import argparse
import collections
import re

from ads_intent import classify
from ads_setup_conversions import make_client
from google.ads.googleads.errors import GoogleAdsException

CID = "4214066478"
PORTFOLIO_NAME = "Bhavano-TargetCPA"
SITE_GEO = [  # geo target id, name
    ("1007799", "Bhubaneswar"), ("1007773", "Mysuru"), ("1007742", "Vijayawada"), ("1007801", "Chandigarh"),
    ("9050511", "Mohali (Sahibzada Ajit Singh Nagar)"), ("9299157", "Panchkula"), ("9040227", "Panaji"),
    ("1007761", "Vadodara"), ("1007819", "Dehradun"), ("9040235", "Nashik"), ("1007743", "Visakhapatnam"),
    ("1007786", "Nagpur"), ("1007779", "Thiruvananthapuram"), ("9040192", "Ranchi"),
]
# The names people type, for city-named keywords.
CITY_FORMS = ["bhubaneswar", "mysuru", "mysore", "vijayawada", "chandigarh", "mohali", "goa", "vadodara", "baroda",
              "dehradun", "nashik", "visakhapatnam", "vizag", "nagpur", "trivandrum", "thiruvananthapuram", "ranchi"]
TIER_CITIES = re.compile(r"\b(bengaluru|bangalore|hyderabad|chennai|mumbai|delhi|new delhi|gurgaon|gurugram|noida|pune|kolkata|"
                         r"ahmedabad|jaipur|lucknow|coimbatore|thane|indore)\b")

NEW = [
    {
        "name": "T3A-Rent Out Property (Owners)", "source": "Other-Metro-Rent Out Property (Owners)", "budget": 350,
        # source ad group id -> T1 owner city patterns added to it ({c} = city)
        "groups": {
            "198875640405": ["rent out my flat in {c}", "rent out my house in {c}", "list my house for rent in {c}",
                             "post my house for rent in {c}", "post rental property in {c}", "list my flat for rent in {c}"],
            "198875640685": ["list my pg in {c}", "post pg ad in {c}"],
            "198875640645": ["rent out my shop in {c}", "rent out my office in {c}", "rent out my warehouse in {c}",
                             "list my commercial property for rent in {c}"],
        },
    },
    {
        "name": "T3A-Sell Property (Owners/Agents)", "source": "Other-Metro-Sell Property (Owners/Agents)", "budget": 250,
        "groups": {"200422013973": []},
    },
]
TIER_LABELS = {
    "Tier 1": ["Metro-Rent Out Property (Owners)", "Metro-Lease Property", "Metro-Generic Post Ad Intent",
               "Metro-Sell Property (Owners/Agents)"],
    "Tier 2": ["Other-Metro-Sell Property (Owners/Agents)", "Other-Metro-Generic Post Ad Intent",
               "Other-Metro-Rent Out Property (Owners)"],
    "Tier 3A": [n["name"] for n in NEW],
}
# Google wrongly flags these under its recreational-drugs policy when they are created (2026-12-19).
POLICY_BLOCKED = {"post shop for rent"}
MAX_COST_PER_POST = 180
MIN_SPEND_TO_JUDGE = 1500
STATS_FROM, STATS_TO = "2026-10-19", "2026-12-17"


def ascii_safe(text):
    return text.encode("ascii", "replace").decode()


def blocked_by(text, negatives):
    """First negative that would stop this phrase-match keyword, else None (same rule as ads_add_owner_city_keywords.py)."""
    words = text.split()
    for neg_text, match_type in negatives:
        nw = neg_text.split()
        if match_type == "EXACT":
            hit = nw == words
        elif match_type == "PHRASE":
            hit = any(words[i:i + len(nw)] == nw for i in range(len(words) - len(nw) + 1))
        else:
            hit = all(w in words for w in nw)
        if hit:
            return neg_text
    return None


def city_versions(text):
    """'sell my house in jaipur' -> the same phrase for every T3A city form. None if the text names no T1/T2 city."""
    if not TIER_CITIES.search(text):
        return None
    template = TIER_CITIES.sub("{c}", text)
    return [template.replace("{c}", c) for c in CITY_FORMS]


def match_source_settings(client, ga, validate_only):
    """Settings a new campaign does not inherit from its source: audiences as observation only (without this they RESTRICT who
    sees the ads), and the biddable conversion goals (a new campaign takes the account defaults, which include app goals).
    Goals exist only after the campaign does, so this runs after creation. Idempotent; touches only the campaigns in NEW."""
    def q(query):
        return list(ga.search(customer_id=CID, query=query))

    def goals(name):
        return {(r.campaign_conversion_goal.category.name, r.campaign_conversion_goal.origin.name):
                (r.campaign_conversion_goal.resource_name, r.campaign_conversion_goal.biddable) for r in q(
            f"SELECT campaign.name, campaign_conversion_goal.resource_name, campaign_conversion_goal.category, "
            f"campaign_conversion_goal.origin, campaign_conversion_goal.biddable FROM campaign_conversion_goal "
            f"WHERE campaign.name = '{name}'")}

    ops = []
    for n in NEW:
        camp = q(f"SELECT campaign.name, campaign.resource_name, campaign.targeting_setting.target_restrictions FROM campaign "
                 f"WHERE campaign.name = '{n['name']}' AND campaign.status != 'REMOVED'")[0].campaign
        if not any(t.targeting_dimension.name == "AUDIENCE" and t.bid_only for t in camp.targeting_setting.target_restrictions):
            op = client.get_type("MutateOperation")
            u = op.campaign_operation.update
            u.resource_name = camp.resource_name
            t = client.get_type("TargetRestriction")
            t.targeting_dimension = client.enums.TargetingDimensionEnum.AUDIENCE
            t.bid_only = True
            u.targeting_setting.target_restrictions.append(t)
            op.campaign_operation.update_mask.paths.append("targeting_setting.target_restrictions")
            ops.append(op)
        source = goals(n["source"])
        for key, (rn, biddable) in goals(n["name"]).items():
            want = source.get(key, (None, False))[1]
            if biddable != want:
                op = client.get_type("MutateOperation")
                u = op.campaign_conversion_goal_operation.update
                u.resource_name = rn
                u.biddable = want
                op.campaign_conversion_goal_operation.update_mask.paths.append("biddable")
                ops.append(op)
                print("  %s goal %s/%s: biddable %s -> %s" % (n["name"][:14], key[0], key[1], biddable, want))
    if not ops:
        print("settings already match the source campaigns")
        return
    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    request.mutate_operations.extend(ops)
    request.validate_only = validate_only
    ga.mutate(request=request)
    print("%s %d setting changes" % ("validated" if validate_only else "applied", len(ops)))


def main():
    p = argparse.ArgumentParser()
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true")
    mode.add_argument("--validate", action="store_true")
    mode.add_argument("--match-settings", action="store_true", help="only re-apply match_source_settings to the existing campaigns")
    args = p.parse_args()

    client = make_client()
    ga = client.get_service("GoogleAdsService")
    E = client.enums
    if args.match_settings:
        return match_source_settings(client, ga, validate_only=False)

    def q(query):
        return list(ga.search(customer_id=CID, query=query))

    for n in NEW:
        if q(f"SELECT campaign.id FROM campaign WHERE campaign.name = '{n['name']}' AND campaign.status != 'REMOVED'"):
            raise SystemExit("campaign '%s' already exists - not creating a second one" % n["name"])

    portfolio = q(f"SELECT bidding_strategy.resource_name, bidding_strategy.target_cpa.target_cpa_micros FROM bidding_strategy "
                  f"WHERE bidding_strategy.name = '{PORTFOLIO_NAME}'")
    if not portfolio:
        raise SystemExit("portfolio %s not found" % PORTFOLIO_NAME)
    portfolio_rn = portfolio[0].bidding_strategy.resource_name

    # --- keyword performance over the last 60 days, by text, across the owner campaigns
    kw_cost, kw_posts = collections.Counter(), collections.Counter()
    for r in q(f"SELECT campaign.name, ad_group_criterion.keyword.text, metrics.cost_micros FROM keyword_view "
               f"WHERE segments.date BETWEEN '{STATS_FROM}' AND '{STATS_TO}'"):
        if "Seeker" not in r.campaign.name:
            kw_cost[r.ad_group_criterion.keyword.text] += r.metrics.cost_micros / 1e6
    for r in q(f"SELECT campaign.name, ad_group_criterion.keyword.text, segments.conversion_action_name, metrics.all_conversions "
               f"FROM keyword_view WHERE segments.date BETWEEN '{STATS_FROM}' AND '{STATS_TO}'"):
        if "Seeker" not in r.campaign.name and r.segments.conversion_action_name == "Post ad success":
            kw_posts[r.ad_group_criterion.keyword.text] += r.metrics.all_conversions

    def too_expensive(text):
        cost = kw_cost.get(text, 0)
        if cost < MIN_SPEND_TO_JUDGE:
            return None
        posts = kw_posts.get(text, 0)
        cpp = cost / posts if posts else float("inf")
        return "Rs %.0f spend, %s per post" % (cost, "no posts" if not posts else "Rs %.0f" % cpp) if cpp > MAX_COST_PER_POST else None

    shared_neg = q("SELECT shared_set.resource_name FROM shared_set WHERE shared_set.name = 'Negative Keywords' "
                   "AND shared_set.type = 'NEGATIVE_KEYWORDS' AND shared_set.status = 'ENABLED'")
    shared_neg_rn = shared_neg[0].shared_set.resource_name
    shared_neg_terms = [(r.shared_criterion.keyword.text, r.shared_criterion.keyword.match_type.name) for r in q(
        f"SELECT shared_set.id, shared_criterion.keyword.text, shared_criterion.keyword.match_type FROM shared_criterion "
        f"WHERE shared_set.resource_name = '{shared_neg_rn}'")]

    plans = []
    for n in NEW:
        src = n["source"]
        c = q(f"SELECT campaign.final_url_suffix FROM campaign WHERE campaign.name = '{src}'")[0].campaign
        crit = q(f"""SELECT campaign.name, campaign_criterion.type, campaign_criterion.negative, campaign_criterion.keyword.text,
                     campaign_criterion.keyword.match_type, campaign_criterion.language.language_constant,
                     campaign_criterion.user_list.user_list, campaign_criterion.user_interest.user_interest_category,
                     campaign_criterion.bid_modifier
                     FROM campaign_criterion WHERE campaign.name = '{src}'""")
        language = [r.campaign_criterion.language.language_constant for r in crit if r.campaign_criterion.type_.name == "LANGUAGE"]
        user_lists = [r.campaign_criterion.user_list.user_list for r in crit
                      if r.campaign_criterion.type_.name == "USER_LIST" and r.campaign_criterion.negative]
        interests = [r.campaign_criterion.user_interest.user_interest_category for r in crit
                     if r.campaign_criterion.type_.name == "USER_INTEREST" and not r.campaign_criterion.negative]
        negs = []
        for r in crit:
            cc = r.campaign_criterion
            if cc.type_.name == "KEYWORD" and cc.negative:
                negs.append((cc.keyword.text, cc.keyword.match_type.name))
                for v in city_versions(cc.keyword.text) or []:
                    negs.append((v, cc.keyword.match_type.name))
        negs = list(dict.fromkeys(negs))
        assets = [(r.campaign_asset.asset, r.campaign_asset.field_type.name) for r in q(
            f"SELECT campaign.name, campaign_asset.asset, campaign_asset.field_type FROM campaign_asset "
            f"WHERE campaign.name = '{src}' AND campaign_asset.status = 'ENABLED' AND campaign_asset.source = 'ADVERTISER'")]

        groups = []
        for gid, city_patterns in n["groups"].items():
            g = q(f"SELECT ad_group.id, ad_group.name, ad_group.status FROM ad_group WHERE ad_group.id = {gid}")[0].ad_group
            if g.status.name != "ENABLED":
                raise SystemExit("source ad group %s is not enabled" % gid)
            src_kws = [(r.ad_group_criterion.keyword.text, r.ad_group_criterion.keyword.match_type.name) for r in q(
                f"SELECT ad_group.id, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type FROM ad_group_criterion "
                f"WHERE ad_group.id = {gid} AND ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE "
                f"AND ad_group_criterion.status = 'ENABLED'")]
            g_negs = [(r.ad_group_criterion.keyword.text, r.ad_group_criterion.keyword.match_type.name) for r in q(
                f"SELECT ad_group.id, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type FROM ad_group_criterion "
                f"WHERE ad_group.id = {gid} AND ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = TRUE")]
            all_negs = negs + g_negs + shared_neg_terms
            kws, skipped = [], []
            candidates = []
            for text, mt in src_kws:
                versions = city_versions(text)
                if versions:
                    candidates += [(v, mt, "city") for v in versions]
                else:
                    why = too_expensive(text)
                    if why:
                        skipped.append("%s (%s)" % (text, why))
                    else:
                        candidates.append((text, mt, "copy"))
            for pattern in city_patterns:
                candidates += [(pattern.replace("{c}", city), "PHRASE", "city") for city in CITY_FORMS]
            seen = set()
            for text, mt, kind in candidates:
                if (text, mt) in seen:
                    continue
                seen.add((text, mt))
                if text in POLICY_BLOCKED:
                    skipped.append("%s (Google ad policy)" % text)
                    continue
                if kind == "city" and classify(text) == "seeker":
                    skipped.append("%s (reads as a seeker)" % text)
                    continue
                neg = blocked_by(text, all_negs)
                if neg:
                    skipped.append("%s (blocked by negative '%s')" % (text, neg))
                    continue
                kws.append((text, mt, kind))
            ads = []
            for r in q(f"""SELECT ad_group.id, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.headlines,
                           ad_group_ad.ad.responsive_search_ad.descriptions, ad_group_ad.ad.responsive_search_ad.path1,
                           ad_group_ad.ad.responsive_search_ad.path2
                           FROM ad_group_ad WHERE ad_group.id = {gid} AND ad_group_ad.status = 'ENABLED'"""):
                rsa = r.ad_group_ad.ad.responsive_search_ad
                ads.append({
                    "urls": list(r.ad_group_ad.ad.final_urls),
                    "headlines": [(h.text, h.pinned_field) for h in rsa.headlines],
                    "descriptions": [(d.text, d.pinned_field) for d in rsa.descriptions],
                    "path1": rsa.path1, "path2": rsa.path2,
                })
            for ad in ads:
                named = [t for t, _ in ad["headlines"] + ad["descriptions"] if TIER_CITIES.search(t.lower())]
                if named:
                    raise SystemExit("ad text names a T1/T2 city, fix before copying: %s" % named)
            g_assets = [(r.ad_group_asset.asset, r.ad_group_asset.field_type.name) for r in q(
                f"SELECT ad_group.id, ad_group_asset.asset, ad_group_asset.field_type FROM ad_group_asset "
                f"WHERE ad_group.id = {gid} AND ad_group_asset.status = 'ENABLED' AND ad_group_asset.source = 'ADVERTISER'")]
            groups.append({"name": g.name, "keywords": kws, "negatives": g_negs, "ads": ads, "assets": g_assets, "skipped": skipped})
        plans.append({**n, "suffix": c.final_url_suffix, "language": language, "user_lists": user_lists,
                      "interests": interests, "negatives": negs, "assets": assets, "groups": groups})

    # --- print the plan
    for pl in plans:
        print("=" * 100)
        print("%s  [PAUSED]  Rs %d/day (own budget)  bidding: portfolio %s" % (pl["name"], pl["budget"], PORTFOLIO_NAME))
        print("  copied from: %s" % pl["source"])
        print("  locations (presence): %s" % ", ".join(n for _, n in SITE_GEO))
        print("  Search only; final URL suffix: %s" % pl["suffix"])
        print("  language %s, excluded user lists %d, observation audiences %d, shared negative list 'Negative Keywords'" % (
            pl["language"], len(pl["user_lists"]), len(pl["interests"])))
        print("  campaign negatives: %d (incl. T3A city versions)  campaign assets: %s" % (
            len(pl["negatives"]), dict(collections.Counter(t for _, t in pl["assets"]))))
        for g in pl["groups"]:
            kinds = collections.Counter(k for _, _, k in g["keywords"])
            print("  ad group %s: %d keywords (%d copied, %d city-named), %d negatives, %d ads, %d sitelinks" % (
                ascii_safe(g["name"]), len(g["keywords"]), kinds["copy"], kinds["city"], len(g["negatives"]), len(g["ads"]),
                len(g["assets"])))
            print("     sample city keywords:", ", ".join(t for t, _, k in g["keywords"] if k == "city")[:300])
            for s in g["skipped"]:
                print("     skipped:", ascii_safe(s))
    if args.dry_run:
        return

    # --- one batch with temporary ids
    ops = []

    def new_op():
        op = client.get_type("MutateOperation")
        ops.append(op)
        return op

    temp = [-1]

    def tid():
        temp[0] -= 1
        return temp[0]

    budget_svc = client.get_service("CampaignBudgetService")
    camp_svc = client.get_service("CampaignService")
    ag_svc = client.get_service("AdGroupService")
    label_svc = client.get_service("LabelService")

    # labels (reuse when they already exist)
    label_rn = {}
    for name in TIER_LABELS:
        found = q(f"SELECT label.resource_name FROM label WHERE label.name = '{name}' AND label.status = 'ENABLED'")
        if found:
            label_rn[name] = found[0].label.resource_name
        else:
            rn = label_svc.label_path(CID, tid())
            lab = new_op().label_operation.create
            lab.resource_name = rn
            lab.name = name
            label_rn[name] = rn
    existing_ids = {r.campaign.name: r.campaign.resource_name for r in q(
        "SELECT campaign.name, campaign.resource_name FROM campaign WHERE campaign.status != 'REMOVED'")}
    labelled = {(r.campaign.resource_name, r.label.resource_name) for r in q(
        "SELECT campaign.resource_name, label.resource_name FROM campaign_label")}
    for tier in ("Tier 1", "Tier 2"):
        for cname in TIER_LABELS[tier]:
            if (existing_ids[cname], label_rn[tier]) not in labelled:
                cl = new_op().campaign_label_operation.create
                cl.campaign = existing_ids[cname]
                cl.label = label_rn[tier]

    for pl in plans:
        b_rn = budget_svc.campaign_budget_path(CID, tid())
        b = new_op().campaign_budget_operation.create
        b.resource_name = b_rn
        b.name = "%s budget" % pl["name"]
        b.amount_micros = pl["budget"] * 1_000_000
        b.delivery_method = E.BudgetDeliveryMethodEnum.STANDARD
        b.explicitly_shared = False

        c_rn = camp_svc.campaign_path(CID, tid())
        c = new_op().campaign_operation.create
        c.resource_name = c_rn
        c.name = pl["name"]
        c.status = E.CampaignStatusEnum.PAUSED
        c.advertising_channel_type = E.AdvertisingChannelTypeEnum.SEARCH
        c.campaign_budget = b_rn
        c.bidding_strategy = portfolio_rn
        c.network_settings.target_google_search = True
        c.network_settings.target_search_network = False
        c.network_settings.target_content_network = False
        c.network_settings.target_partner_search_network = False
        c.geo_target_type_setting.positive_geo_target_type = E.PositiveGeoTargetTypeEnum.PRESENCE
        c.geo_target_type_setting.negative_geo_target_type = E.NegativeGeoTargetTypeEnum.PRESENCE
        c.final_url_suffix = pl["suffix"]
        c.contains_eu_political_advertising = E.EuPoliticalAdvertisingStatusEnum.DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING

        cl = new_op().campaign_label_operation.create
        cl.campaign = c_rn
        cl.label = label_rn["Tier 3A"]

        def cc():
            x = new_op().campaign_criterion_operation.create
            x.campaign = c_rn
            return x

        for gid, _ in SITE_GEO:
            cc().location.geo_target_constant = "geoTargetConstants/%s" % gid
        for lang in pl["language"]:
            cc().language.language_constant = lang
        for ul in pl["user_lists"]:
            x = cc()
            x.negative = True
            x.user_list.user_list = ul
        for ui in pl["interests"]:
            cc().user_interest.user_interest_category = ui
        for text, mt in pl["negatives"]:
            x = cc()
            x.negative = True
            x.keyword.text = text
            x.keyword.match_type = E.KeywordMatchTypeEnum[mt]
        css = new_op().campaign_shared_set_operation.create
        css.campaign = c_rn
        css.shared_set = shared_neg_rn
        for asset, ft in pl["assets"]:
            ca = new_op().campaign_asset_operation.create
            ca.campaign = c_rn
            ca.asset = asset
            ca.field_type = E.AssetFieldTypeEnum[ft]

        for g in pl["groups"]:
            ag_rn = ag_svc.ad_group_path(CID, tid())
            ag = new_op().ad_group_operation.create
            ag.resource_name = ag_rn
            ag.name = g["name"]
            ag.campaign = c_rn
            ag.status = E.AdGroupStatusEnum.ENABLED
            ag.type_ = E.AdGroupTypeEnum.SEARCH_STANDARD
            ag.cpc_bid_micros = 10000  # as in the source groups; the portfolio sets the bids
            for text, mt, _ in g["keywords"]:
                k = new_op().ad_group_criterion_operation.create
                k.ad_group = ag_rn
                k.status = E.AdGroupCriterionStatusEnum.ENABLED
                k.keyword.text = text
                k.keyword.match_type = E.KeywordMatchTypeEnum[mt]
            for text, mt in g["negatives"]:
                k = new_op().ad_group_criterion_operation.create
                k.ad_group = ag_rn
                k.negative = True
                k.keyword.text = text
                k.keyword.match_type = E.KeywordMatchTypeEnum[mt]
            for ad in g["ads"]:
                a = new_op().ad_group_ad_operation.create
                a.ad_group = ag_rn
                a.status = E.AdGroupAdStatusEnum.ENABLED
                a.ad.final_urls.extend(ad["urls"])
                rsa = a.ad.responsive_search_ad
                for text, pin in ad["headlines"]:
                    t = client.get_type("AdTextAsset")
                    t.text = text
                    if pin:
                        t.pinned_field = pin
                    rsa.headlines.append(t)
                for text, pin in ad["descriptions"]:
                    t = client.get_type("AdTextAsset")
                    t.text = text
                    if pin:
                        t.pinned_field = pin
                    rsa.descriptions.append(t)
                rsa.path1 = ad["path1"]
                rsa.path2 = ad["path2"]
            for asset, ft in g["assets"]:
                aa = new_op().ad_group_asset_operation.create
                aa.ad_group = ag_rn
                aa.asset = asset
                aa.field_type = E.AssetFieldTypeEnum[ft]

    request = client.get_type("MutateGoogleAdsRequest")
    request.customer_id = CID
    request.mutate_operations.extend(ops)
    request.validate_only = args.validate
    try:
        resp = ga.mutate(request=request)
    except GoogleAdsException as e:
        raise SystemExit("mutate failed, nothing created:\n%s" % "\n".join(
            "  op %s: %s %s" % (er.location.field_path_elements[0].index if er.location.field_path_elements else "-", er.message,
                               er.details.policy_violation_details or er.details.policy_finding_details or "")
            for er in e.failure.errors))
    if args.validate:
        print("validated only - nothing created (%d operations)" % len(ops))
    else:
        print("created %s (PAUSED), %d operations" % (", ".join(n["name"] for n in NEW), len(resp.mutate_operation_responses)))
        match_source_settings(client, ga, validate_only=False)


if __name__ == "__main__":
    main()
