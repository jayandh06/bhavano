/**
 * Google tag privacy settings for a market whose privacy page says visitors are not shown ads based on their activity here (the US):
 * restricted data processing on and ad personalisation signals off. Inline script, run before the tag loader so both are queued ahead
 * of the tag's own setup. India's page is unchanged (empty string). Conversion measurement is not affected.
 * See docs/plans/us-google-ads-privacy-wording.md.
 */
export function adsPrivacyScript(indiaContent: boolean): string {
  if (indiaContent) return "";
  return "(function(w){w.dataLayer=w.dataLayer||[];function g(){w.dataLayer.push(arguments);}g('set','restricted_data_processing',true);g('set','allow_ad_personalization_signals',false);})(window);";
}
