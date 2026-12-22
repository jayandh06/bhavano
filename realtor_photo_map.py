#!/usr/bin/env python3
"""Map realtor.com listing URLs to their 1280x960 .webp photo names.

Reads one or more CSVs (the facts_*.csv files), de-duplicates listing URLs
across all of them, and writes a JSON map:
    { listing_url: ["<id>-m<n>rd-w1280_h960.webp", ...] }   (slider order)

Photo names come from the data already in the CSVs: the photo_urls list inside
the actor_response_json column. No realtor.com request is made for a listing
that has it.

Listings with no photo data are reported. With --fetch-missing, only those are
fetched from realtor.com (one at a time, honest User-Agent, fixed delay, and
the run STOPS on 403/429 instead of retrying). Listings are mixed across cities
so a partial run covers many cities.

Usage:
  python3 realtor_photo_map.py OUTPUT.json facts_a.csv [facts_b.csv ...]
      [--column href] [--city-column searched_city] [--json-column actor_response_json]
      [--fetch-missing] [--delay 5] [--limit N] [--seed 42]
"""
import argparse
import csv
import json
import os
import random
import re
import sys
import time
import urllib.error
import urllib.request

csv.field_size_limit(sys.maxsize)

PREFIX = "https://www.realtor.com/"
USER_AGENT = "bhavano-photo-map/1.0 (python urllib)"
NEXT_DATA_RE = re.compile(r'<script[^>]*id="__NEXT_DATA__"[^>]*>(.*?)</script>', re.S)
# Two photo formats seen in the data:
#   http://ap.rdcpix.com/c6f4...l-m1774760627s.jpg -> c6f4...l-m1774760627
#   http://ar.rdcpix.com/9cb2...c-f3438245914s.jpg -> 9cb2...c-f3438245914
# Both take the "rd-w1280_h960.webp" suffix, served from the same host (ap/ar).
BASE_RE = re.compile(r"rdcpix\.com/([^/?#]+?-[mf]\d+)[a-z]*\.(?:jpg|jpeg|webp|png)", re.I)


class Blocked(Exception):
    pass


def to_names(photo_urls):
    names = []
    for u in photo_urls or []:
        b = BASE_RE.search(u or "")
        if b:
            n = f"{b.group(1)}rd-w1280_h960.webp"
            if n not in names:
                names.append(n)
    return names


def load_listings(paths, column, city_column, json_column):
    """One entry per unique URL across all files: url -> (city, names or None).

    If a URL appears in several files, the first one with photo data wins.
    """
    listings = {}
    rows = 0
    for path in paths:
        with open(path, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                rows += 1
                url = (row.get(column) or "").strip()
                if not url.startswith(PREFIX):
                    continue
                names = None
                raw = row.get(json_column) or ""
                if raw:
                    try:
                        names = to_names(json.loads(raw).get("photo_urls")) or None
                    except (ValueError, AttributeError):
                        names = None
                city = (row.get(city_column) or "").strip() or "?"
                if url not in listings or (listings[url][1] is None and names):
                    listings[url] = (city, names)
    print(f"{rows} rows in {len(paths)} files -> {len(listings)} unique listing URLs",
          flush=True)
    return listings


def mixed_order(urls_with_city, seed):
    """Round-robin across cities (random city order, shuffled within each city)."""
    by_city = {}
    for url, city in urls_with_city:
        by_city.setdefault(city, []).append(url)
    rng = random.Random(seed)
    queues = list(by_city.values())
    for q in queues:
        rng.shuffle(q)
    rng.shuffle(queues)
    out = []
    while queues:
        out.extend(q.pop() for q in queues)
        queues = [q for q in queues if q]
    return out


def fetch_names(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            html = r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        if e.code in (403, 429):
            raise Blocked(f"HTTP {e.code}")
        raise
    m = NEXT_DATA_RE.search(html)
    if not m:
        return []
    try:
        photos = json.loads(m.group(1))["props"]["pageProps"]["initialReduxState"][
            "propertyDetails"]["photos"] or []
    except (KeyError, TypeError, ValueError):
        return []
    return to_names([(p or {}).get("href") for p in photos])


def save(path, data):
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        json.dump(data, f, indent=1)
    os.replace(path + ".tmp", path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("output_json")
    ap.add_argument("input_csv", nargs="+")
    ap.add_argument("--column", default="href")
    ap.add_argument("--city-column", default="searched_city")
    ap.add_argument("--json-column", default="actor_response_json")
    ap.add_argument("--fetch-missing", action="store_true",
                    help="fetch realtor.com pages for listings with no photo data")
    ap.add_argument("--delay", type=float, default=5.0)
    ap.add_argument("--limit", type=int, default=0, help="max pages to fetch")
    ap.add_argument("--seed", type=int, default=42)
    a = ap.parse_args()

    result = {}
    if os.path.exists(a.output_json):
        with open(a.output_json, encoding="utf-8") as f:
            result = json.load(f)

    listings = load_listings(a.input_csv, a.column, a.city_column, a.json_column)
    from_csv = 0
    for url, (city, names) in listings.items():
        if names and not result.get(url):
            result[url] = names
            from_csv += 1
    save(a.output_json, result)
    missing = [(u, c) for u, (c, n) in listings.items() if not result.get(u)]
    print(f"{from_csv} added from CSV photo data; {len(missing)} listings have no "
          f"photo data", flush=True)

    if not missing:
        return
    if not a.fetch_missing:
        print("Run again with --fetch-missing to fetch only those pages.", flush=True)
        return

    todo = mixed_order(missing, a.seed)
    if a.limit:
        todo = todo[: a.limit]
    for i, url in enumerate(todo, 1):
        try:
            names = fetch_names(url)
        except Blocked as e:
            print(f"STOPPED: realtor.com answered {e} on {url}. Not retrying; "
                  "progress is saved.", flush=True)
            break
        except Exception as e:
            print(f"[{i}/{len(todo)}] ERROR {url}: {e}", flush=True)
            names = []
        result[url] = names
        save(a.output_json, result)
        print(f"[{i}/{len(todo)}] {len(names)} photos  {url}", flush=True)
        if i < len(todo):
            time.sleep(a.delay)


if __name__ == "__main__":
    main()
