const versionPattern = /^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/;
const isVersion = value => typeof value === 'string' && versionPattern.test(value);
const isCount = value => Number.isSafeInteger(value) && value >= 0;

function backendUrl(path) {
  const configured = process.env.INSTALL_STATS_BACKEND_URL || 'https://vybe.shubham-loshali18.workers.dev';
  const base = new URL(configured);
  if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
    throw new Error('Invalid backend URL');
  }
  return new URL(path, base);
}

async function fetchBackend(path, options, fetchImpl = fetch) {
  return fetchImpl(backendUrl(path), { ...options, signal: AbortSignal.timeout(8000), redirect: 'error' });
}

async function readInstallationStats(fetchImpl) {
  const response = await fetchBackend('/v1/stats', { headers: { Accept: 'application/json' } }, fetchImpl);
  if (!response.ok) throw new Error('Statistics unavailable');
  const data = await response.json();
  if (!Number.isSafeInteger(data.trackedInstallations) || data.trackedInstallations < 0 ||
      !Number.isSafeInteger(data.activeInstallations) || data.activeInstallations < 0 ||
      data.activeInstallations > data.trackedInstallations || data.activeWindowDays !== 30 ||
      !Number.isFinite(Date.parse(data.asOf))) throw new Error('Invalid statistics');
  if (!Array.isArray(data.versions)) throw new Error('Missing release counts');
  const seen = new Set();
  const versions = data.versions.map(({ version, activeInstallations, freshInstalls, upgrades, unknown }) => {
    if ((version !== null && !isVersion(version)) || seen.has(version) ||
        ![activeInstallations, freshInstalls, upgrades, unknown].every(isCount) ||
        freshInstalls + upgrades + unknown > data.trackedInstallations ||
        activeInstallations > freshInstalls + upgrades + unknown) throw new Error('Invalid version counts');
    seen.add(version);
    return { version, activeInstallations, freshInstalls, upgrades, unknown };
  });
  if (versions.reduce((sum, row) => sum + row.activeInstallations, 0) !== data.activeInstallations) {
    throw new Error('Inconsistent active count');
  }
  return { versions, trackedInstallations: data.trackedInstallations, activeInstallations: data.activeInstallations,
    activeWindowDays: 30, asOf: data.asOf };
}

async function forwardInstallationEvent(req, fetchImpl) {
  if (req.headers.origin && req.headers.origin !== 'https://vybe.top') return { status: 403, body: { error: 'Origin not allowed' } };
  const authorization = req.headers.authorization;
  if (typeof authorization !== 'string' || !/^Bearer [a-f0-9]{64}$/.test(authorization)) return { status: 400, body: { error: 'Invalid installation token' } };
  const options = { method: req.method, headers: { Authorization: authorization } };
  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { return { status: 400, body: { error: 'Invalid JSON' } }; }
    }
    const legacy = body?.consentVersion === 1 && Object.keys(body).length === 1;
    const current = body?.consentVersion === 2 && Object.keys(body).length === 3 &&
      isVersion(body.version) && ['fresh', 'update', 'unknown'].includes(body.installType);
    if (!legacy && !current) return { status: 400, body: { error: 'Invalid installation report' } };
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(legacy ? { consentVersion: 1 } :
      { consentVersion: 2, version: body.version, installType: body.installType });
  }
  const response = await fetchBackend('/v1/installations', options, fetchImpl);
  if (!response.ok) return { status: response.status === 429 ? 429 : 503, body: { error: 'Please retry later' } };
  const result = await response.json();
  const field = req.method === 'DELETE' ? 'deleted' : 'recorded';
  if (result[field] !== true) throw new Error('Invalid event response');
  return { status: 200, body: { [field]: true } };
}

module.exports = { readInstallationStats, forwardInstallationEvent };
