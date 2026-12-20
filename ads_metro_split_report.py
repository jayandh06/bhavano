"""Read-only: India Metro / Other-Metro owner campaigns split into Delhi NCR and other cities, plus the six
"sell property in <city>" keywords added 2026-12-20. Changes nothing in Google Ads.

  python ads_metro_split_report.py --start 2026-12-19 --end 2026-12-25
"""
import argparse
import collections
import sys

from ads_setup_conversions import make_client

CID = "4214066478"
NCR = {"Delhi", "New Delhi", "Noida", "Greater Noida", "Ghaziabad", "Gurugram", "Faridabad"}
NEW_KEYWORDS = ["sell property in " + c for c in ("bangalore", "hyderabad", "chennai", "mumbai", "jaipur", "kolkata")]

ap = argparse.ArgumentParser()
ap.add_argument("--start", required=True)
ap.add_argument("--end", required=True)
a = ap.parse_args()
sys.stdout.reconfigure(encoding="utf-8")
svc = make_client().get_service("GoogleAdsService")


def q(s):
    return list(svc.search(customer_id=CID, query=s))


def collect(view, field, key, where):
    t = collections.defaultdict(lambda: collections.defaultdict(float))
    w = f"segments.date BETWEEN '{a.start}' AND '{a.end}' AND {where}"
    for r in q(f"SELECT campaign.name, {field}, metrics.cost_micros, metrics.clicks, metrics.impressions FROM {view} WHERE {w}"):
        d = t[key(r)]
        d["cost"] += r.metrics.cost_micros / 1e6
        d["clicks"] += r.metrics.clicks
        d["impr"] += r.metrics.impressions
    for r in q(f"SELECT campaign.name, {field}, segments.conversion_action_name, metrics.all_conversions, metrics.all_conversions_value FROM {view} WHERE {w}"):
        n, d = r.segments.conversion_action_name, t[key(r)]
        if n == "Post ad success":
            d["posts"] += r.metrics.all_conversions
        elif "purchase" in n.lower():
            d["paid"] += r.metrics.all_conversions
            d["value"] += r.metrics.all_conversions_value
    return t


def show(title, t):
    print(f"\n== {title}\n{'':52s} {'cost':>7s} {'impr':>6s} {'clicks':>6s} {'posts':>6s} {'paid':>5s} {'value':>6s} {'per Rs100':>9s}")
    for k, d in sorted(t.items()):
        back = f"{100 * d['value'] / d['cost']:.0f}" if d["cost"] else "-"
        print(f"{k[:52]:52s} {d['cost']:7.0f} {d['impr']:6.0f} {d['clicks']:6.0f} {d['posts']:6.1f} {d['paid']:5.1f} {d['value']:6.0f} {back:>9s}")


OWNERS = "campaign.name LIKE '%Metro-%' AND campaign.name NOT LIKE '%Seeker%'"
raw = collect("geographic_view", "segments.geo_target_city", lambda r: (r.campaign.name, r.segments.geo_target_city), OWNERS)
ids = ",".join(sorted({f"'{g}'" for _, g in raw if g}))
names = {r.geo_target_constant.resource_name: r.geo_target_constant.name for r in q(
    f"SELECT geo_target_constant.resource_name, geo_target_constant.name FROM geo_target_constant WHERE geo_target_constant.resource_name IN ({ids})")} if ids else {}
split = collections.defaultdict(lambda: collections.defaultdict(float))
city = collections.defaultdict(lambda: collections.defaultdict(float))
for (camp, g), d in raw.items():
    c = names.get(g, "(city not known)")
    for m, v in d.items():
        split[f"{camp[:34]} | {'NCR' if c in NCR else 'other cities'}"][m] += v
        split[f"~ALL OWNER CAMPAIGNS | {'NCR' if c in NCR else 'other cities'}"][m] += v
        city[c][m] += v
show("campaign, NCR against other cities (by where the person was)", split)
show("city, all owner campaigns", city)
kw = ",".join(f"'{k}'" for k in NEW_KEYWORDS)
show("keywords added 2026-12-20", collect("keyword_view", "ad_group_criterion.keyword.text", lambda r: r.ad_group_criterion.keyword.text,
     f"ad_group_criterion.keyword.text IN ({kw}) AND ad_group_criterion.keyword.match_type = 'EXACT'"))
