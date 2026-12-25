const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getDownloadStats } = require('../lib/downloads');

const apk = (count, name = 'Vybe.apk') => ({ name, download_count: count, state: 'uploaded' });
const release = (assets, extra = {}) => ({ assets, draft: false, ...extra });
const ok = (body) => ({ ok: true, json: async () => body });

test('counts main APKs across releases and excludes companions, checksums, drafts, and unfinished uploads', async () => {
  const stats = await getDownloadStats(async () => ok([
    release([apk(56), apk(27, 'Vybe-companion.apk'), apk(1, 'Vybe.apk.sha256')]),
    release([apk(3)]), release([apk(69)]), release([apk(6)]),
    release([apk(999)], { draft: true }),
    release([{ ...apk(999), state: 'new' }]),
  ]));
  assert.equal(stats.downloads, 134);
  assert.equal(stats.releases, 4);
  assert.equal(stats.apkAssets, 4);
  assert.ok(Number.isFinite(Date.parse(stats.fetchedAt)));
});

test('includes every release page rather than stopping at 100', async () => {
  const urls = [];
  const stats = await getDownloadStats(async (url) => {
    urls.push(url);
    return ok(urls.length === 1 ? Array.from({ length: 100 }, () => release([apk(1)])) : [release([apk(7)])]);
  });
  assert.equal(stats.downloads, 107);
  assert.equal(stats.releases, 101);
  assert.match(urls[1], /page=2$/);
});

test('rejects an incomplete total when a later page is rate limited', async () => {
  let calls = 0;
  await assert.rejects(getDownloadStats(async () => ++calls === 1
    ? ok(Array.from({ length: 100 }, () => release([apk(1)])))
    : { ok: false, status: 403 }), /403/);
});

test('valid zero downloads remain valid; missing APKs and invalid counts do not become zero', async () => {
  assert.equal((await getDownloadStats(async () => ok([release([apk(0)])]))).downloads, 0);
  await assert.rejects(getDownloadStats(async () => ok([release([apk(-1)])])), /Invalid APK/);
  await assert.rejects(getDownloadStats(async () => ok([release([apk(1, 'Vybe-companion.apk')])])), /No valid main APK/);
});
