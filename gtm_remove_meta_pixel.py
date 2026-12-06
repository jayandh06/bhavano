"""Removes the Meta Pixel from container GTM-N46D868W (Meta ads stopped, 2026-12-06).

Steps 1-5 of docs/plans/gtm-container-trim.md, done through the API instead of the UI:
  - deletes the Pixel template tag, the second GA4 Google tag on DOM Ready, their DOM Ready
    trigger, the Pixel id variable, the Pixel's custom template, and the extra
    `POST_AD_OR_SIGNUP` conversion linker;
  - keeps the GA4 forwarding tag (`...-Web-Tag-GA4_Event`), its trigger and `Exception - already
    sent to GA4`, and renames the tag and trigger so they no longer look like Meta's;
  - does NOT touch `Google Tag AW-18351718445`: combining it into the GA4 Google tag happens in the
    Google tag UI first (step 6 of the plan).

Refuses to run if the workspace has unpublished changes, and refuses to delete anything still
referenced by what stays. Publishing is separate: python gtm_publish.py --name "..."

Run: python gtm_remove_meta_pixel.py --dry-run
     python gtm_remove_meta_pixel.py
Rollback: python gtm_publish.py --rollback-to <version live before>
"""

import argparse
import json
import os

from dotenv import load_dotenv

load_dotenv(os.path.join(os.getcwd(), ".env"))

import gtm_api  # noqa: E402

P = "FB_CONVERSIONS_API-1112805525054100-Web-"
DELETE_TAGS = [P + "Tag-Pixel_Template", P + "Tag-GA4_Config", "POST_AD_OR_SIGNUP"]
DELETE_TRIGGERS = [P + "Trigger-DOM_Ready"]
# Only the Pixel's id goes. Event_ID_Constant, Get_Event_ID, FBEventName and the _fbp/_fbc cookie
# variables are also read by the GA4 forwarding tag as event parameters; they stay so that tag is
# not edited at all.
DELETE_VARIABLES = [P + "Variable-Pixel_ID"]
RENAME = {
    ("tags", P + "Tag-GA4_Event"): "GA4 - forward other events",
    ("triggers", P + "Trigger-Custom_Event"): "CE - any event (GA4 forwarding)",
}


def by_name(items):
    return {i["name"]: i for i in items}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    container = gtm_api.find_container()
    ws_obj = gtm_api.default_workspace(container)
    ws = ws_obj["path"].lstrip("/")

    status = gtm_api.get("/%s/status" % ws)
    pending = status.get("workspaceChange", [])
    if pending:
        raise SystemExit("Workspace has %d unpublished change(s); publish or revert them first." % len(pending))

    tags = by_name(gtm_api.get("/%s/tags" % ws).get("tag", []))
    trigs = by_name(gtm_api.get("/%s/triggers" % ws).get("trigger", []))
    vars_ = by_name(gtm_api.get("/%s/variables" % ws).get("variable", []))
    templates = gtm_api.get("/%s/templates" % ws).get("template", [])

    for name in DELETE_TAGS:
        if name not in tags:
            raise SystemExit("Tag not found: %s" % name)
    pixel = tags[DELETE_TAGS[0]]
    pixel_type = pixel["type"]  # cvt_<containerId>_<templateId> style id
    # A gallery template's tag type (cvt_5RM3Q) does not contain its templateId, so match the
    # gallery repository instead.
    template = next((t for t in templates
                     if "FacebookPixel" in t.get("galleryReference", {}).get("repository", "")), None)

    # Nothing that stays may reference what goes.
    keep = [t for n, t in tags.items() if n not in DELETE_TAGS]
    keep += [t for n, t in trigs.items() if n not in DELETE_TRIGGERS]
    keep += [v for n, v in vars_.items() if n not in DELETE_VARIABLES]
    keep_blob = json.dumps(keep)
    for name in DELETE_VARIABLES:
        if name not in vars_:
            raise SystemExit("Variable not found: %s" % name)
        if "{{%s}}" % name in keep_blob:
            raise SystemExit("Still referenced, not deleting: %s" % name)
    for name in DELETE_TRIGGERS:
        tid = trigs[name]["triggerId"]
        users = [t["name"] for t in keep if tid in (t.get("firingTriggerId", []) + t.get("blockingTriggerId", []))]
        if users:
            raise SystemExit("Trigger %s still used by %s" % (name, users))
    if pixel_type in json.dumps([t for t in keep if "tagId" in t]):
        raise SystemExit("Another tag still uses the Pixel template type %s" % pixel_type)

    print("Container %s, workspace %s%s" % (container["publicId"], ws_obj["name"], "   [DRY RUN]" if args.dry_run else ""))
    print("Pixel tag type: %s; template: %s" % (pixel_type, template and template.get("name")))

    def do(method, path, label, **kw):
        print("  %-7s %s" % (method, label))
        if not args.dry_run:
            gtm_api.call(method, path, **kw)

    for name in DELETE_TAGS:
        do("DELETE", "/" + tags[name]["path"].lstrip("/"), "tag " + name)
    for name in DELETE_TRIGGERS:
        do("DELETE", "/" + trigs[name]["path"].lstrip("/"), "trigger " + name)
    for name in DELETE_VARIABLES:
        do("DELETE", "/" + vars_[name]["path"].lstrip("/"), "variable " + name)
    if template:
        do("DELETE", "/" + template["path"].lstrip("/"), "template " + template["name"])
    else:
        print("  (no matching custom template found; leaving templates alone)")

    for (kind, old), new in RENAME.items():
        items = tags if kind == "tags" else trigs
        if old not in items:
            print("  skip    rename %s (not found)" % old)
            continue
        body = dict(items[old])
        body["name"] = new
        do("PUT", "/" + body["path"].lstrip("/"), "rename %s -> %s" % (old, new),
           params={"fingerprint": body["fingerprint"]}, json=body)

    print("\nDone. Next: python gtm_publish.py --dry-run, then publish." if not args.dry_run else "\n[dry run] nothing changed.")


if __name__ == "__main__":
    main()
