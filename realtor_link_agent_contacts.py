#!/usr/bin/env python3
"""Link each imported US realtor listing to its listing agent's contact, so a seeker's
"show contact" reveals the agent's phone/email (ContactRevealService falls back to
Listing.claimContact for Bulk Import listings).

Writes SQL for one transaction: one OutreachContact per listing (claimContactId is @unique)
plus the Listing.claimContactId link. The contacts are kept out of every outreach send:
  - consentState 'opted_out' (campaigns, claim reminders and direct sends all skip it)
  - cityId/areaId left null (city-targeted campaigns and claim reminders need them)
  - tags realtor_us_import + do_not_contact, businessCategory us_listing_agent
Only listings still owned by the Bulk Import account and not yet linked are touched.

Usage (on bhavano-us, from leads_output/realtor_us_all):
  python3 realtor_link_agent_contacts.py --owner-id ID > link.sql
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f link.sql
Rollback: see docs/plans/us-realtor-listings-import.md.
"""
import argparse, csv, glob, json, re, sys, uuid

NS = uuid.UUID("2b7e4c1a-93f0-4d5e-8a61-0c9f7d3e5b24")
TAGS = ["realtor_us_import", "do_not_contact"]
CATEGORY = "us_listing_agent"


def q(v):
    if v is None:
        return "NULL"
    return "'" + str(v).replace("'", "''") + "'"


def us_phone(raw):
    d = re.sub(r"\D", "", raw or "")
    if len(d) == 11 and d.startswith("1"):
        d = d[1:]
    if len(d) != 10:
        return None, None
    return f"+1 ({d[:3]}) {d[3:6]}-{d[6:]}", "+1" + d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--owner-id", required=True)
    ap.add_argument("--state", default="us_import_state.json")
    a = ap.parse_args()
    csv.field_size_limit(10**9)
    rows = {}
    for f in sorted(glob.glob("facts_*.csv")):
        for r in csv.DictReader(open(f, newline="", encoding="utf-8")):
            rows[r["href"]] = r
    state = json.load(open(a.state))
    out = ["SET LOCAL statement_timeout = '60s';"]
    n = skipped = 0
    for href, s in state.items():
        lid = s.get("listingId") if isinstance(s, dict) else None
        r = rows.get(href)
        if not lid or not r:
            continue
        phone, e164 = us_phone(r.get("primary_agent_phone"))
        email = (r.get("primary_agent_email") or "").strip().lower() or None
        if email and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
            email = None
        name = (r.get("primary_agent_name") or "").strip() or (r.get("primary_office_name") or "").strip()
        if not (phone or email) or not name:
            skipped += 1
            continue
        office = (r.get("primary_office_name") or "").strip()
        cid = "rus" + uuid.uuid5(NS, href).hex[:22]
        notes = f"Listing agent from realtor.com import. Office: {office}" if office else "Listing agent from realtor.com import."
        out.append(
            'INSERT INTO "OutreachContact" (id, name, phone, "phoneE164", email, source, "sourceRef", '
            '"businessCategory", tags, notes, "consentState", "consentSource", "optedOutAt", "createdAt", "updatedAt") '
            f"SELECT {q(cid)}, {q(name)}, {q(phone)}, {q(e164)}, {q(email)}, 'scrape', {q(href)}, "
            f"{q(CATEGORY)}, ARRAY[{','.join(q(t) for t in TAGS)}]::text[], {q(notes)}, 'opted_out', "
            "'realtor-us-import: listing agent, never consented; reveal only, do not contact', now(), now(), now() "
            f'WHERE EXISTS (SELECT 1 FROM "Listing" WHERE id = {q(lid)} AND "ownerId" = {q(a.owner_id)} AND "claimContactId" IS NULL) '
            "ON CONFLICT (id) DO NOTHING;"
        )
        out.append(
            f'UPDATE "Listing" SET "claimContactId" = {q(cid)} WHERE id = {q(lid)} '
            f'AND "ownerId" = {q(a.owner_id)} AND "claimContactId" IS NULL '
            f'AND EXISTS (SELECT 1 FROM "OutreachContact" WHERE id = {q(cid)});'
        )
        n += 1
    print("\n".join(out))
    print(f"-- {n} listings to link, {skipped} without agent phone/email", file=sys.stderr)


if __name__ == "__main__":
    main()
