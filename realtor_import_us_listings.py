#!/usr/bin/env python3
"""Import realtor.com listings (Apify facts_*.csv) into Bhavano US through the real listing API.

Same path as bulk_upload_listings.py: photos go to POST /uploads, then POST /listings, under the
US Bulk Import owner account, so validation, moderation and R2 photo storage all apply.

Mapping (approved 2026-12-10):
  single_family/house/duplex_triplex/multi_family -> house    apartment -> apartment
  condos/condo/coop/condop/... -> condo                       townhomes -> townhouse
  for_sale -> sell, for_rent -> rent. Skipped: land (plot, not mapped yet), mobile/other,
  ready_to_build, rows missing price/beds/baths/sqft, rows with no downloaded photo.
  Agent name/email/phone are never sent.

Idempotent: each listing id is uuid5(realtor URL), and created ids are kept in --state, so a
rerun only creates what is new (e.g. after more photos finish downloading).

Run on the US app host from ~/bhavano/leads_output/realtor_us_all:
  AUTH_JWT_SECRET="$(docker exec bhavano-us-bff-1 printenv AUTH_JWT_SECRET)" \
  python3 ~/bhavano/realtor_import_us_listings.py --owner-id <id> [--dry-run] [--limit N]
"""
import argparse
import base64
import collections
import csv
import glob
import hashlib
import hmac
import json
import os
import random
import re
import sys
import time
import uuid

import requests

csv.field_size_limit(sys.maxsize)

MAX_PHOTOS = 6
MIN_PHOTOS = 3  # the API's own minimum (packages/types/src/photoLimits.ts)
NS = uuid.UUID("6f1c3b52-5d0e-4c55-9b1e-2a7f3d9e8c41")  # fixed namespace for listing ids

CATEGORY = {
    "single_family": "house", "house": "house", "duplex_triplex": "house", "multi_family": "house",
    "apartment": "apartment",
    "condos": "condo", "condo": "condo", "coop": "condo", "condop": "condo",
    "condo_townhome_rowhome_coop": "condo",
    "townhomes": "townhouse",
}
CATEGORY_LABEL = {"house": "House", "apartment": "Apartment", "condo": "Condo", "townhouse": "Townhouse"}
TRANSACTION = {"for_sale": "sell", "for_rent": "rent"}


def b64url(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def mint_jwt(secret, sub, role="user", ttl=3600):
    header = b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    now = int(time.time())
    payload = b64url(json.dumps({"sub": sub, "role": role, "iat": now, "exp": now + ttl},
                                separators=(",", ":")).encode())
    sig = hmac.new(secret.encode(), f"{header}.{payload}".encode(), hashlib.sha256).digest()
    return f"{header}.{payload}.{b64url(sig)}"


def num(v):
    try:
        f = float(str(v).replace(",", ""))
        return f if f == f else None
    except (TypeError, ValueError):
        return None


def city_name(searched_city):
    return searched_city.split(",")[0].strip()


def first_neighborhood(row):
    """First neighborhood the API accepts as an area name (apps/bff/src/locations/area-name.ts
    rejects names starting with near/opp/behind/beside, e.g. Chicago's "Near North Side", and
    anything over 60 characters); falls back to the city."""
    for n in (row.get("neighborhoods") or "").split(","):
        n = n.strip()
        if n and len(n) <= 60 and not re.match(r"(near|opp|opposite|behind|beside)\b", n, re.I):
            return n
    return city_name(row.get("searched_city", ""))


def build(row, details, city_ids, photo_files):
    """Return (payload, photo_paths) or (None, reason)."""
    cat = CATEGORY.get((row.get("property_type") or "").strip())
    if not cat:
        return None, f"property_type '{row.get('property_type')}' not imported"
    tt = TRANSACTION.get((row.get("status") or "").strip())
    if not tt:
        return None, f"status '{row.get('status')}' not imported"
    if cat == "apartment" and tt == "sell":
        cat = "condo"  # the API: "Apartments can only be rented. To sell a unit, list it as a Condo / Co-op."
    city_id = city_ids.get(city_name(row.get("searched_city", "")))
    if not city_id:
        return None, f"city '{row.get('searched_city')}' not in Bhavano"
    price, beds, sqft = num(row.get("list_price")), num(row.get("beds")), num(row.get("sqft"))
    full = num(row.get("full_baths"))
    if full is None:
        bc = num(row.get("baths_consolidated"))
        full = int(bc) if bc is not None else None
    if not price or price <= 0 or beds is None or full is None or not sqft:
        return None, "missing price, beds, baths or sqft"
    if len(photo_files) < MIN_PHOTOS:
        return None, f"fewer than {MIN_PHOTOS} photos downloaded"

    beds_i, full_i, sqft_i = int(beds), int(full), int(sqft)
    attrs = {"bedrooms": beds_i, "bathrooms": full_i, "carpetAreaSqft": sqft_i, "fromBroker": "yes"}
    half = num(row.get("half_baths"))
    if half:
        attrs["halfBathrooms"] = int(half)
    yb = num(row.get("year_built"))
    if yb and 1700 <= yb <= 2100:
        attrs["yearBuilt"] = int(yb)
    garage = num(row.get("garage"))
    if garage and garage > 0:
        attrs["parkingSpaces"] = int(garage)
        attrs["parkingType"] = "garage"
    hoa = num(row.get("hoa_fee"))
    if tt == "sell" and hoa and hoa > 0:  # the API: HOA fee is sale-only
        attrs["hoaFee"] = int(round(hoa))
    lot = num(row.get("lot_sqft"))
    if cat in ("house", "townhouse") and lot and round(lot / 43560, 2) >= 0.01:  # API minimum 0.01 acres
        attrs["lotSizeAcres"] = round(lot / 43560, 2)
    if tt == "sell" and str(row.get("is_new_construction", "")).lower() == "true":  # sale-only field
        attrs["newConstruction"] = "yes"

    area = first_neighborhood(row)[:120]
    label = CATEGORY_LABEL[cat]
    beds_txt = "Studio" if beds_i == 0 else f"{beds_i} Bed"
    title = f"{beds_txt} {label} for {'Sale' if tt == 'sell' else 'Rent'} in {area}"
    if len(title) < 20:
        title = f"{title}, {city_name(row['searched_city'])}"
    title = title[:150]

    desc = re.sub(r"\s+", " ", (details.get("description_text") or "")).strip()
    if len(desc) < 50:
        bits = [f"{beds_txt.lower() if beds_i == 0 else str(beds_i) + '-bedroom'}",
                f"{full_i}-bathroom {label.lower()}", f"of {sqft_i:,} sq ft"]
        desc = (f"A {' '.join(bits)} {'for sale' if tt == 'sell' else 'for rent'} in {area}, "
                f"{row.get('searched_city')}.")
        if attrs.get("yearBuilt"):
            desc += f" Built in {attrs['yearBuilt']}."
        if attrs.get("parkingSpaces"):
            desc += f" {attrs['parkingSpaces']}-car garage."
        if attrs.get("hoaFee"):
            desc += f" HOA ${attrs['hoaFee']:,}/month."
    desc = desc[:4000]

    payload = {
        "id": str(uuid.uuid5(NS, row["href"])),
        "category": cat,
        "transactionType": tt,
        "price": int(round(price)),
        "title": title,
        "cityId": city_id,
        "areaName": area,
        "description": desc,
        # rent must say "/month" (PRICE_QUALIFIER_OPTIONS); "" is "Fixed price" for sale
        "priceQualifier": "/month" if tt == "rent" else "",
        "attributes": attrs,
        "photos": [],
    }
    lat, lng = num(row.get("address_lat")), num(row.get("address_lon"))
    if lat is not None and lng is not None:
        payload["lat"], payload["lng"] = lat, lng
    return payload, photo_files


def load_city_ids(bff):
    r = requests.get(f"{bff}/locations/cities", params={"q": ""}, timeout=30)
    ids = {}
    if r.ok:
        data = r.json()
        for c in (data if isinstance(data, list) else data.get("items") or data.get("cities") or []):
            ids[c["name"]] = c["id"]
    return ids


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--owner-id", required=True)
    ap.add_argument("--bff-url", default="http://172.18.0.2:4000")
    ap.add_argument("--csv-glob", default="facts_*.csv")
    ap.add_argument("--photo-map", default="photo_map_1280x960.json")
    ap.add_argument("--images-dir", default="photos_1280x960_first6/images")
    ap.add_argument("--state", default="us_import_state.json")
    ap.add_argument("--city-ids", default="", help="JSON file {cityName: id}; else read from the API")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()

    secret = os.environ.get("AUTH_JWT_SECRET")
    if not secret and not a.dry_run:
        raise SystemExit("AUTH_JWT_SECRET not set")

    if a.city_ids:
        city_ids = json.load(open(a.city_ids))
    else:
        city_ids = load_city_ids(a.bff_url)
    if not city_ids:
        raise SystemExit("could not load city ids")

    state = json.load(open(a.state)) if os.path.exists(a.state) else {}
    photo_map = json.load(open(a.photo_map))
    on_disk = set(os.listdir(a.images_dir))

    rows, seen = [], set()
    for path in sorted(glob.glob(a.csv_glob)):
        with open(path, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                u = (row.get("href") or "").strip()
                if u.startswith("https://www.realtor.com/") and u not in seen:
                    seen.add(u)
                    rows.append(row)

    # mix cities so a partial run covers many
    by_city = collections.defaultdict(list)
    for r in rows:
        by_city[r.get("searched_city", "")].append(r)
    rng = random.Random(a.seed)
    queues = list(by_city.values())
    for q in queues:
        rng.shuffle(q)
    rng.shuffle(queues)
    ordered = []
    while queues:
        ordered.extend(q.pop() for q in queues)
        queues = [q for q in queues if q]

    token = mint_jwt(secret, a.owner_id) if secret else None
    token_at = time.time()
    skipped = collections.Counter()
    ready, created, failed = 0, 0, []
    for row in ordered:
        url = row["href"]
        if url in state:
            skipped["already imported"] += 1
            continue
        try:
            details = json.loads(row.get("actor_response_json") or "{}")
        except ValueError:
            details = {}
        names = [n for n in photo_map.get(url, [])[:MAX_PHOTOS] if n in on_disk]
        payload, extra = build(row, details, city_ids, [os.path.join(a.images_dir, n) for n in names])
        if payload is None:
            skipped[extra] += 1
            continue
        ready += 1
        if a.limit and ready > a.limit:
            break
        if a.dry_run:
            if ready <= 3:
                print(json.dumps({**payload, "photos": f"{len(extra)} files"}, indent=1))
            continue

        if time.time() - token_at > 3000:
            token, token_at = mint_jwt(secret, a.owner_id), time.time()
        hdr = {"Authorization": f"Bearer {token}"}
        try:
            for no, p in enumerate(extra, 1):
                with open(p, "rb") as f:
                    r = requests.post(f"{a.bff_url}/uploads", headers=hdr, timeout=60,
                                      data={"listingId": payload["id"], "photoNo": no},
                                      files={"file": (os.path.basename(p), f, "image/webp")})
                r.raise_for_status()
                j = r.json()
                payload["photos"].append({"photoNo": no, "hash": j["hash"], "ext": j["ext"]})
            r = requests.post(f"{a.bff_url}/listings", headers=hdr, json=payload, timeout=60)
        except requests.RequestException as e:
            failed.append((url, str(e)))
            print(f"FAILED {url}: {e}", flush=True)
            continue
        if r.status_code >= 400:
            failed.append((url, f"{r.status_code} {r.text[:300]}"))
            print(f"FAILED {url}: {r.status_code} {r.text[:300]}", flush=True)
            continue
        body = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
        state[url] = {"listingId": payload["id"], "slug": body.get("slug"),
                      "publishState": body.get("publishState"), "photos": len(payload["photos"])}
        with open(a.state + ".tmp", "w") as f:
            json.dump(state, f, indent=1)
        os.replace(a.state + ".tmp", a.state)
        created += 1
        print(f"created {payload['id']} [{body.get('publishState')}] {payload['title']}", flush=True)

    print(f"\n{'would create' if a.dry_run else 'created'}: {ready if a.dry_run else created}"
          f"{' (limit ' + str(a.limit) + ')' if a.limit else ''}; failed: {len(failed)}")
    for reason, n in skipped.most_common():
        print(f"  skipped {n}: {reason}")
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
