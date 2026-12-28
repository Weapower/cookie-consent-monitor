# Cookie Consent Checker: GDPR Banner & Tracker Monitor

Does your cookie banner actually work? This Actor visits a website **like a new visitor from the EU** and checks the three things regulators look at first:

1. **Before consent:** do Google Analytics, the Meta Pixel, Hotjar or other trackers run before the visitor makes a choice?
2. **After Reject:** does clicking "Reject" really stop them?
3. **The banner itself:** is there a Reject button next to Accept, or only "Accept" and "Settings"?

You get a client-ready HTML report with a **screenshot of the banner**, a score per website, and a clear list of what to fix. Run it on a schedule and it **alerts you when a deploy adds a tracker**.

Check one site or a hundred in one run. Agencies use it to audit every client site at once.

## Why it matters

- The European Data Protection Board's cookie banner taskforce found that most EU authorities require a **Reject option on the first layer** of the banner, and that **pre-ticked boxes are not valid consent**.
- Cookie and tracker rules are one of the most common reasons for fines. In France alone, the CNIL sanctioned 21 organisations for tracker breaches in 2025, including trackers stored without consent or despite a refusal.
- The most common real-world bug is invisible: the banner looks fine, but a tag fires before consent, or Reject only hides the banner.

## What it checks

| Check | Severity |
|---|---|
| Trackers that need consent run **before** any choice | critical |
| Trackers still run **after clicking Reject** | critical |
| Trackers run but there is **no cookie banner** | critical |
| **No Reject button** on the banner's first layer (only Accept / Settings) | serious |
| Google Consent Mode sends cookieless pings before consent | minor |
| Google Fonts, YouTube or Vimeo loaded from third-party servers before consent | minor |

It recognises over 40 tracking services on more than 60 domains (Google Analytics and Ads, Meta Pixel, TikTok, LinkedIn Insight, Microsoft Clarity and UET, Hotjar, Pinterest, Snap, X, Reddit, Criteo, HubSpot, Klaviyo, Mixpanel, Segment and more) by their network requests **and** by the cookies they set.

It recognises the major consent tools (OneTrust, Cookiebot, Usercentrics, Didomi, CookieYes, Complianz, Borlabs Cookie, iubenda, Axeptio, Klaro, Shopify's cookie banner, TrustArc, Termly, CookieFirst, Osano) and clicks their real Reject and Accept buttons. For other banners it finds the buttons by their text in English, German, French, Spanish, Italian, Dutch, Portuguese, Polish and the Nordic languages.

## How it works

For each website it opens **three fresh browser sessions**, so the results never mix:

1. **Before consent:** loads the pages and makes no choice.
2. **After Reject:** clicks Reject, then visits the same pages.
3. **After Accept:** clicks Accept, then visits the same pages (optional). This lists every tracker the site uses.

By default it browses through Apify's **residential proxy in Germany**, because many sites only show their banner to EU visitors (in our tests, a German agency site showed no banner at all to a non-European visit, and its Cookiebot banner to a German one). At the start of each run it tests the proxy and logs the country it really visits from. If the proxy cannot connect, it checks directly and marks those results **"visited from outside Europe"**: then a missing banner is not reported as critical, because the site may show its banner only to Europeans.

Residential traffic is billed by Apify per GB; checking one site usually uses a few MB. You can switch to a datacenter proxy in "Visit from (proxy)", but many sites block or slow down datacenter visits.

## How to use it

1. Add one URL per website in **Websites to check** (usually the homepage).
2. Keep **Pages per website** at 3, or raise it to catch trackers that only load on product or blog pages.
3. Click **Start**. Open the **HTML report** from the Output tab.

**Monitoring:** schedule the Actor (for example weekly) with the same **Monitor name**. Each run lists trackers that are new since the last run. Set **Fail the run when** to "A new tracker since last run" to get Apify's failure notification by email or Slack.

**White-label:** turn off "Show Powered by line" and send the report to your client.

## Input

| Field | Default | What it does |
|---|---|---|
| `startUrls` | (required) | Websites to check, one URL each |
| `pagesPerSite` | 3 | Pages visited in each situation (1–10) |
| `checkAccept` | true | Also click Accept to list all trackers |
| `proxyConfiguration` | Apify residential proxy, Germany | Where the visit comes from |
| `locale` | en-GB | Browser language |
| `waitSeconds` | 3 | Extra wait for late trackers |
| `monitorId` | default | Name of the watch list for run-to-run comparison |
| `failOn` | none | `none`, `critical` or `new-trackers` |
| `showPoweredBy` | true | Footer line in the report |

## Output

- **HTML report** (`REPORT`): a card per website with the score, findings, a table of what runs before consent / after Reject / after Accept, the banner buttons found, and the banner screenshot. Print it to PDF to send it.
- **Dataset**: one row per website, see the format below.
- **SUMMARY**: totals, the per-site status and the pass/fail gate.
- **BANNER-…**: the banner screenshot of each site (JPEG).

## Use it from Claude, ChatGPT or Cursor (MCP)

You can run this Actor straight from your AI assistant through the official [Apify MCP server](https://mcp.apify.com/). The assistant starts the run, waits for it and reads the results for you.

1. No Apify account yet? [Create one for free](https://apify.com/?fpr=i6ouv) first.
2. Add this MCP server URL to your assistant (Claude: *Customize → Connectors → Add custom connector*; ChatGPT, Cursor and others: see the [setup page](https://mcp.apify.com/?tools=actors,docs,b.bouhacina/cookie-consent-monitor)):

   ```text
   https://mcp.apify.com/?tools=actors,docs,b.bouhacina/cookie-consent-monitor
   ```

3. Sign in with your Apify account when asked, then just ask, for example:

- *"Check https://shop.example.com for GDPR cookie problems: do trackers run before consent or after Reject?"*
- *"Check these 10 client sites and list the ones whose cookie banner has no Reject button"*

Runs use your own Apify account and are billed like any other run of this Actor.

## Output format (for developers and AI agents)

One dataset row per website. The full reference is in [docs/OUTPUT_FORMAT.md](https://github.com/Weapower/cookie-consent-monitor/blob/main/docs/OUTPUT_FORMAT.md).

```json
{
  "site": "shop.example.com",
  "status": "fail",
  "score": 30,
  "grade": "F",
  "visitedFromEurope": true,
  "bannerFound": true,
  "consentTool": "Cookiebot",
  "rejectOnFirstLayer": true,
  "trackersBeforeConsent": ["Google Analytics"],
  "trackersAfterReject": ["Google Analytics"],
  "trackersAfterAccept": ["Google Analytics", "Meta Pixel"],
  "newSinceLastRun": [],
  "findings": [
    { "id": "trackers-before-consent", "severity": "critical", "title": "Trackers run before the visitor gives consent", "trackers": ["Google Analytics"] }
  ],
  "bannerScreenshotUrl": "https://api.apify.com/v2/key-value-stores/…/records/BANNER-shop-example-com"
}
```

`status` is `fail` (a critical finding), `issues` (serious only), `pass` or `error`.

## FAQ

**Is this legal advice?** No. It is an automated technical check that shows what a browser observes. Rules differ between countries and authorities; ask a privacy lawyer for legal conclusions.

**Can it miss trackers?** Yes. It only recognises trackers on its list and pages it visits, and a site can behave differently for other countries, devices or logged-in users. Server-side tracking cannot be seen from the browser.

**The banner was not found, but the site has one.** Most often the site shows its banner only to European visitors and the visit did not come from Europe: check `visitedFromEurope` and the run log, and use a Residential proxy in an EU country. Some banners also load late: raise "Wait after each page load" and look at the screenshot.

**Why three sessions?** So that a choice made in one situation never leaks into another, exactly like three different visitors.

## Run it locally

```bash
npm install
npm test
npx apify-cli run --input '{"startUrls":[{"url":"https://www.example.com/"}]}'
```

## License and disclosure

MIT. Open source on [GitHub](https://github.com/Weapower/cookie-consent-monitor). Links to Apify pages are Apify referral links; using them supports this project at no extra cost to you. This tool is independent and not affiliated with any consent platform or authority mentioned.
