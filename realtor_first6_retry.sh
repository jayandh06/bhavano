#!/usr/bin/env bash
# Resume the first-6 photo download only once rdcpix stops answering 403/429.
# Run from cron. Each run:
#   1. exits at once if a previous run is still going (flock)
#   2. sends ONE request for an image not yet downloaded; if refused, logs and exits
#   3. otherwise resumes slowly: 1 worker, 1 s before each request
#   4. when the download completes, removes its own cron line
set -u
DIR=/home/ubuntu/bhavano/leads_output/realtor_us_all
OUT=$DIR/photos_1280x960_first6
LOG=$OUT/retry.log
TAG="# realtor-first6-retry"
UA="bhavano-photo-download/1.0 (python urllib)"

exec 9>"$OUT/.retry.lock"
flock -n 9 || exit 0
cd "$DIR" || exit 1
log() { echo "$(date -u '+%F %T') $*" >> "$LOG"; }

probe=$(awk -F, 'NR>1 && $6!="downloaded" && $6!="already_downloaded" && $6!="not_found" {print $4; exit}' "$OUT/photo_manifest.csv")
if [ -n "$probe" ]; then
  code=$(curl -s -o /dev/null -m 30 -w '%{http_code}' -A "$UA" "$probe")
  if [ "$code" != "200" ]; then
    log "still refused (HTTP $code) - will try again next run"
    exit 0
  fi
  log "probe OK - resuming download"
fi

python3 /home/ubuntu/bhavano/realtor_download_first6.py photo_map_1280x960.json \
  --workers 1 --delay 1 >> "$OUT/download.log" 2>&1
rc=$?
if [ $rc -eq 0 ]; then
  log "download complete - removing cron entry"
  crontab -l 2>/dev/null | grep -vF "$TAG" | crontab -
else
  log "download stopped (exit $rc) - will try again next run"
fi
