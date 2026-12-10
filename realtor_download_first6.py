#!/usr/bin/env python3
"""Download the first N (default 6) 1280x960 .webp photos of each listing.

Input: the map written by realtor_photo_map.py
    { listing_url: ["<id>-m<n>rd-w1280_h960.webp", ...] }

Output (all next to the input map unless --out-dir is given):
  <out-dir>/images/<image_name>          downloaded files, named as in the map
  <out-dir>/photo_manifest.csv           one row per download attempt
  photo_map_1280x960_with_paths.json     EVERY image of every listing:
      { listing_url: [ {"index": 1, "name": ..., "source_url": ...,
                        "local_path": ... or null}, ... ] }
      local_path is set only for images that were downloaded.

Images come from the rdcpix.com image CDN, not from realtor.com pages:
  names with "-m<digits>" -> https://ap.rdcpix.com/<name>
  names with "-f<digits>" -> https://ar.rdcpix.com/<name>

Resumable: files already on disk are skipped. A few workers at a time, honest
User-Agent; the run stops if the CDN starts answering 403/429.

Usage:
  python3 realtor_download_first6.py photo_map_1280x960.json
      [--out-dir DIR] [--first 6] [--workers 4] [--delay 0] [--limit-listings N]
"""
import argparse
import csv
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

USER_AGENT = "bhavano-photo-download/1.0 (python urllib)"
STOP = threading.Event()


def source_url(name):
    host = "ar" if re.search(r"-f\d+rd-", name) else "ap"
    return f"https://{host}.rdcpix.com/{name}"


def download(url, path, delay=0.0):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return "already_downloaded", ""
    if STOP.is_set():
        return "skipped", "stopped after block"
    if delay:
        time.sleep(delay)  # pace requests (per worker)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            if not data:
                return "error", "empty response"
            tmp = path + ".part"
            with open(tmp, "wb") as f:
                f.write(data)
            os.replace(tmp, path)
            return "downloaded", ""
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):
                STOP.set()
                return "blocked", f"HTTP {e.code}"
            if e.code == 404:
                return "not_found", "HTTP 404"
            err = f"HTTP {e.code}"
        except Exception as e:  # network hiccup: brief backoff, retry
            err = str(e)
        time.sleep(2 * (attempt + 1))
    return "error", err


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("map_json")
    ap.add_argument("--out-dir", default=None)
    ap.add_argument("--first", type=int, default=6)
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--delay", type=float, default=0.0,
                    help="seconds each worker waits before every request")
    ap.add_argument("--limit-listings", type=int, default=0)
    a = ap.parse_args()

    base = os.path.dirname(os.path.abspath(a.map_json))
    out_dir = os.path.abspath(a.out_dir or os.path.join(base, f"photos_1280x960_first{a.first}"))
    img_dir = os.path.join(out_dir, "images")
    os.makedirs(img_dir, exist_ok=True)

    with open(a.map_json, encoding="utf-8") as f:
        photo_map = json.load(f)

    listings = list(photo_map.items())
    if a.limit_listings:
        listings = listings[: a.limit_listings]

    jobs = []  # (listing_url, index, name, src, local_path)
    for url, names in listings:
        for i, name in enumerate(names[: a.first], 1):
            jobs.append((url, i, name, source_url(name), os.path.join(img_dir, name)))
    print(f"{len(listings)} listings -> {len(jobs)} images to check "
          f"(first {a.first} each) into {img_dir}", flush=True)

    results = {}
    counts = {}
    with ThreadPoolExecutor(max_workers=a.workers) as pool:
        futs = {pool.submit(download, j[3], j[4], a.delay): j for j in jobs}
        for n, fut in enumerate(as_completed(futs), 1):
            j = futs[fut]
            status, err = fut.result()
            results[(j[0], j[1])] = (status, err)
            counts[status] = counts.get(status, 0) + 1
            if n % 500 == 0 or n == len(jobs):
                print(f"{n}/{len(jobs)} {counts}", flush=True)

    manifest = os.path.join(out_dir, "photo_manifest.csv")
    with open(manifest, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["listing_url", "photo_index", "image_name", "source_url",
                    "local_path", "status", "error"])
        for url, i, name, src, path in jobs:
            status, err = results[(url, i)]
            w.writerow([url, i, name, src, path, status, err])

    on_disk = {name for name in os.listdir(img_dir) if not name.endswith(".part")}
    full = {}
    for url, names in photo_map.items():
        full[url] = [
            {"index": i, "name": name, "source_url": source_url(name),
             "local_path": os.path.join(img_dir, name) if name in on_disk else None}
            for i, name in enumerate(names, 1)
        ]
    full_path = os.path.join(base, "photo_map_1280x960_with_paths.json")
    with open(full_path + ".tmp", "w", encoding="utf-8") as f:
        json.dump(full, f, indent=1)
    os.replace(full_path + ".tmp", full_path)

    print(f"done: {counts}", flush=True)
    print(f"manifest: {manifest}", flush=True)
    print(f"full map with paths: {full_path}", flush=True)
    if STOP.is_set():
        print("STOPPED EARLY: the CDN answered 403/429. Rerun later to resume.", flush=True)
        sys.exit(2)


if __name__ == "__main__":
    main()
