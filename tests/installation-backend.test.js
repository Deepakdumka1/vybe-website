const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readInstallationStats, forwardInstallationEvent } = require('../lib/installation-backend');
process.env.INSTALL_STATS_BACKEND_URL = 'https://stats.example.workers.dev';
const request = (extra = {}) => ({ method: 'POST', headers: { authorization: `Bearer ${'c'.repeat(64)}` }, body: { consentVersion: 1 }, ...extra });
const goodStats = { versions: [], trackedInstallations: 12, activeInstallations: 7, activeWindowDays: 30, asOf: new Date().toISOString() };

test('accepts zero measured installs and rejects inconsistent counts instead of inventing a total', async () => {
  const zero = await readInstallationStats(async () => ({ ok: true, json: async () => ({ ...goodStats, trackedInstallations: 0, activeInstallations: 0 }) }));
  assert.equal(zero.trackedInstallations, 0);
  await assert.rejects(readInstallationStats(async () => ({ ok: true, json: async () => ({ ...goodStats, activeInstallations: 13 }) })), /Invalid statistics/);
  await assert.rejects(readInstallationStats(async () => ({ ok: false })), /unavailable/);
});

test('forwards only consent data and returns no backend details', async () => {
  const result = await forwardInstallationEvent(request(), async (url, options) => {
    assert.equal(url.pathname, '/v1/installations');
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), { consentVersion: 1 });
    assert.equal(options.headers.Authorization, `Bearer ${'c'.repeat(64)}`);
    return { ok: true, json: async () => ({ recorded: true, privateDebug: 'must not pass through' }) };
  });
  assert.deepEqual(result, { status: 200, body: { recorded: true } });
});

test('does not forward extra personal fields or invalid identifiers', async () => {
  const noFetch = async () => assert.fail('Invalid request was forwarded');
  assert.equal((await forwardInstallationEvent(request({ body: { consentVersion: 1, email: 'no@example.com' } }), noFetch)).status, 400);
  assert.equal((await forwardInstallationEvent(request({ headers: { authorization: 'Bearer bad' } }), noFetch)).status, 400);
});

test('forwards deletion and preserves rate limiting without leaking upstream bodies', async () => {
  assert.deepEqual(await forwardInstallationEvent(request({ method: 'DELETE' }), async (_, options) => {
    assert.equal(options.method, 'DELETE');
    assert.equal(options.body, undefined);
    return { ok: true, json: async () => ({ deleted: true }) };
  }), { status: 200, body: { deleted: true } });
  assert.equal((await forwardInstallationEvent(request(), async () => ({ ok: false, status: 429 }))).status, 429);
});

test('uses production when no override exists and strips private fields', async () => {
  const old = process.env.INSTALL_STATS_BACKEND_URL;
  delete process.env.INSTALL_STATS_BACKEND_URL;
  try {
    const row = { version: '10.6.10', freshInstalls: 3, upgrades: 5, unknown: 2, activeInstallations: 7 };
    const data = await readInstallationStats(async url => {
      assert.equal(String(url), 'https://vybe.shubham-loshali18.workers.dev/v1/stats');
      return Response.json({ ...goodStats, versions: [{ ...row, private: 'secret' }] });
    });
    assert.deepEqual(data.versions, [row]);
    await assert.rejects(readInstallationStats(async () => Response.json({ ...goodStats, versions: [] })));
  } finally { process.env.INSTALL_STATS_BACKEND_URL = old; }
});

test('versioned reports use a strict field list', async () => {
  const body = { consentVersion: 2, version: '10.6.10', installType: 'update' };
  await forwardInstallationEvent(request({ body }), async (_, options) => {
    assert.deepEqual(JSON.parse(options.body), body);
    return Response.json({ recorded: true });
  });
  for (const extra of [{ device: 'private' }, { version: 'hello' }, { installType: 'invalid' }]) {
    assert.equal((await forwardInstallationEvent(request({ body: { ...body, ...extra } }), assert.fail)).status, 400);
  }
});
