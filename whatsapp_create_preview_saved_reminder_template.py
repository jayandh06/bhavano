"""Creates the "preview_saved_reminder_v1" WhatsApp Business template via Meta's Graph API.

A reminder for an ad saved at the post-ad Preview step and never posted (`publishState = 'pending_checkout'`,
`previewOnly = true`), sent only to a seller with no email and no app, who otherwise gets no reminder at all. The
pending_checkout_reminder template cannot be reused: it says a payment was not received, and a seller who stopped at
Preview never started one. See docs/plans/consolidate-fee-and-featured-placement.md.

Copy follows what got pending_checkout_reminder_v3 approved as UTILITY (see that script's docstring): a plain status
statement, no payment or benefit wording, no footer. The button just opens the ad; the checkout opens from there.

PREVIEWS BY DEFAULT. Run with no arguments and it prints the exact template Meta would receive. Only --submit calls the
API. The wording lives in apps/bff/notification-templates/whatsapp/preview-saved-reminder/.

After approval: make it available in MSG91 and set MSG91_WHATSAPP_PREVIEW_SAVED_REMINDER_TEMPLATE_NAME and
MSG91_WHATSAPP_PREVIEW_SAVED_REMINDER_NAMESPACE (from the MSG91 dashboard's Code snippet) in production. The button's
base URL ends in `openPublishCheckout=`; the app sends only the listing id as its suffix.

Run: python whatsapp_create_preview_saved_reminder_template.py            (preview only)
     python whatsapp_create_preview_saved_reminder_template.py --submit   (actually submit)
"""

import os
import sys
import json
import urllib.request
import urllib.error

from dotenv import load_dotenv

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

for candidate in ("apps/bff/.env", ".env"):
    if os.path.exists(candidate):
        load_dotenv(candidate, override=False)

TOKEN = os.getenv("WHATSAPP_ACCESS_TOKEN")
WABA_ID = os.getenv("WHATSAPP_BUSINESS_ACCOUNT_ID")
VERSION = os.getenv("WHATSAPP_API_VERSION") or "v23.0"
LANGUAGE = os.getenv("WHATSAPP_TEMPLATE_LANGUAGE") or "en"

TEMPLATE_NAME = "preview_saved_reminder_v1"

TEMPLATE_DIR = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "apps", "bff", "notification-templates", "whatsapp", "preview-saved-reminder",
)


def read_field(filename):
    with open(os.path.join(TEMPLATE_DIR, filename), "r", encoding="utf-8") as f:
        return f.read().strip()


HEADER_TEXT = read_field("header.txt")
BODY_TEXT = read_field("body.txt")
# No footer: dropping it is what got pending_checkout_reminder_v3 approved as UTILITY.
BUTTON_TEXT = read_field("buttonLabel.txt")
BUTTON_URL_BASE = read_field("buttonUrlBase.txt")
BUTTON_URL_EXAMPLE = read_field("buttonUrlExample.txt")

LIMITS = {"header": 60, "body": 1024, "button_text": 25}


def check_lengths():
    lengths = {
        "header": len(HEADER_TEXT),
        "body": len(BODY_TEXT),
        "button_text": len(BUTTON_TEXT),
    }
    print("--- Character counts ---")
    ok = True
    for part, limit in LIMITS.items():
        n = lengths[part]
        status = "OK" if n <= limit else "TOO LONG"
        if n > limit:
            ok = False
        print("  %-12s %4d / %4d  %s" % (part, n, limit, status))
    return ok


def build_payload(category):
    return {
        "name": TEMPLATE_NAME,
        "language": LANGUAGE,
        "category": category,
        "parameter_format": "named",
        "components": [
            {"type": "HEADER", "format": "TEXT", "text": HEADER_TEXT},
            {
                "type": "BODY",
                "text": BODY_TEXT,
                "example": {"body_text_named_params": [
                    {"param_name": "name", "example": "Ravi"},
                    {"param_name": "title", "example": "2 BHK for rent in Koramangala"},
                ]},
            },
            {
                "type": "BUTTONS",
                "buttons": [
                    {
                        "type": "URL",
                        "text": BUTTON_TEXT,
                        "url": BUTTON_URL_BASE + "{{1}}",
                        "example": [BUTTON_URL_BASE + BUTTON_URL_EXAMPLE],
                    },
                ],
            },
        ],
    }


def show_preview(category):
    print("=" * 60)
    print("PREVIEW — nothing has been submitted")
    print("=" * 60)
    print("\nHEADER  (static, no variables)")
    print("  " + HEADER_TEXT)
    print("\nBODY  (variables: {{name}}, {{title}})")
    for line in BODY_TEXT.split("\n"):
        print("  " + line)
    print("  ---- with example values ----")
    for line in BODY_TEXT.replace("{{name}}", "Ravi").replace(
        "{{title}}", "2 BHK for rent in Koramangala"
    ).split("\n"):
        print("  " + line)
    print("\nFOOTER: none")
    print("\nBUTTON  (URL, dynamic — one variable appended to a fixed prefix)")
    print("  [%s]" % BUTTON_TEXT)
    print("  -> %s{{1}}" % BUTTON_URL_BASE)
    print("  example resolves to: %s%s" % (BUTTON_URL_BASE, BUTTON_URL_EXAMPLE))
    print("\nCategory: %s" % category)
    print()
    check_lengths()


def post(url, payload):
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode(),
        headers={"Authorization": "Bearer %s" % TOKEN, "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req) as r:
            return json.load(r), None
    except urllib.error.HTTPError as e:
        return None, e.read().decode("utf-8", "replace")
    except Exception as e:  # noqa: BLE001 - surfacing any transport failure verbatim is the point
        return None, str(e)


def main():
    category = "UTILITY"
    submitting = "--submit" in sys.argv

    show_preview(category)
    print(
        "\nNOTE: submitting as %s. Meta can still reclassify it as MARKETING. After approval, make the template "
        "available in MSG91 and set MSG91_WHATSAPP_PREVIEW_SAVED_REMINDER_TEMPLATE_NAME plus its namespace "
        "from MSG91's dashboard Code snippet." % category
    )

    if not submitting:
        print("\nPreview only — rerun with --submit to actually create this on Meta.")
        return

    if not TOKEN or not WABA_ID:
        print("\nMissing WHATSAPP_ACCESS_TOKEN or WHATSAPP_BUSINESS_ACCOUNT_ID in .env — nothing to submit.")
        sys.exit(1)

    if not check_lengths():
        print("\nOver a limit above — Meta will reject this. Trim the text and rerun.")
        sys.exit(1)

    print("\n--- Submitting %r (%s, %s) ---" % (TEMPLATE_NAME, LANGUAGE, category))
    data, err = post(
        "https://graph.facebook.com/%s/%s/message_templates" % (VERSION, WABA_ID),
        build_payload(category),
    )
    if err:
        print("FAILED: %s" % err.strip()[:800])
        sys.exit(1)

    print("Submitted: %s" % json.dumps(data))
    print(
        "\nStatus will show PENDING until Meta reviews it. The app uses MSG91 for this reminder; "
        "after approval, configure the template name and namespace from MSG91's dashboard."
    )


if __name__ == "__main__":
    main()
