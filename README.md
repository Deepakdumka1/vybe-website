# Vybe website

This is the Android download website for [Vybe](https://github.com/Shubham-Loshali/Vybe).
It includes app screenshots, an installation guide, and a link to the latest
official `Vybe.apk` release asset.

## Release updates

The website currently highlights **Vybe 10.6.8 (build 218)**:
[release notes](https://github.com/Shubham-Loshali/Vybe/releases/tag/v10.6.8).

Keep the APK asset named `Vybe.apk` in the latest public Android release.
The download button follows that release automatically. Update the version label
and release-note links in `dist/index.html` when highlighting a new release.
The app screenshots
are from Vybe validation builds. The lyrics preview uses sample lyrics.
The Figtree font license is in `dist/assets/OFL.txt`.


## Deploy on Vercel

The site is ready-to-serve HTML, CSS, and JavaScript in `dist/`; no install or
build step is required. The root `vercel.json` sets the framework to Other,
skips installation and building, and publishes `dist/` as the site root.

Import this repository with the Vercel Root Directory left at the repository
root (do not set it to `dist`). Commit and push the configuration to the branch
Vercel deploys, then check the new deployment. If automatic Git deployments are
disabled, create a new deployment from that updated commit in Vercel.

If a deployment succeeds but `/` returns `404 NOT_FOUND`, check that it includes
`vercel.json` and uses the repository root. The published entry point must be
`dist/index.html`, with `dist/` configured as the Output Directory.


## Download statistics

The homepage requests `/api/downloads`, a Vercel Node.js Function. It sums
GitHub's `download_count` for uploaded assets named `Vybe.apk` across all
published releases (including prereleases), following every page of releases.
Companion APKs, checksums, drafts, and deleted assets are not counted.
This measures downloads, including updates and repeats, not unique users,
active installations, or APKs shared outside GitHub.

The public GitHub API needs no token. Successful results are cached for up to
15 minutes in the function and at Vercel's CDN, with a brief browser cache.
There is no database or visitor tracking. If GitHub is unavailable or rate
limited and no fresh cached result exists, the counter stays hidden.
A plain static file server can preview the site but will not run this function.
Run the aggregation checks with `node --test tests/downloads.test.js`.


## Optional installation statistics

`/api/installations` accepts consented installation heartbeats and deletions;
`/api/app-stats` returns only validated aggregate counts. Configure the server-only
Vercel environment variable `INSTALL_STATS_BACKEND_URL` with the deployed HTTPS
origin of `Vybe/workers/install-stats` (no path or credentials), then redeploy.
Until configured, the endpoints return 503 and the website hides these counters.
Do not replace unavailable statistics with downloads, sample data, or zero.

The app uses opt-in random installation tokens; these counts are not unique
people or verified currently-installed devices. New app release adoption is
required. Read `dist/privacy.html` and the Worker README for retention, opt-out,
rate limiting, and measurement limitations. APK download counts stay separate.
