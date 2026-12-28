import { Actor, log } from 'apify';
import { chromium } from 'playwright';

import { CHARGE_EVENT, STATE_STORE_NAME } from './config.js';
import { buildFindings, consentTrackers, newSinceLast, scoreFindings } from './consent.js';
import { renderReport, type SiteRow } from './report.js';
import { scanSite } from './scan.js';

interface Input {
    startUrls?: { url: string }[];
    pagesPerSite?: number;
    checkAccept?: boolean;
    waitSeconds?: number;
    locale?: string;
    monitorId?: string;
    failOn?: 'none' | 'critical' | 'new-trackers';
    showPoweredBy?: boolean;
    proxyConfiguration?: { useApifyProxy?: boolean; apifyProxyGroups?: string[]; apifyProxyCountry?: string; proxyUrls?: string[] };
}

interface Baseline {
    updatedAt: string;
    sites: Record<string, { before: string[]; afterReject: string[] }>;
}

const siteHost = (u: string) => new URL(u).hostname.toLowerCase().replace(/^www\./, '');

await Actor.init();
const input = (await Actor.getInput<Input>()) ?? {};

const urls: string[] = [];
for (const s of input.startUrls ?? []) {
    try {
        const u = new URL(s.url.trim().match(/^https?:\/\//i) ? s.url.trim() : `https://${s.url.trim()}`);
        if (!urls.some((x) => siteHost(x) === siteHost(u.toString()))) urls.push(u.toString());
    } catch {
        log.warning(`Skipping invalid URL: ${s.url}`);
    }
}
if (urls.length === 0) {
    await Actor.setValue('SUMMARY', { setupNeeded: true, message: 'Add at least one website in "Websites to check".' });
    await Actor.exit('No website given. Add at least one website in "Websites to check".');
}

const pagesPerSite = Math.max(1, Math.min(input.pagesPerSite ?? 3, 10));
const failOn = input.failOn ?? 'none';
const monitorId = (input.monitorId?.trim() || 'default').replace(/[^a-zA-Z0-9-_]/g, '-').slice(0, 60);
const showPoweredBy = input.showPoweredBy ?? true;

// An EU address matters: many sites show the cookie banner only to visitors from the EU.
let proxyUrl: string | undefined;
if (input.proxyConfiguration?.useApifyProxy || input.proxyConfiguration?.proxyUrls?.length) {
    try {
        const proxy = await Actor.createProxyConfiguration(input.proxyConfiguration);
        proxyUrl = await proxy?.newUrl(`ccm${Date.now()}`);
    } catch (e) {
        log.warning(`Proxy not available (${(e as Error).message}). Checking without a proxy, so sites that show their banner only to EU visitors may look different.`);
    }
}

const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
});
const stateStore = await Actor.openKeyValueStore(STATE_STORE_NAME);
const baselineKey = `monitor-${monitorId}`;
const previous = await stateStore.getValue<Baseline>(baselineKey);
const store = await Actor.openKeyValueStore();

const rows: SiteRow[] = [];
const reportRows: SiteRow[] = [];
for (const url of urls) {
    const host = siteHost(url);
    log.info(`Checking ${host}…`);
    try {
        const run = () =>
            scanSite(browser, url, host, pagesPerSite - 1, input.checkAccept ?? true, {
                waitMs: Math.max(1, Math.min(input.waitSeconds ?? 4, 20)) * 1000,
                timeoutMs: 45000,
                proxyUrl,
                locale: input.locale || 'en-GB',
            });
        let scan = await run();
        if (scan.before.error && proxyUrl) {
            // Try once without the proxy. If that works, the proxy was the problem: drop it for the rest of the run.
            const viaProxyError = scan.before.error;
            const saved = proxyUrl;
            proxyUrl = undefined;
            const direct = await run();
            if (!direct.before.error) {
                log.warning(`${host} could not be reached through the proxy (${viaProxyError}) but works without it. Continuing without a proxy: sites that show their banner only to EU visitors may look different.`);
                scan = direct;
            } else {
                proxyUrl = saved; // the site itself is the problem, keep the proxy for the next sites
            }
        }
        if (scan.before.error) throw new Error(scan.before.error);
        const findings = buildFindings(scan.banner, scan.before, scan.afterReject, scan.afterAccept, Boolean(scan.rejectClickedVia));
        const { score, grade, status } = scoreFindings(findings);
        let shotUrl: string | null = null;
        let shotData: string | null = null;
        if (scan.bannerScreenshot) {
            const key = `BANNER-${host.replace(/[^a-z0-9]/g, '-')}`;
            await store.setValue(key, scan.bannerScreenshot, { contentType: 'image/jpeg' });
            shotUrl = store.getPublicUrl(key);
            shotData = `data:image/jpeg;base64,${scan.bannerScreenshot.toString('base64')}`;
        }
        const before = consentTrackers(scan.before);
        const afterReject = scan.rejectClickedVia ? consentTrackers(scan.afterReject) : [];
        const row: SiteRow = {
            site: host,
            url,
            status,
            score,
            grade,
            banner: scan.banner,
            bannerScreenshotUrl: shotUrl,
            findings,
            before: scan.before,
            afterReject: scan.afterReject,
            rejectClickedVia: scan.rejectClickedVia,
            afterAccept: scan.afterAccept,
            newSinceLastRun: newSinceLast(previous?.sites[host], before, afterReject),
        };
        rows.push(row);
        reportRows.push({ ...row, bannerScreenshotUrl: shotData });
        await Actor.pushData({
            site: host,
            url,
            status,
            score,
            grade,
            bannerFound: scan.banner.found,
            consentTool: scan.banner.cmp,
            tcf: scan.banner.tcf,
            rejectOnFirstLayer: scan.banner.rejectOnFirstLayer,
            bannerButtons: scan.banner.buttons,
            trackersBeforeConsent: before,
            trackersAfterReject: scan.rejectClickedVia ? afterReject : null,
            trackersAfterAccept: scan.afterAccept ? consentTrackers(scan.afterAccept) : null,
            rejectClickedVia: scan.rejectClickedVia,
            newSinceLastRun: row.newSinceLastRun,
            findings,
            cookiesBeforeConsent: scan.before.cookies,
            trackerDetailsBeforeConsent: scan.before.trackers,
            pagesChecked: scan.pages,
            bannerScreenshotUrl: shotUrl,
            checkedAt: new Date().toISOString(),
        });
        await Actor.charge({ eventName: CHARGE_EVENT });
        log.info(`${host}: ${status.toUpperCase()} · score ${score} · ${findings.filter((f) => f.severity === 'critical').length} critical finding(s)`);
    } catch (e) {
        const msg = (e as Error).message.split('\n')[0];
        log.warning(`${host}: could not be checked (${msg})`);
        const empty = { pages: [url], trackers: [], cookies: [], consentModeDeniedPings: 0 };
        const row: SiteRow = {
            site: host, url, status: 'error', score: 0, grade: '-',
            banner: { found: false, cmp: null, tcf: false, buttons: [], rejectOnFirstLayer: false, acceptOnFirstLayer: false },
            bannerScreenshotUrl: null, findings: [], before: empty, afterReject: null, rejectClickedVia: null, afterAccept: null, newSinceLastRun: [], error: msg,
        };
        rows.push(row);
        reportRows.push(row);
        await Actor.pushData({ site: host, url, status: 'error', error: msg, checkedAt: new Date().toISOString() });
    }
}
await browser.close();

const generatedAt = new Date().toISOString();
await store.setValue('REPORT', renderReport(reportRows, generatedAt, showPoweredBy), { contentType: 'text/html; charset=utf-8' });
const reportUrl = store.getPublicUrl('REPORT');

const checked = rows.filter((r) => r.status !== 'error');
const newTrackers = checked.flatMap((r) => r.newSinceLastRun.map((t) => `${r.site}: ${t}`));
const critical = checked.filter((r) => r.status === 'fail');
let gateReason: string | null = null;
if (failOn === 'critical' && critical.length) gateReason = `${critical.length} site(s) with critical consent problems`;
if (failOn === 'new-trackers' && newTrackers.length) gateReason = `new tracker(s) since last run: ${newTrackers.join(', ')}`;

await store.setValue('SUMMARY', {
    monitorId,
    generatedAt,
    sitesChecked: checked.length,
    sitesFailed: rows.length - checked.length,
    byStatus: { fail: critical.length, issues: checked.filter((r) => r.status === 'issues').length, pass: checked.filter((r) => r.status === 'pass').length },
    sites: rows.map((r) => ({
        site: r.site,
        status: r.status,
        score: r.score,
        grade: r.grade,
        criticalFindings: r.findings.filter((f) => f.severity === 'critical').map((f) => f.id),
        trackersBeforeConsent: consentTrackers(r.before),
        trackersAfterReject: r.rejectClickedVia ? consentTrackers(r.afterReject) : null,
        newSinceLastRun: r.newSinceLastRun,
        error: r.error ?? null,
    })),
    comparedWithPreviousRun: Boolean(previous),
    previousRunAt: previous?.updatedAt ?? null,
    reportUrl,
    gate: { failOn, failed: Boolean(gateReason), reason: gateReason },
});

// Move the baseline forward only when the gate passes, so a failing CI check keeps failing until fixed.
if (!gateReason && checked.length) {
    const sites = { ...(previous?.sites ?? {}) };
    for (const r of checked) sites[r.site] = { before: consentTrackers(r.before), afterReject: r.rejectClickedVia ? consentTrackers(r.afterReject) : [] };
    await stateStore.setValue(baselineKey, { updatedAt: generatedAt, sites } satisfies Baseline);
}

const statusText = `${checked.length} site(s) checked: ${critical.length} with critical problems, ${checked.filter((r) => r.status === 'issues').length} with other problems, ${checked.filter((r) => r.status === 'pass').length} passed.`;
log.info(statusText);
log.info(`HTML report: ${reportUrl}`);
if (gateReason) await Actor.fail(`Consent check failed: ${gateReason}. ${statusText}`);
else await Actor.exit(statusText);
