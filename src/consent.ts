import { CONSENT_REQUIRED, type Category } from './trackers.js';

/** Consent management platforms we recognise, with their own Reject / Accept buttons. */
export interface Cmp {
    name: string;
    /** CSS that exists only when this CMP is on the page. */
    detect: string;
    reject: string[];
    accept: string[];
}

export const CMPS: Cmp[] = [
    { name: 'OneTrust', detect: '#onetrust-banner-sdk, #onetrust-consent-sdk', reject: ['#onetrust-reject-all-handler'], accept: ['#onetrust-accept-btn-handler'] },
    {
        name: 'Cookiebot',
        detect: '#CybotCookiebotDialog',
        reject: ['#CybotCookiebotDialogBodyButtonDecline'],
        accept: ['#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll', '#CybotCookiebotDialogBodyButtonAccept'],
    },
    { name: 'Usercentrics', detect: '#usercentrics-root, #usercentrics-cmp-ui', reject: ['[data-testid="uc-deny-all-button"]'], accept: ['[data-testid="uc-accept-all-button"]'] },
    { name: 'Didomi', detect: '#didomi-host, #didomi-notice', reject: ['#didomi-notice-disagree-button'], accept: ['#didomi-notice-agree-button'] },
    { name: 'CookieYes', detect: '.cky-consent-container', reject: ['.cky-btn-reject'], accept: ['.cky-btn-accept'] },
    { name: 'Complianz', detect: '#cmplz-cookiebanner-container, .cmplz-cookiebanner', reject: ['.cmplz-deny'], accept: ['.cmplz-accept'] },
    { name: 'Borlabs Cookie', detect: '#BorlabsCookieBox, #BorlabsCookieBoxWrap', reject: ['[data-cookie-refuse]', '.brlbs-btn-accept-only-essential'], accept: ['[data-cookie-accept-all]', '.brlbs-btn-accept-all'] },
    { name: 'iubenda', detect: '#iubenda-cs-banner', reject: ['.iubenda-cs-reject-btn'], accept: ['.iubenda-cs-accept-btn'] },
    { name: 'Axeptio', detect: '#axeptio_overlay, .axeptio_mount', reject: ['#axeptio_btn_dismiss'], accept: ['#axeptio_btn_acceptAll'] },
    { name: 'Klaro', detect: '.klaro .cookie-notice, .klaro .cookie-modal', reject: ['.cm-btn-decline'], accept: ['.cm-btn-success', '.cm-btn-accept-all'] },
    { name: 'Shopify cookie banner', detect: '#shopify-pc__banner', reject: ['#shopify-pc__banner__btn-decline'], accept: ['#shopify-pc__banner__btn-accept'] },
    { name: 'TrustArc', detect: '#truste-consent-track, #consent_blackbar', reject: ['#truste-consent-required'], accept: ['#truste-consent-button'] },
    { name: 'Termly', detect: '#termly-code-snippet-support', reject: ['[data-tid="banner-decline"]'], accept: ['[data-tid="banner-accept"]'] },
    { name: 'CookieFirst', detect: '.cookiefirst-root', reject: ['[data-cookiefirst-action="reject"]'], accept: ['[data-cookiefirst-action="accept"]'] },
    { name: 'Osano', detect: '.osano-cm-dialog', reject: ['.osano-cm-denyAll'], accept: ['.osano-cm-accept-all'] },
];

export type ButtonKind = 'reject' | 'accept' | 'settings' | 'other';

const REJECT = [
    /\b(reject|decline|deny|refuse|disagree)\b/,
    /\b(only|just) (the )?(necessary|essential|required|functional)\b/,
    /\b(necessary|essential|required) (cookies )?only\b/,
    /continue without (accepting|agreeing|consent)/,
    /\bdo not (accept|agree|consent)\b|\bdon'?t (accept|agree)\b/,
    /ablehnen|nur (notwendige|essenzielle|erforderliche|technisch notwendige)|weiter ohne (einwilligung|zustimmung)/,
    /refuser|tout refuser|continuer sans accepter|uniquement (les )?(n[ée]cessaires|essentiels)/,
    /rechazar|solo (las )?(necesarias|esenciales)|continuar sin aceptar/,
    /rifiut|solo (i )?(necessari|essenziali)|continua senza accettare/,
    /weiger|afwijzen|alleen (noodzakelijke|functionele)/,
    /recusar|rejeitar|apenas (os )?(necess[aá]rios|essenciais)/,
    /odrzu[cć]|avvisa|afvis|hylk[aä][aä]|odm[ií]tn|elutas[ií]t/,
];
const ACCEPT = [
    /\b(accept|agree|allow|consent|got it|okay|ok|i understand|understood)\b/,
    /akzeptier|zustimm|einverstanden|annehmen|erlauben|alle zulassen/,
    /accepter|j'accepte|autoriser|d'accord|tout accepter/,
    /aceptar|acepto|permitir/,
    /accett|consenti/,
    /accepteren|akkoord|toestaan/,
    /aceitar|concordo|permitir/,
    /zaakceptuj|godk[aä]nn|accepter|hyv[aä]ksy|elfogad|souhlas/,
];
const SETTINGS = [
    /settings|preferences|customi[sz]e|manage|options|more choices|configure|choose/,
    /einstellungen|anpassen|individuell|verwalten|auswahl/,
    /param[eè]tr|personnaliser|g[ée]rer|choisir|pr[ée]f[ée]rences/,
    /configurar|preferencias|personalizar/,
    /impostazioni|personalizza|preferenze|gestisci/,
    /instellingen|aanpassen|voorkeuren/,
];

export function normalizeText(t: string): string {
    return t.replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Decide what a consent button does from its visible text (many languages). Reject is checked first. */
export function classifyButton(text: string): ButtonKind {
    const t = normalizeText(text);
    if (!t || t.length > 60) return 'other';
    if (REJECT.some((r) => r.test(t))) return 'reject';
    if (SETTINGS.some((r) => r.test(t))) return 'settings';
    if (ACCEPT.some((r) => r.test(t))) return 'accept';
    return 'other';
}

/** Text that suggests an element is a cookie/consent banner. */
export const BANNER_TEXT = /cookie|tracker|consent|datenschutz|einwilligung|consentement|traceurs|privacidad|consenso|toestemming|privacy|gdpr|rgpd|dsgvo/i;

export interface TrackerHit {
    name: string;
    company: string;
    category: Category;
    /** 'request' (a network request went out) or 'cookie' (a cookie was stored). */
    via: 'request' | 'cookie';
    /** example URL or cookie name */
    example: string;
}

export interface PhaseResult {
    pages: string[];
    trackers: TrackerHit[];
    cookies: Array<{ name: string; domain: string; tracker: string | null }>;
    /** Google Consent Mode pings sent with everything denied (no cookies) */
    consentModeDeniedPings: number;
    error?: string;
}

export type Severity = 'critical' | 'serious' | 'moderate' | 'minor' | 'info';

export interface Finding {
    id: string;
    severity: Severity;
    title: string;
    detail: string;
    /** trackers involved, if any */
    trackers?: string[];
}

export interface BannerInfo {
    found: boolean;
    cmp: string | null;
    buttons: Array<{ text: string; kind: ButtonKind }>;
    rejectOnFirstLayer: boolean;
    acceptOnFirstLayer: boolean;
    tcf: boolean;
}

/** Unique tracker names in a phase that need consent. */
export function consentTrackers(phase: PhaseResult | null): string[] {
    if (!phase) return [];
    return [...new Set(phase.trackers.filter((t) => CONSENT_REQUIRED.has(t.category)).map((t) => t.name))].sort();
}

export function privacyRiskTrackers(phase: PhaseResult | null): string[] {
    if (!phase) return [];
    return [...new Set(phase.trackers.filter((t) => t.category === 'third-party-privacy').map((t) => t.name))].sort();
}

/** Turn the three phases into findings, most severe first. */
export function buildFindings(banner: BannerInfo, before: PhaseResult, afterReject: PhaseResult | null, afterAccept: PhaseResult | null, rejectClicked: boolean, fromEurope = true): Finding[] {
    const f: Finding[] = [];
    if (!fromEurope) {
        f.push({
            id: 'not-visited-from-europe',
            severity: 'info',
            title: 'Checked from outside Europe',
            detail: 'Many sites show their cookie banner and block trackers only for European visitors. Results for European visitors may differ; run again with an Apify proxy in an EU country.',
        });
    }
    const pre = consentTrackers(before);
    if (pre.length) {
        f.push({
            id: 'trackers-before-consent',
            severity: fromEurope || banner.found ? 'critical' : 'serious',
            title: 'Trackers run before the visitor gives consent',
            detail: `${pre.length} tracker(s) sent data or set cookies before any choice was made in the cookie banner.${fromEurope || banner.found ? '' : ' This visit came from outside Europe, where the site may not ask for consent; check again from an EU country.'}`,
            trackers: pre,
        });
    }
    if (rejectClicked && afterReject) {
        const post = consentTrackers(afterReject);
        if (post.length) {
            f.push({
                id: 'trackers-after-reject',
                severity: 'critical',
                title: 'Trackers still run after the visitor clicks Reject',
                detail: `${post.length} tracker(s) kept running after "Reject" was clicked, so the refusal is not respected.`,
                trackers: post,
            });
        }
    }
    const anyTrackers = pre.length > 0 || consentTrackers(afterAccept).length > 0;
    if (!banner.found && anyTrackers) {
        f.push({
            id: 'no-banner',
            severity: fromEurope ? 'critical' : 'serious',
            title: 'Trackers found but no cookie banner',
            detail: fromEurope
                ? 'The site uses trackers that need consent, but no cookie banner or consent tool was detected.'
                : 'The site uses trackers that need consent, but no cookie banner was shown to this non-European visit. The site may show it only to European visitors.',
        });
    }
    if (banner.found && banner.acceptOnFirstLayer && !banner.rejectOnFirstLayer) {
        f.push({
            id: 'no-reject-first-layer',
            severity: 'serious',
            title: 'No "Reject" button next to "Accept"',
            detail: 'The banner offers Accept on its first layer but no equally easy Reject option. Most EU data protection authorities consider this invalid consent.',
        });
    }
    if (banner.found && !banner.acceptOnFirstLayer && !banner.rejectOnFirstLayer) {
        f.push({
            id: 'buttons-not-recognised',
            severity: 'info',
            title: 'Banner buttons could not be identified',
            detail: 'A banner was found but its buttons were not recognised, so the Reject and Accept checks were skipped. Check the banner screenshot.',
        });
    }
    if (before.consentModeDeniedPings > 0) {
        f.push({
            id: 'consent-mode-pings',
            severity: 'minor',
            title: 'Google Consent Mode sends cookieless pings before consent',
            detail: `${before.consentModeDeniedPings} Google request(s) were sent with consent denied (Consent Mode "advanced"). No cookies are set, but some authorities question pings before consent.`,
        });
    }
    const risk = privacyRiskTrackers(before);
    if (risk.length) {
        f.push({
            id: 'third-party-before-consent',
            severity: 'minor',
            title: 'Third-party content loaded before consent',
            detail: 'These services receive the visitor\'s IP address on page load. German courts have fined sites for loading Google Fonts from Google\'s servers; self-hosting avoids it.',
            trackers: risk,
        });
    }
    if (!anyTrackers && !banner.found) {
        f.push({ id: 'no-trackers', severity: 'info', title: 'No trackers detected', detail: 'No known tracker ran during the check, and no cookie banner is needed for the pages checked.' });
    }
    const order: Severity[] = ['critical', 'serious', 'moderate', 'minor', 'info'];
    return f.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));
}

/** 100 minus penalties; one finding of each kind counts once. */
export function scoreFindings(findings: Finding[]): { score: number; grade: string; status: 'pass' | 'issues' | 'fail' } {
    const penalty: Record<Severity, number> = { critical: 35, serious: 20, moderate: 10, minor: 5, info: 0 };
    const score = Math.max(0, 100 - findings.reduce((s, x) => s + penalty[x.severity], 0));
    const grade = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';
    const status = findings.some((x) => x.severity === 'critical') ? 'fail' : findings.some((x) => x.severity === 'serious' || x.severity === 'moderate') ? 'issues' : 'pass';
    return { score, grade, status };
}

/** Trackers that appear now (before consent or after reject) and did not in the previous run. */
export function newSinceLast(prev: { before: string[]; afterReject: string[] } | undefined, before: string[], afterReject: string[]): string[] {
    if (!prev) return [];
    const old = new Set([...prev.before, ...prev.afterReject]);
    return [...new Set([...before, ...afterReject])].filter((t) => !old.has(t)).sort();
}
