/** Links shown in the "Powered by" footer of every HTML report (Apify links only: Store rule 2.2.4.2). */
export const PROMO_URL = process.env.PROMO_URL ?? 'https://apify.com/b.bouhacina/cookie-consent-monitor?fpr=i6ouv';
export const REPO_URL = process.env.REPO_URL ?? 'https://github.com/Weapower/cookie-consent-monitor';
export const ACTOR_NAME = 'Cookie Consent Monitor';
export const CHARGE_EVENT = 'site-checked';
/** Named key-value store that keeps one baseline per monitor between runs. */
export const STATE_STORE_NAME = 'cookie-consent-monitor-state';
