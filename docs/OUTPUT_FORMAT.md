# Output format: Cookie Consent Checker

Reference for developers and AI agents. One run checks one or more websites.

## Where the output is

| Record | Content |
|---|---|
| Default dataset | One row per website (fields below) |
| `REPORT` (key-value store) | HTML report, one card per website, banner screenshots embedded |
| `SUMMARY` (key-value store) | Run totals, per-site status, pass/fail gate |
| `BANNER-<site>` (key-value store) | JPEG screenshot of the first visit, with the banner |

## Dataset row

| Field | Type | Meaning |
|---|---|---|
| `site` | string | Host without `www.` |
| `url` | string | First page checked |
| `status` | string | `fail` = at least one critical finding; `issues` = serious or moderate only; `pass` = none of those; `error` = could not be checked |
| `score` | integer | 0–100: 100 minus 35 per critical, 20 per serious, 10 per moderate, 5 per minor finding |
| `grade` | string | A (90+), B (75+), C (60+), D (40+), F |
| `visitedFromEurope` | boolean | The visit came from a European IP. When false, banners shown only to EU visitors can be missed; `no-banner` is then `serious`, not `critical` |
| `bannerFound` | boolean | Cookie banner or consent tool detected |
| `consentTool` | string or null | Recognised consent platform name |
| `tcf` | boolean | IAB TCF API (`__tcfapi`) present |
| `rejectOnFirstLayer` | boolean | A Reject / necessary-only button is visible next to Accept |
| `bannerButtons` | array | `{text, kind}` with kind `reject`, `accept`, `settings`, `other` |
| `trackersBeforeConsent` | string[] | Trackers needing consent that ran before any choice. Should be empty |
| `trackersAfterReject` | string[] or null | Trackers needing consent that ran after Reject. Should be empty. `null` = no Reject button could be clicked |
| `trackersAfterAccept` | string[] or null | Trackers after Accept: the site's tracker inventory |
| `rejectClickedVia` | string or null | Consent-tool selector or button text that was clicked as Reject |
| `newSinceLastRun` | string[] | Trackers before consent or after Reject that were not there in the previous run with the same `monitorId` |
| `findings` | array | `{id, severity, title, detail, trackers?}`, most severe first |
| `cookiesBeforeConsent` | array | `{name, domain, tracker}` for every cookie stored before any choice |
| `trackerDetailsBeforeConsent` | array | `{name, company, category, via, example}`; `via` is `request` or `cookie` |
| `pagesChecked` | string[] | Pages visited in each situation |
| `bannerScreenshotUrl` | string or null | URL of the JPEG screenshot |
| `checkedAt` | string | ISO timestamp |
| `error` | string | Only when `status` is `error` |

## Finding ids

| id | Severity | Meaning |
|---|---|---|
| `trackers-before-consent` | critical | Trackers needing consent ran before any choice |
| `trackers-after-reject` | critical | Trackers needing consent ran after Reject |
| `no-banner` | critical (serious if not visited from Europe) | Trackers needing consent, but no banner detected |
| `no-reject-first-layer` | serious | Accept is offered on the first layer without an equally easy Reject |
| `buttons-not-recognised` | info | Banner found but its buttons could not be identified; Reject/Accept checks skipped |
| `consent-mode-pings` | minor | Google Consent Mode sent cookieless pings (consent denied) before any choice |
| `third-party-before-consent` | minor | Google Fonts, YouTube, Vimeo etc. loaded from third-party servers before consent |
| `not-visited-from-europe` | info | The site was checked from outside Europe; results for European visitors may differ |
| `no-trackers` | info | No known tracker and no banner: nothing to consent to on the pages checked |

## Tracker categories

`analytics`, `advertising`, `social`, `session-recording` need consent and count in the tracker lists. `tag-manager` (Google Tag Manager itself) and `third-party-privacy` (fonts, video embeds) are reported separately.

## SUMMARY

```json
{
  "monitorId": "default",
  "visitCountry": "DE",
  "sitesChecked": 5,
  "byStatus": { "fail": 3, "issues": 1, "pass": 1 },
  "sites": [{ "site": "shop.example.com", "status": "fail", "score": 30, "criticalFindings": ["trackers-before-consent"], "trackersBeforeConsent": ["Google Analytics"], "trackersAfterReject": [], "newSinceLastRun": [] }],
  "comparedWithPreviousRun": true,
  "reportUrl": "https://api.apify.com/v2/key-value-stores/…/records/REPORT",
  "gate": { "failOn": "new-trackers", "failed": false, "reason": null }
}
```

## Limits

Automated browser check only: trackers not on the list, server-side tracking and behaviour that depends on country, device or login can be missed. Not legal advice.
