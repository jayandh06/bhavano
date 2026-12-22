"""Read-only checkpoint report for the Tier 3A owner campaigns: tier, campaign, ad group and city results since
launch, against the gates in docs/plans/india-ads-city-tier-expansion.md. Changes nothing in Google Ads.

  python ads_t3a_checkpoint.py                       # launch day to yesterday
  python ads_t3a_checkpoint.py --prefix Other-Metro- --start 2026-12-01 --end 2026-12-14   # any other tier/dates
"""
import argparse
import collections
import datetime as dt
import sys

from ads_setup_conversions import make_client

CUSTOMER = "4214066478"  # India account, always: never the US one
LAUNCH = dt.date(2026, 12, 19)
POST = "Post ad success"

ap = argparse.ArgumentParser()
ap.add_argument("--prefix", default="T3A-")
ap.add_argument("--start", type=dt.date.fromisoformat, default=LAUNCH)
ap.add_argument("--end", type=dt.date.fromisoformat, default=dt.date.today() - dt.timedelta(days=1))
a = ap.parse_args()
sys.stdout.reconfigure(encoding="utf-8")
if a.end < a.start:
    raise SystemExit("No full day of data yet.")
svc = make_client().get_service("GoogleAdsService")
WHERE = f"segments.date BETWEEN '{a.start}' AND '{a.end}' AND campaign.name LIKE '{a.prefix}%'"


def q(s):
    return list(svc.search(customer_id=CUSTOMER, query=s))


def collect(view, field, key):
    """cost/clicks and conversions need separate queries: segmenting by conversion action drops cost."""
    t = collections.defaultdict(lambda: collections.defaultdict(float))
    for r in q(f"SELECT campaign.name, {field}, metrics.cost_micros, metrics.clicks, metrics.impressions FROM {view} WHERE {WHERE}"):
        d = t[key(r)]
        d["cost"] += r.metrics.cost_micros / 1e6
        d["clicks"] += r.metrics.clicks
        d["impr"] += r.metrics.impressions
    for r in q(f"SELECT campaign.name, {field}, segments.conversion_action_name, metrics.all_conversions, "
               f"metrics.all_conversions_value FROM {view} WHERE {WHERE}"):
        name, d = r.segments.conversion_action_name, t[key(r)]
        if name == POST:
            d["posts"] += r.metrics.all_conversions
        elif "purchase" in name.lower():
            d["paid"] += r.metrics.all_conversions
            d["value"] += r.metrics.all_conversions_value
    return t


def show(title, t):
    print(f"\n== {title}\n{'':44s} {'cost':>7s} {'impr':>7s} {'clicks':>6s} {'posts':>6s} {'paid':>5s} {'value':>6s} {'cost/post':>9s} {'value/Rs1':>9s}")
    for k, d in sorted(t.items(), key=lambda kv: -kv[1]["cost"]):
        cpp = f"{d['cost'] / d['posts']:.0f}" if d["posts"] else "-"
        vpr = f"{d['value'] / d['cost']:.2f}" if d["cost"] else "-"
        print(f"{k[:44]:44s} {d['cost']:7.0f} {d['impr']:7.0f} {d['clicks']:6.0f} {d['posts']:6.1f} {d['paid']:5.1f} {d['value']:6.0f} {cpp:>9s} {vpr:>9s}")


print(f"{a.prefix} {a.start} to {a.end} ({(a.end - a.start).days + 1} full days; launch day counts as the first)")
for r in q(f"SELECT campaign.name, campaign.status, campaign.primary_status, campaign_budget.amount_micros FROM campaign "
           f"WHERE campaign.name LIKE '{a.prefix}%' AND campaign.status != 'REMOVED'"):
    print(f"  {r.campaign.name}: {r.campaign.status.name}, {r.campaign.primary_status.name}, Rs {r.campaign_budget.amount_micros / 1e6:.0f}/day")

camps = collect("campaign", "campaign.id", lambda r: r.campaign.name)
tier = collections.defaultdict(float)
for d in camps.values():
    for k, v in d.items():
        tier[k] += v
show("tier", {"all campaigns": tier})
show("campaign", camps)
show("ad group", collect("ad_group", "ad_group.name", lambda r: r.ad_group.name))

raw = collect("user_location_view", "segments.geo_target_city", lambda r: r.segments.geo_target_city)
ids = sorted({k for k in raw if k})
names = {}
if ids:
    inlist = ",".join(f"'{i}'" for i in ids)
    names = {r.geo_target_constant.resource_name: r.geo_target_constant.name for r in
             q(f"SELECT geo_target_constant.resource_name, geo_target_constant.name FROM geo_target_constant WHERE geo_target_constant.resource_name IN ({inlist})")}
cities = {f"{names.get(k, 'unknown')} [{k.split('/')[-1] or '-'}]": d for k, d in raw.items()}
show("city (where the person was)", cities)

print("\n== limits from the plan")
cost, posts, value = tier["cost"], tier["posts"], tier["value"]
cpp = cost / posts if posts else float("inf")
ratio = value / cost if cost else 0


def line(label, hit, detail):
    print(f"  {'HIT ' if hit else 'ok  '} {label}: {detail}")


cpp_text = f"Rs {cpp:.0f}" if posts else "no posts"
line("26 Dec, tier off if under 10 posts on Rs 3,500+ spend", cost >= 3500 and posts < 10, f"{posts:.1f} posts, Rs {cost:.0f}")
line("2 Jan, tier off if cost/post over Rs 250", cost > 0 and cpp > 250, cpp_text)
line("16 Jan, tier off if cost/post over Rs 200", cost > 0 and cpp > 200, cpp_text)
line("16 Jan, tier off if value per Rs 1 under 0.15", cost > 0 and ratio < 0.15, f"{ratio:.2f}")
for name, d in cities.items():
    c, p = d["cost"], d["posts"]
    if c >= 1500 and p < 0.5:
        line("2 Jan, remove city with Rs 1,500+ and no posts", True, f"{name} Rs {c:.0f}")
    if c >= 2500 and (not p or c / p > 300):
        line("16 Jan, remove city with Rs 2,500+ and cost/post over Rs 300", True, f"{name} Rs {c:.0f}, {p:.1f} posts")
print("Only the limits for the checkpoint date being reviewed (or earlier) apply; later ones are shown for information.")
