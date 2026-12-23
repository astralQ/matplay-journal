# MatPlay Journal site

Static site of MatPlay Journal, served at https://matplay-journal.astralq.com. The papers are written and kept in the MatPlay app repository (`web/lib/journal/`); this repository only turns the papers published at a given moment into a static site in `dist/`.

Node 22.18 or later. No dependencies.

## Commands

```sh
npm run build -- --app <path to the app checkout> [--now 2026-12-20T14:30:00Z] [--out dist]
npm run check-gate -- --app <path> [--now <ISO>]   # without --now: the instant of the last build
npm test                                            # MATPLAY_APP=<path> if the app is not ../mp-wt-doi
npm run serve                                       # dist/ on http://localhost:8788
npm run deposit -- --app <path> [--all] [--dry-run]
```

`--app` defaults to `$MATPLAY_APP`, else the sibling folder `../mp-wt-doi`.

## Publication gate

A paper is published when it is in the app's `PUBLISH_ORDER` and its slot (09:00 US Eastern on its day) has come (`isPublished` in `catalog.ts`). `src/published.js` is the only code that reads the full source; pages, the paper list and its search data, the sitemap, the feed, related cards, PDFs, figures and covers are all built from what it returns. `npm run check-gate` scans the output for anything of an unpublished paper (page paths, links, titles in every language, summaries, numbers, DOI suffixes, PDF, figure and cover files) and for files no published paper accounts for, and fails if it finds any.

## Pages

- `/` all published papers, newest first, with search and filters (field, material, calculation, track)
- `/papers/<key>/` a paper (English original); `/papers/<key>/<ko|zh|ja|de>/` machine translations; `/papers/<key>/cite.ris`
- `/policies/`, `/feed.xml` (Atom), `/sitemap.xml`, `/robots.txt`, `/404.html`
- `/pdf/<hash>.pdf`, `/fig/<hash>.png`, `/cover/<hash>.svg` (crystal structures drawn at build time)

A paper's address `/papers/<key>/` uses its data key, never its displayed number, and is permanent.

## DOIs and Crossref

`journal.config.json` holds `DOI_PREFIX`, `DEPOSITOR_EMAIL`, `JOURNAL_ISSN` and `JOURNAL_DOI` (empty: DOIs off). A paper's DOI is `<prefix>/mpj.<key padded to 3>`; its resource URL is `https://matplay-journal.astralq.com/papers/<key>/`.

`npm run deposit` posts Crossref 5.3.1 XML to https://doi.crossref.org/servlet/deposit with `CROSSREF_USERNAME` / `CROSSREF_PASSWORD` from the environment. It is a no-op until the prefix, the email and both secrets are set. No record is kept: each run deposits the papers published in the last 3 days (Crossref accepts redeposits of a DOI), and `--all` deposits every published paper.

### Registration status (12/23/2026)

| Item | Status | Next step |
|---|---|---|
| ISSN (online) | Application submitted to the U.S. ISSN Center on 12/23/2026, application number APPL0009066. Not assigned yet; the Center quotes about 6 weeks. | Answer any request for more documents, then set `JOURNAL_ISSN`. |
| Crossref membership | Application received by Crossref on 12/07/2026 and waiting for review; Crossref quoted 17 working days (about 12/30/2026). | Pay the membership invoice after approval, then set `DOI_PREFIX`, `DEPOSITOR_EMAIL` and the two `CROSSREF_*` secrets. |
| DOIs | None registered; no prefix yet, so deposits are off. | Once the prefix is set, run `npm run deposit -- --app <path> --all` once for the papers already published. The daily job covers new papers. |

The ISSN application does not depend on the DOIs. Do not reply to Crossref's receipt email while waiting: a reply resets the place in the review queue.

## Corrections

Published papers are not edited. A dated notice goes in `notices.json`: `{ "<key>": [{ "date": "MM/DD/YYYY", "text": "..." }] }`.

## Deploy

Cloudflare Worker `matplay-journal` with static assets (`wrangler.jsonc`, assets from `dist/`, 404 page, custom domain `matplay-journal.astralq.com`). `worker/index.js` runs only for `/api/*`:

```sh
npm run build -- --app <app path> && npm run check-gate -- --app <app path> && npx wrangler deploy
```

The daily job lives in the app repository: copy `ci/journal-site.yml` to its `.github/workflows/`. It runs at 09:05 US Eastern (two UTC crons and a time check) and on manual dispatch, checks out the app (main) and this repository, builds, runs the gate check and the tests, deploys with `wrangler deploy` (secret `CLOUDFLARE_API_TOKEN`) and runs the Crossref deposit (secrets `CROSSREF_USERNAME`, `CROSSREF_PASSWORD`).

## Analytics

Each page load sends an anonymous page view to `POST /api/track` (`assets/site.js`), the same design as the astralQ marketing site's tracker: a random session id in localStorage that rotates after 60 minutes, the path, the referrer, the device class and the time on page; Cloudflare adds country, region and city. No cookies. The IP is never stored: the Worker turns it into a salted one-way hash (Worker secret `IP_SALT`, column `page_views.ip_hash`) only so that the same address opening the same page again within 30 minutes counts as one view, and the hash is wiped from the row after 24 hours. Without `IP_SALT` nothing is hashed and every view is stored. A browser refresh is not counted. The Worker writes the view to the shared web-analytics D1 store (`page_views`, binding `ANALYTICS_DB`) tagged with the host `matplay-journal.astralq.com`; the astralQ analytics dashboard shows it on its Journal tab.

## License

Papers, figures and PDFs: CC BY 4.0. Reuse and citation must credit: astralQ, MatPlay Journal No. <number>, <DOI or paper URL>, licensed under CC BY 4.0.

## Versions

A content change is issued as a new version: add `{ "version": 2, "date": "MM/DD/YYYY", "summary": "..." }` under the paper key in `versions.json`. The page then shows the version, date and summary, and the citation carries the version number. Earlier versions are not kept online.
