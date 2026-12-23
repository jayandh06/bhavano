# `owner_alert_callback` — submit to MSG91 / Meta (Utility)

**Not yet submitted.** Until its name is set in env, callback alerts go out on the approved `owner_alert_interest` template, which names the
person and the ad and opens My listings, where the number is.

```
Callback request for your ad "{{2}}" on Bhavano: {{1}} asked you to call them on {{3}}. {{4}}. The request is saved in My listings.
```

| Slot | Value | Example |
| --- | --- | --- |
| `body_1` | the seeker's name | `Riya` |
| `body_2` | the ad's title | `PG for Women in Whitefield` |
| `body_3` | the seeker's confirmed number | `98XXXXXX10` |
| `body_4` | their optional answers, or "No visit date given" | `Wants to visit Sat, 26 Dec, morning · Double sharing` |
| `button_1` (URL, dynamic suffix) | `my-listings` | `my-listings` |

Button: **Open** → `https://www.bhavano.com/{{1}}`

Env: `MSG91_WHATSAPP_OWNER_CALLBACK_TEMPLATE_NAME`, optional `MSG91_WHATSAPP_OWNER_CALLBACK_NAMESPACE`. SMS uses the interest template too, unless
`MSG91_OWNER_CALLBACK_SMS_TEMPLATE_ID` is set (`VAR1` name, `VAR2` ad title).
