const RELEASES_URL = 'https://api.github.com/repos/Shubham-Loshali/Vybe/releases';

async function getDownloadStats(fetchImpl = fetch) {
  const signal = AbortSignal.timeout(10000);
  let downloads = 0;
  let releases = 0;
  let apkAssets = 0;

  for (let page = 1; ; page += 1) {
    const response = await fetchImpl(`${RELEASES_URL}?per_page=100&page=${page}`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Vybe-Website' },
      signal,
    });
    if (!response.ok) throw new Error(`GitHub releases request failed: ${response.status}`);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Invalid GitHub releases response');

    for (const release of batch) {
      if (release.draft) continue;
      if (!Array.isArray(release.assets)) throw new Error('Missing release assets');
      let hasMainApk = false;
      for (const asset of release.assets) {
        // The companion app and checksum files are separate downloads.
        if (!/^vybe\.apk$/i.test(asset.name) || asset.state !== 'uploaded') continue;
        if (!Number.isSafeInteger(asset.download_count) || asset.download_count < 0) {
          throw new Error('Invalid APK download count');
        }
        downloads += asset.download_count;
        apkAssets += 1;
        hasMainApk = true;
      }
      if (hasMainApk) releases += 1;
    }
    if (batch.length < 100) break;
  }

  if (apkAssets === 0 || !Number.isSafeInteger(downloads)) {
    throw new Error('No valid main APK download statistics available');
  }
  return { downloads, releases, apkAssets, fetchedAt: new Date().toISOString() };
}

module.exports = { getDownloadStats };
