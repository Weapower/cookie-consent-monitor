/**
 * Our own list of well-known tracking services (written for this project, MIT licensed).
 * Matching is by hostname suffix, so "www.google-analytics.com" matches "google-analytics.com".
 */
export type Category =
    | 'analytics'
    | 'advertising'
    | 'social'
    | 'session-recording'
    | 'tag-manager'
    | 'third-party-privacy';

export interface TrackerInfo {
    name: string;
    company: string;
    category: Category;
}

/** Categories that need consent before they run (ePrivacy art. 5(3)). */
export const CONSENT_REQUIRED: ReadonlySet<Category> = new Set(['analytics', 'advertising', 'social', 'session-recording']);

const T = (name: string, company: string, category: Category): TrackerInfo => ({ name, company, category });

/** hostname suffix -> tracker */
export const TRACKER_DOMAINS: Record<string, TrackerInfo> = {
    // Google
    'google-analytics.com': T('Google Analytics', 'Google', 'analytics'),
    'analytics.google.com': T('Google Analytics', 'Google', 'analytics'),
    'doubleclick.net': T('Google Ads / DoubleClick', 'Google', 'advertising'),
    'googleadservices.com': T('Google Ads', 'Google', 'advertising'),
    'googlesyndication.com': T('Google AdSense', 'Google', 'advertising'),
    'adservice.google.com': T('Google Ads', 'Google', 'advertising'),
    'googletagmanager.com': T('Google Tag Manager', 'Google', 'tag-manager'),
    'fonts.googleapis.com': T('Google Fonts (loaded from Google)', 'Google', 'third-party-privacy'),
    'fonts.gstatic.com': T('Google Fonts (loaded from Google)', 'Google', 'third-party-privacy'),
    // Meta
    'connect.facebook.net': T('Meta Pixel', 'Meta', 'advertising'),
    'facebook.com/tr': T('Meta Pixel', 'Meta', 'advertising'),
    // Microsoft
    'bat.bing.com': T('Microsoft Advertising (UET)', 'Microsoft', 'advertising'),
    'clarity.ms': T('Microsoft Clarity', 'Microsoft', 'session-recording'),
    // Social / ad platforms
    'analytics.tiktok.com': T('TikTok Pixel', 'TikTok', 'advertising'),
    'snap.licdn.com': T('LinkedIn Insight Tag', 'LinkedIn', 'advertising'),
    'px.ads.linkedin.com': T('LinkedIn Insight Tag', 'LinkedIn', 'advertising'),
    'ct.pinterest.com': T('Pinterest Tag', 'Pinterest', 'advertising'),
    's.pinimg.com': T('Pinterest Tag', 'Pinterest', 'advertising'),
    'sc-static.net': T('Snap Pixel', 'Snap', 'advertising'),
    'tr.snapchat.com': T('Snap Pixel', 'Snap', 'advertising'),
    'static.ads-twitter.com': T('X (Twitter) Pixel', 'X', 'advertising'),
    'analytics.twitter.com': T('X (Twitter) Pixel', 'X', 'advertising'),
    'ads-api.twitter.com': T('X (Twitter) Pixel', 'X', 'advertising'),
    'redditstatic.com': T('Reddit Pixel', 'Reddit', 'advertising'),
    'alb.reddit.com': T('Reddit Pixel', 'Reddit', 'advertising'),
    'criteo.com': T('Criteo', 'Criteo', 'advertising'),
    'criteo.net': T('Criteo', 'Criteo', 'advertising'),
    'taboola.com': T('Taboola', 'Taboola', 'advertising'),
    'outbrain.com': T('Outbrain', 'Outbrain', 'advertising'),
    'adnxs.com': T('Xandr (AppNexus)', 'Microsoft', 'advertising'),
    'amazon-adsystem.com': T('Amazon Ads', 'Amazon', 'advertising'),
    'quantserve.com': T('Quantcast', 'Quantcast', 'advertising'),
    'scorecardresearch.com': T('Comscore', 'Comscore', 'analytics'),
    'awin1.com': T('Awin', 'Awin', 'advertising'),
    'dwin1.com': T('Awin', 'Awin', 'advertising'),
    'rubiconproject.com': T('Magnite', 'Magnite', 'advertising'),
    'pubmatic.com': T('PubMatic', 'PubMatic', 'advertising'),
    'casalemedia.com': T('Index Exchange', 'Index Exchange', 'advertising'),
    // Analytics and session recording
    'hotjar.com': T('Hotjar', 'Hotjar', 'session-recording'),
    'hotjar.io': T('Hotjar', 'Hotjar', 'session-recording'),
    'mouseflow.com': T('Mouseflow', 'Mouseflow', 'session-recording'),
    'fullstory.com': T('FullStory', 'FullStory', 'session-recording'),
    'luckyorange.com': T('Lucky Orange', 'Lucky Orange', 'session-recording'),
    'smartlook.com': T('Smartlook', 'Smartlook', 'session-recording'),
    'mixpanel.com': T('Mixpanel', 'Mixpanel', 'analytics'),
    'segment.com': T('Segment', 'Twilio', 'analytics'),
    'segment.io': T('Segment', 'Twilio', 'analytics'),
    'amplitude.com': T('Amplitude', 'Amplitude', 'analytics'),
    'heap.io': T('Heap', 'Heap', 'analytics'),
    'heapanalytics.com': T('Heap', 'Heap', 'analytics'),
    'hs-analytics.net': T('HubSpot Analytics', 'HubSpot', 'analytics'),
    'hs-scripts.com': T('HubSpot', 'HubSpot', 'analytics'),
    'hubspot.com': T('HubSpot', 'HubSpot', 'analytics'),
    'klaviyo.com': T('Klaviyo', 'Klaviyo', 'advertising'),
    'mc.yandex.ru': T('Yandex Metrica', 'Yandex', 'analytics'),
    'mc.yandex.com': T('Yandex Metrica', 'Yandex', 'analytics'),
    'stats.wp.com': T('Jetpack Stats', 'Automattic', 'analytics'),
    'matomo.cloud': T('Matomo Cloud', 'Matomo', 'analytics'),
    // Embeds that track before any click
    'youtube.com': T('YouTube embed', 'Google', 'social'),
    'ytimg.com': T('YouTube embed', 'Google', 'third-party-privacy'),
    'platform.twitter.com': T('X (Twitter) embed', 'X', 'social'),
    'platform.linkedin.com': T('LinkedIn embed', 'LinkedIn', 'social'),
    'player.vimeo.com': T('Vimeo embed', 'Vimeo', 'third-party-privacy'),
};

/** Cookie name patterns of well-known trackers (first-party cookies set by their scripts). */
export const TRACKER_COOKIES: Array<{ pattern: RegExp; info: TrackerInfo }> = [
    { pattern: /^_ga(_.+)?$/, info: T('Google Analytics', 'Google', 'analytics') },
    { pattern: /^_gid$/, info: T('Google Analytics', 'Google', 'analytics') },
    { pattern: /^_gat/, info: T('Google Analytics', 'Google', 'analytics') },
    { pattern: /^_gcl_/, info: T('Google Ads', 'Google', 'advertising') },
    { pattern: /^(IDE|test_cookie|DSID)$/, info: T('Google Ads / DoubleClick', 'Google', 'advertising') },
    { pattern: /^_fb[pc]$/, info: T('Meta Pixel', 'Meta', 'advertising') },
    { pattern: /^_ttp$|^_tt_enable_cookie$/, info: T('TikTok Pixel', 'TikTok', 'advertising') },
    { pattern: /^_uet(sid|vid)$/, info: T('Microsoft Advertising (UET)', 'Microsoft', 'advertising') },
    { pattern: /^MUID$/, info: T('Microsoft Advertising', 'Microsoft', 'advertising') },
    { pattern: /^_cl(ck|sk)$/, info: T('Microsoft Clarity', 'Microsoft', 'session-recording') },
    { pattern: /^_hj/, info: T('Hotjar', 'Hotjar', 'session-recording') },
    { pattern: /^(li_|lidc$|bcookie$|bscookie$|_li_)/, info: T('LinkedIn Insight Tag', 'LinkedIn', 'advertising') },
    { pattern: /^_pin_unauth$|^_pinterest_/, info: T('Pinterest Tag', 'Pinterest', 'advertising') },
    { pattern: /^_scid/, info: T('Snap Pixel', 'Snap', 'advertising') },
    { pattern: /^_rdt_uuid$/, info: T('Reddit Pixel', 'Reddit', 'advertising') },
    { pattern: /^(__hstc|hubspotutk|__hssc|__hssrc)$/, info: T('HubSpot', 'HubSpot', 'analytics') },
    { pattern: /^mp_.+_mixpanel$/, info: T('Mixpanel', 'Mixpanel', 'analytics') },
    { pattern: /^(ajs_anonymous_id|ajs_user_id)$/, info: T('Segment', 'Twilio', 'analytics') },
    { pattern: /^(amp_|AMP_)/, info: T('Amplitude', 'Amplitude', 'analytics') },
    { pattern: /^__kla_id$/, info: T('Klaviyo', 'Klaviyo', 'advertising') },
    { pattern: /^_ym_/, info: T('Yandex Metrica', 'Yandex', 'analytics') },
    { pattern: /^_pk_(id|ses)/, info: T('Matomo', 'Matomo', 'analytics') },
    { pattern: /^cto_bundle$/, info: T('Criteo', 'Criteo', 'advertising') },
];

/** Find the tracker for a request URL, or null. */
export function trackerForUrl(url: string): TrackerInfo | null {
    let u: URL;
    try {
        u = new URL(url);
    } catch {
        return null;
    }
    const host = u.hostname.toLowerCase();
    // Path-specific entries first (e.g. facebook.com/tr)
    for (const [key, info] of Object.entries(TRACKER_DOMAINS)) {
        if (!key.includes('/')) continue;
        const [h, p] = [key.slice(0, key.indexOf('/')), key.slice(key.indexOf('/'))];
        if ((host === h || host.endsWith(`.${h}`)) && u.pathname.startsWith(p)) return info;
    }
    for (const [key, info] of Object.entries(TRACKER_DOMAINS)) {
        if (key.includes('/')) continue;
        if (host === key || host.endsWith(`.${key}`)) {
            // youtube-nocookie.com is the privacy-friendly embed and is not listed; plain youtube.com is.
            return info;
        }
    }
    return null;
}

/** Find the tracker for a cookie name (and its domain), or null. */
export function trackerForCookie(name: string, domain: string): TrackerInfo | null {
    for (const { pattern, info } of TRACKER_COOKIES) if (pattern.test(name)) return info;
    const d = domain.replace(/^\./, '');
    const byDomain = trackerForUrl(`https://${d}/`);
    return byDomain && CONSENT_REQUIRED.has(byDomain.category) ? byDomain : null;
}

/**
 * Google Consent Mode v2 pings: requests to Google Analytics / Ads with a `gcs` parameter.
 * gcs=G1xy, x = ad_storage, y = analytics_storage (1 granted, 0 denied).
 * Returns 'denied' when both are denied (a cookieless ping), 'granted' when any is granted, null if absent.
 */
export function consentModeState(url: string): 'denied' | 'granted' | null {
    try {
        const gcs = new URL(url).searchParams.get('gcs');
        if (!gcs || !/^G1[01-][01-]$/.test(gcs)) return null;
        return gcs.slice(2).includes('1') ? 'granted' : 'denied';
    } catch {
        return null;
    }
}
