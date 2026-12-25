function backendUrl(path) {
  const configured = process.env.INSTALL_STATS_BACKEND_URL;
  if (!configured) throw new Error('Installation statistics backend is not configured');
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
  return { trackedInstallations: data.trackedInstallations, activeInstallations: data.activeInstallations,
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
    if (!body || body.consentVersion !== 1 || Object.keys(body).some((key) => key !== 'consentVersion')) {
      return { status: 400, body: { error: 'Only consentVersion: 1 is accepted' } };
    }
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify({ consentVersion: 1 });
  }
  const response = await fetchBackend('/v1/installations', options, fetchImpl);
  if (!response.ok) return { status: response.status === 429 ? 429 : 503, body: { error: 'Please retry later' } };
  const result = await response.json();
  const field = req.method === 'DELETE' ? 'deleted' : 'recorded';
  if (result[field] !== true) throw new Error('Invalid event response');
  return { status: 200, body: { [field]: true } };
}

module.exports = { readInstallationStats, forwardInstallationEvent };
