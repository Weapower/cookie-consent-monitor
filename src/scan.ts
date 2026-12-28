import type { Browser, BrowserContext, Frame, Page } from 'playwright';
import { BANNER_TEXT, CMPS, classifyButton, normalizeText, type BannerInfo, type ButtonKind, type PhaseResult, type TrackerHit } from './consent.js';
import { consentModeState, trackerForCookie, trackerForUrl } from './trackers.js';

export interface ScanOptions {
    waitMs: number;
    timeoutMs: number;
    proxyUrl?: string;
    userAgent?: string;
    locale: string;
}

const CLICKABLE = 'button, [role="button"], a, input[type="button"], input[type="submit"]';

/**
 * Chrome ignores a username and password written inside the proxy URL, so they must be passed
 * separately (the Apify proxy URL is http://user:password@proxy.apify.com:8000).
 */
export function proxySettings(proxyUrl: string): { server: string; username?: string; password?: string } {
    const u = new URL(proxyUrl);
    const settings: { server: string; username?: string; password?: string } = { server: `${u.protocol}//${u.host}` };
    if (u.username) settings.username = decodeURIComponent(u.username);
    if (u.password) settings.password = decodeURIComponent(u.password);
    return settings;
}

/**
 * Skip downloads the check does not need (videos, and images and fonts that are not trackers).
 * This saves most of the proxy traffic and time. Tracker pixels and third-party fonts still load,
 * so they are detected and can set their cookies. Images are kept when keepImages is true (banner screenshot).
 */
async function newContext(browser: Browser, o: ScanOptions, keepImages = false): Promise<BrowserContext> {
    const ctx = await browser.newContext({
        locale: o.locale,
        viewport: { width: 1366, height: 900 },
        ...(o.userAgent ? { userAgent: o.userAgent } : {}),
        ...(o.proxyUrl ? { proxy: proxySettings(o.proxyUrl) } : {}),
    });
    await ctx.route('**/*', (route) => {
        const req = route.request();
        const type = req.resourceType();
        if (type === 'media') return route.abort();
        if ((type === 'image' && !keepImages) || type === 'font') {
            if (!trackerForUrl(req.url())) return route.abort();
        }
        return route.continue();
    });
    return ctx;
}

/** Records tracker requests on a context until stop() is called. */
function recordRequests(context: BrowserContext) {
    const hits: TrackerHit[] = [];
    let deniedPings = 0;
    const seen = new Set<string>();
    context.on('request', (req) => {
        const url = req.url();
        const t = trackerForUrl(url);
        if (!t) return;
        const mode = consentModeState(url);
        if (mode === 'denied') {
            deniedPings++;
            return; // cookieless Consent Mode ping: reported separately, not as a tracker
        }
        const key = `${t.name}|request`;
        if (seen.has(key)) return;
        seen.add(key);
        hits.push({ ...t, via: 'request', example: url.length > 200 ? `${url.slice(0, 200)}…` : url });
    });
    return { hits, deniedPings: () => deniedPings };
}

async function settle(page: Page, o: ScanOptions): Promise<void> {
    // Busy sites never go fully idle: wait at most 6 s for it, then the fixed extra wait for late trackers.
    await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(o.waitMs);
}

async function collectCookies(context: BrowserContext, hits: TrackerHit[], ignore?: Set<string>): Promise<PhaseResult['cookies']> {
    const cookies = (await context.cookies()).filter((c) => !ignore?.has(`${c.name}|${c.domain}`));
    const seen = new Set(hits.map((h) => `${h.name}|cookie`));
    return cookies.map((c) => {
        const t = trackerForCookie(c.name, c.domain);
        if (t && !seen.has(`${t.name}|cookie`)) {
            seen.add(`${t.name}|cookie`);
            hits.push({ ...t, via: 'cookie', example: c.name });
        }
        return { name: c.name, domain: c.domain, tracker: t?.name ?? null };
    });
}

/** Visible clickable elements with their text, in every frame (consent tools often use iframes or shadow DOM). */
async function visibleButtons(page: Page): Promise<Array<{ frame: Frame; index: number; text: string; kind: ButtonKind; inBanner: boolean }>> {
    const out: Array<{ frame: Frame; index: number; text: string; kind: ButtonKind; inBanner: boolean }> = [];
    for (const frame of page.frames()) {
        let items: Array<{ text: string; inBanner: boolean }> = [];
        try {
            items = await frame.locator(CLICKABLE).evaluateAll((els, bannerSrc) => {
                const bannerRe = new RegExp(bannerSrc, 'i');
                return els.map((el) => {
                    const h = el as HTMLElement;
                    const r = h.getBoundingClientRect();
                    const style = getComputedStyle(h);
                    const visible = r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05;
                    const text = visible ? (h.innerText || (h as HTMLInputElement).value || h.getAttribute('aria-label') || '').trim() : '';
                    // Is it inside something that looks like a cookie banner?
                    let inBanner = false;
                    let node: Element | null = h;
                    for (let i = 0; i < 12 && node; i++) {
                        const n = node as HTMLElement;
                        const id = `${n.id} ${typeof n.className === 'string' ? n.className : ''}`;
                        const pos = getComputedStyle(n).position;
                        if (/cookie|consent|gdpr|privacy|cmp|banner/i.test(id) || n.getAttribute('role') === 'dialog' || ((pos === 'fixed' || pos === 'sticky') && bannerRe.test((n.innerText || '').slice(0, 3000)))) {
                            inBanner = true;
                            break;
                        }
                        node = n.parentElement || ((n.getRootNode() as ShadowRoot).host ?? null);
                    }
                    return { text, inBanner };
                });
            }, BANNER_TEXT.source);
        } catch {
            continue;
        }
        const frameIsCmp = /consent|cmp|cookie|privacy|sourcepoint|trustarc/i.test(frame.url());
        items.forEach((it, index) => {
            if (!it.text) return;
            const kind = classifyButton(it.text);
            out.push({ frame, index, text: normalizeText(it.text).slice(0, 60), kind, inBanner: it.inBanner || frameIsCmp });
        });
    }
    return out;
}

export interface BannerScan {
    banner: BannerInfo;
    screenshot: Buffer | null;
}

/** Look at the banner on a fresh page (no clicks). */
export async function inspectBanner(page: Page): Promise<BannerScan> {
    let cmp: string | null = null;
    for (const c of CMPS) {
        if ((await page.locator(c.detect).count().catch(() => 0)) > 0) {
            cmp = c.name;
            break;
        }
    }
    const tcf = await page.evaluate(() => typeof (window as unknown as { __tcfapi?: unknown }).__tcfapi === 'function').catch(() => false);
    const buttons = (await visibleButtons(page)).filter((b) => b.inBanner && b.kind !== 'other');
    const found = cmp !== null || buttons.length > 0;
    let screenshot: Buffer | null = null;
    if (found) screenshot = await page.screenshot({ type: 'jpeg', quality: 70 }).catch(() => null);
    const unique = new Map<string, ButtonKind>();
    for (const b of buttons) if (!unique.has(b.text)) unique.set(b.text, b.kind);
    return {
        banner: {
            found,
            cmp,
            tcf,
            buttons: [...unique].map(([text, kind]) => ({ text, kind })),
            rejectOnFirstLayer: buttons.some((b) => b.kind === 'reject'),
            acceptOnFirstLayer: buttons.some((b) => b.kind === 'accept'),
        },
        screenshot,
    };
}

/** Click the banner's Reject or Accept button. Known consent tools first, then by button text. */
export async function clickChoice(page: Page, choice: 'reject' | 'accept', cmpName: string | null): Promise<string | null> {
    const cmp = CMPS.find((c) => c.name === cmpName);
    if (cmp) {
        for (const sel of choice === 'reject' ? cmp.reject : cmp.accept) {
            const loc = page.locator(sel).first();
            if (await loc.isVisible().catch(() => false)) {
                await loc.click({ timeout: 5000 }).catch(() => undefined);
                return `${cmp.name}: ${sel}`;
            }
        }
    }
    const buttons = (await visibleButtons(page)).filter((b) => b.kind === choice);
    const best = buttons.find((b) => b.inBanner) ?? null;
    if (!best) return null;
    await best.frame.locator(CLICKABLE).nth(best.index).click({ timeout: 5000 }).catch(() => undefined);
    return best.text;
}

/** Same-site links from the current page, for choosing extra pages to check. */
export async function sameSiteLinks(page: Page, siteHost: string, max: number): Promise<string[]> {
    const hrefs = await page.locator('a[href]').evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).href)).catch(() => [] as string[]);
    const out: string[] = [];
    for (const h of hrefs) {
        try {
            const u = new URL(h);
            if (!/^https?:$/.test(u.protocol)) continue;
            if (u.hostname.toLowerCase().replace(/^www\./, '') !== siteHost) continue;
            if (/\.(pdf|jpe?g|png|gif|svg|webp|zip|mp4|mp3|docx?|xlsx?)$/i.test(u.pathname)) continue;
            u.hash = '';
            const s = u.toString();
            if (!out.includes(s)) out.push(s);
            if (out.length >= max) break;
        } catch {
            /* ignore */
        }
    }
    return out;
}

export interface SiteScan {
    pages: string[];
    banner: BannerInfo;
    bannerScreenshot: Buffer | null;
    before: PhaseResult;
    afterReject: PhaseResult | null;
    rejectClickedVia: string | null;
    afterAccept: PhaseResult | null;
    acceptClickedVia: string | null;
}

/**
 * One site, three fresh browser sessions:
 * 1. before consent (no clicks), 2. after clicking Reject, 3. after clicking Accept (optional).
 */
export async function scanSite(browser: Browser, startUrl: string, siteHost: string, extraPages: number, checkAccept: boolean, o: ScanOptions): Promise<SiteScan> {
    // Phase 1: before consent
    const ctx1 = await newContext(browser, o, true);
    const rec1 = recordRequests(ctx1);
    const page1 = await ctx1.newPage();
    let pages = [startUrl];
    let banner: BannerInfo = { found: false, cmp: null, tcf: false, buttons: [], rejectOnFirstLayer: false, acceptOnFirstLayer: false };
    let screenshot: Buffer | null = null;
    let error: string | undefined;
    try {
        await page1.goto(startUrl, { waitUntil: 'domcontentloaded', timeout: o.timeoutMs });
        await settle(page1, o);
        const b = await inspectBanner(page1);
        banner = b.banner;
        screenshot = b.screenshot;
        if (extraPages > 0) pages = [page1.url(), ...(await sameSiteLinks(page1, siteHost, extraPages + 5)).filter((u) => u !== page1.url()).slice(0, extraPages)];
        else pages = [page1.url()];
        for (const p of pages.slice(1)) {
            await page1.goto(p, { waitUntil: 'domcontentloaded', timeout: o.timeoutMs }).catch(() => undefined);
            await settle(page1, o);
        }
    } catch (e) {
        error = (e as Error).message.split('\n')[0];
    }
    const before: PhaseResult = { pages, trackers: rec1.hits, cookies: [], consentModeDeniedPings: rec1.deniedPings(), ...(error ? { error } : {}) };
    before.cookies = await collectCookies(ctx1, before.trackers);
    await ctx1.close();
    if (error) return { pages, banner, bannerScreenshot: screenshot, before, afterReject: null, rejectClickedVia: null, afterAccept: null, acceptClickedVia: null };

    const runChoice = async (choice: 'reject' | 'accept'): Promise<{ result: PhaseResult | null; via: string | null }> => {
        const ctx = await newContext(browser, o);
        const page = await ctx.newPage();
        try {
            await page.goto(pages[0], { waitUntil: 'domcontentloaded', timeout: o.timeoutMs });
            await settle(page, o);
            const via = await clickChoice(page, choice, banner.cmp);
            if (!via) {
                await ctx.close();
                return { result: null, via: null };
            }
            await page.waitForTimeout(1500);
            // Only what happens after the choice counts: requests from here on, and cookies that did not exist before the click.
            const rec = recordRequests(ctx);
            const existing = new Set((await ctx.cookies()).map((c) => `${c.name}|${c.domain}`));
            for (const p of pages) {
                await page.goto(p, { waitUntil: 'domcontentloaded', timeout: o.timeoutMs }).catch(() => undefined);
                await settle(page, o);
            }
            const result: PhaseResult = { pages, trackers: rec.hits, cookies: [], consentModeDeniedPings: rec.deniedPings() };
            result.cookies = await collectCookies(ctx, result.trackers, existing);
            await ctx.close();
            return { result, via };
        } catch (e) {
            await ctx.close().catch(() => undefined);
            return { result: { pages, trackers: [], cookies: [], consentModeDeniedPings: 0, error: (e as Error).message.split('\n')[0] }, via: null };
        }
    };

    let afterReject: PhaseResult | null = null;
    let rejectClickedVia: string | null = null;
    if (banner.found) {
        const r = await runChoice('reject');
        afterReject = r.result;
        rejectClickedVia = r.via;
    }
    let afterAccept: PhaseResult | null = null;
    let acceptClickedVia: string | null = null;
    if (checkAccept && banner.found) {
        const a = await runChoice('accept');
        afterAccept = a.result;
        acceptClickedVia = a.via;
    } else if (!banner.found) {
        afterAccept = before; // no banner: what runs is what runs
    }
    return { pages, banner, bannerScreenshot: screenshot, before, afterReject, rejectClickedVia, afterAccept, acceptClickedVia };
}
