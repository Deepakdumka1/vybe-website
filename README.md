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
