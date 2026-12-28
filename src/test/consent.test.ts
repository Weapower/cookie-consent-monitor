import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFindings, classifyButton, newSinceLast, scoreFindings, type BannerInfo, type PhaseResult } from '../consent.js';
import { consentModeState, trackerForCookie, trackerForUrl } from '../trackers.js';

test('consent buttons are recognised in several languages, Reject before Accept', () => {
    const reject = ['Reject all', 'Decline', 'Only necessary cookies', 'Use necessary cookies only', 'Alle ablehnen', 'Nur notwendige Cookies akzeptieren', 'Tout refuser', 'Continuer sans accepter', 'Rechazar todo', 'Rifiuta', 'Alles weigeren', 'Rejeitar'];
    for (const t of reject) assert.equal(classifyButton(t), 'reject', t);
    const accept = ['Accept all', 'I agree', 'Allow all cookies', 'Alle akzeptieren', 'Tout accepter', "J'accepte", 'Aceptar', 'Accetta', 'Accepteren', 'OK'];
    for (const t of accept) assert.equal(classifyButton(t), 'accept', t);
    const settings = ['Cookie settings', 'Manage preferences', 'Einstellungen', 'Personnaliser', 'Customize'];
    for (const t of settings) assert.equal(classifyButton(t), 'settings', t);
    assert.equal(classifyButton('Read our blog'), 'other');
});

test('trackers are matched by host, path and cookie name', () => {
    assert.equal(trackerForUrl('https://www.google-analytics.com/g/collect?v=2')?.name, 'Google Analytics');
    assert.equal(trackerForUrl('https://www.facebook.com/tr/?id=1&ev=PageView')?.name, 'Meta Pixel');
    assert.equal(trackerForUrl('https://www.facebook.com/somepage'), null);
    assert.equal(trackerForUrl('https://www.youtube-nocookie.com/embed/x'), null);
    assert.equal(trackerForUrl('https://example.com/'), null);
    assert.equal(trackerForCookie('_ga', '.shop.de')?.name, 'Google Analytics');
    assert.equal(trackerForCookie('_fbp', '.shop.de')?.name, 'Meta Pixel');
    assert.equal(trackerForCookie('cart', '.shop.de'), null);
    assert.equal(trackerForCookie('anything', '.doubleclick.net')?.category, 'advertising');
});

test('Google Consent Mode pings are told apart', () => {
    assert.equal(consentModeState('https://www.google-analytics.com/g/collect?gcs=G100&v=2'), 'denied');
    assert.equal(consentModeState('https://www.google-analytics.com/g/collect?gcs=G111'), 'granted');
    assert.equal(consentModeState('https://www.google-analytics.com/g/collect?v=2'), null);
});

const phase = (names: string[], denied = 0): PhaseResult => ({
    pages: ['https://x.test/'],
    trackers: names.map((n) => ({ name: n, company: 'X', category: n === 'Google Fonts (loaded from Google)' ? 'third-party-privacy' : 'analytics', via: 'request', example: 'u' })),
    cookies: [],
    consentModeDeniedPings: denied,
});
const banner = (over: Partial<BannerInfo> = {}): BannerInfo => ({ found: true, cmp: 'Cookiebot', tcf: false, buttons: [], rejectOnFirstLayer: true, acceptOnFirstLayer: true, ...over });

test('a compliant site passes', () => {
    const f = buildFindings(banner(), phase([]), phase([]), phase(['Google Analytics']), true);
    assert.deepEqual(f.map((x) => x.id), []);
    assert.deepEqual(scoreFindings(f), { score: 100, grade: 'A', status: 'pass' });
});

test('trackers before consent and after reject are critical', () => {
    const f = buildFindings(banner(), phase(['Google Analytics', 'Meta Pixel']), phase(['Meta Pixel']), phase(['Google Analytics', 'Meta Pixel']), true);
    assert.deepEqual(f.map((x) => x.id), ['trackers-before-consent', 'trackers-after-reject']);
    assert.deepEqual(f[1].trackers, ['Meta Pixel']);
    assert.equal(scoreFindings(f).status, 'fail');
});

test('no reject button on the first layer is serious; no banner with trackers is critical', () => {
    const f1 = buildFindings(banner({ rejectOnFirstLayer: false }), phase([]), null, phase(['Hotjar']), false);
    assert.deepEqual(f1.map((x) => x.id), ['no-reject-first-layer']);
    assert.equal(scoreFindings(f1).status, 'issues');
    const f2 = buildFindings(banner({ found: false, rejectOnFirstLayer: false, acceptOnFirstLayer: false, cmp: null }), phase(['Hotjar']), null, phase(['Hotjar']), false);
    assert.deepEqual(f2.map((x) => x.id), ['trackers-before-consent', 'no-banner']);
});

test('consent-mode pings and Google Fonts are minor, a site without trackers needs no banner', () => {
    const f = buildFindings(banner(), phase(['Google Fonts (loaded from Google)'], 2), phase([]), phase([]), true);
    assert.deepEqual(f.map((x) => x.id), ['consent-mode-pings', 'third-party-before-consent']);
    assert.equal(scoreFindings(f).status, 'pass');
    const none = buildFindings(banner({ found: false, rejectOnFirstLayer: false, acceptOnFirstLayer: false }), phase([]), null, phase([]), false);
    assert.deepEqual(none.map((x) => x.id), ['no-trackers']);
});

test('new trackers since the last run', () => {
    assert.deepEqual(newSinceLast(undefined, ['A'], []), []);
    assert.deepEqual(newSinceLast({ before: ['A'], afterReject: [] }, ['A', 'B'], ['C']), ['B', 'C']);
});

test('proxy credentials are passed to the browser separately', async () => {
    const { proxySettings } = await import('../scan.js');
    assert.deepEqual(proxySettings('http://groups-RESIDENTIAL,country-DE:secret%40x@proxy.apify.com:8000'), {
        server: 'http://proxy.apify.com:8000',
        username: 'groups-RESIDENTIAL,country-DE',
        password: 'secret@x',
    });
    assert.deepEqual(proxySettings('http://proxy.example.com:3128'), { server: 'http://proxy.example.com:3128' });
});

test('a visit from outside Europe is labelled and does not claim critical no-banner problems', () => {
    const noBanner = { found: false, cmp: null, tcf: false, buttons: [], rejectOnFirstLayer: false, acceptOnFirstLayer: false };
    const f = buildFindings(noBanner, phase(['Hotjar']), null, phase(['Hotjar']), false, false);
    assert.deepEqual(f.map((x) => [x.id, x.severity]), [['trackers-before-consent', 'serious'], ['no-banner', 'serious'], ['not-visited-from-europe', 'info']]);
    assert.equal(scoreFindings(f).status, 'issues');
});
